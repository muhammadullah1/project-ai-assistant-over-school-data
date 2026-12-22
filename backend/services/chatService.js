import {interpret} from './intent.js';
import {correctQuestion} from './correction.js';
import {recordsAnswer} from './records.js';
import {env} from '../config/env.js';
import { searchSchoolData } from './ragService.js';
import { createGroqChatResponse, parseJsonFromText } from './groqClient.js';

function trimRecordsForPrompt(question, records) {
  const lower = question.toLowerCase();
  const isLongList = /defaulter|balance|struck off|remaining|list/i.test(lower);

  if (!isLongList || records.length <= 12) {
    return { records, note: null };
  }

  const trimmed = records.slice(0, 12);
  return {
    records: trimmed,
    note: `Note: ${records.length} matching records were found. Summarize patterns first, then list the students shown below and mention that ${records.length - 12} more exist in the records.`
  };
}

function buildPrompt(question, records, note = null) {
  const context = records
    .map((record, index) => {
      return [
        `[Source ${index + 1}]`,
        `Type: ${record.source_type}`,
        `Label: ${record.label || 'Unknown'}`,
        `Admission Number: ${record.adm_no || 'N/A'}`,
        `Name: ${record.name || 'N/A'}`,
        `Class: ${record.class || 'N/A'}`,
        record.content
      ].join('\n');
    })
    .join('\n\n---\n\n');

  return `
You are an expert AI School Records Assistant with access to retrieved school database records.

Rules:
1. Answer ONLY from the context below. Never invent data.
2. Write clear, professional, helpful answers — not one-liners.
3. Use sections and bullet points for lists, stats, or multiple students.
4. For fee history questions, include monthly payment pattern, defaulter status, risk tier, and notes when present.
5. For counts/statistics, lead with the number, then add 2-3 supporting facts from context.
6. For lists (defaulters, struck off, balances), summarize patterns first, then list key names with ADM and class.
7. If multiple students match a name, distinguish each by admission number and class.
8. If context has the answer, NEVER say you could not find it.

Return ONLY valid JSON:
{
  "answer": "detailed markdown-friendly plain text answer",
  "sourceIndexes": [1, 2, 3]
}

Context (${records.length} records):
${context || 'No records retrieved.'}

Question:
${question}
${note ? `\n\n${note}` : ''}
`.trim();
}

function buildSources(records, sourceIndexes) {
  const selected = new Set(
    Array.isArray(sourceIndexes)
      ? sourceIndexes.map((value) => Number(value)).filter((value) => Number.isInteger(value) && value > 0)
      : []
  );

  const sourceRecords = selected.size > 0 ? records.filter((_, index) => selected.has(index + 1)) : records.slice(0, 6);
  const seen = new Set();

  return sourceRecords
    .map((record) => ({
      source_type: record.source_type,
      source_id: record.source_id,
      adm_no: record.adm_no,
      name: record.name,
      class: record.class,
      label: record.label
    }))
    .filter((source) => {
      const key = `${source.source_type}:${source.source_id}:${source.label}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function formatStudentSummary(record) {
  return `${record.name} (ADM ${record.adm_no}, Class ${record.class || 'Unknown'})`;
}

function fallbackAnswerFromContext(records, question) {
  if (!records.length) {
    return null;
  }

  const lower = question.toLowerCase();

  const statRecord = records.find((record) => record.source_type === 'stats');
  if (statRecord) {
    return statRecord.content;
  }

  const summaryRecord = records.find((record) => record.external_id === 'summary_overall');
  if (summaryRecord && /\b(how many|number|count|total|student)\b/i.test(lower)) {
    return summaryRecord.content;
  }

  const students = records.filter((record) => record.adm_no && record.name);

  if (/struck off/i.test(lower)) {
    const lines = students.slice(0, 20).map((record) => `- ${formatStudentSummary(record)}`);
    return `Struck off students found in records (${students.length} total):\n${lines.join('\n')}`;
  }

  if (/defaulter|balance|remaining|outstanding/i.test(lower)) {
    const defaulters = students.filter((record) => record.source_type === 'student_defaulter' || /defaulter|BAL/i.test(record.content));
    const lines = (defaulters.length ? defaulters : students).slice(0, 20).map((record) => `- ${formatStudentSummary(record)}`);
    return `Students with balance/defaulter records (${lines.length} shown):\n${lines.join('\n')}`;
  }

  if (/fee history|payment history/i.test(lower) && students.length === 1) {
    return students[0].content;
  }

  if (students.length === 1) {
    return students[0].content;
  }

  if (students.length > 1) {
    const lines = students.slice(0, 12).map((record) => `- ${formatStudentSummary(record)}`);
    return `Multiple matching students were found:\n${lines.join('\n')}`;
  }

  const summary = records.find((record) => record.source_type === 'summary');
  if (summary) {
    return summary.content;
  }

  return records[0]?.content || null;
}

export async function askSchoolAssistant(question, updates, roster, previous) {
  if (!question || !question.trim()) {
    throw new Error('Question is required.');
  }

  updates?.status('Reading your question');
  const original = question.trim();
  const corrected = correctQuestion(original);
  const demo = new URL(env.databaseUrl).pathname === '/school_demo';
  const intent = demo ? await interpret(corrected, previous, updates, roster) : undefined;
  if (intent?.answer) return {...intent,engine:'local model'};
  const trimmedQuestion = intent?.query || corrected;
  if (original !== trimmedQuestion) updates?.correction(trimmedQuestion);
  const result = await answerQuestion(trimmedQuestion, updates, roster);
  if(demo){
    result.engine=intent?'local model':intent===null?'model offline':'direct lookup';
    if (result.sources.length) result.previous=result.roster?.question || trimmedQuestion;
    else if(previous) result.previous=previous;
  }
  if(trimmedQuestion!==original)result.interpretedAs=trimmedQuestion;
  return result;
}

async function answerQuestion(trimmedQuestion, updates, roster) {
  if (new URL(env.databaseUrl).pathname === '/school_demo') {
    return recordsAnswer(trimmedQuestion, updates, roster);
  }
  updates?.status('Searching school records');
  const relevantData = await searchSchoolData(trimmedQuestion);
  updates?.signal.throwIfAborted();

  if (!relevantData.length) {
    return {
      answer: 'I could not find this information in the school records.',
      sources: []
    };
  }

  const { records, note } = trimRecordsForPrompt(trimmedQuestion, relevantData);
  const prompt = buildPrompt(trimmedQuestion, records, note);

  let parsed = null;

  try {
    updates?.status('Writing an answer from the matching records');
    const rawResponse = await createGroqChatResponse({
      signal: updates?.signal,
      onText: updates?.delta,
      system:
        'You are an expert school records analyst. Use only provided context. Return valid JSON with a detailed answer field.',
      user: prompt
    });
    parsed = parseJsonFromText(rawResponse);
  } catch (error) {
    updates?.signal.throwIfAborted();
    const fallback = fallbackAnswerFromContext(relevantData, trimmedQuestion);
    return {
      answer: fallback || 'I found matching records but could not generate a full answer right now. Please try again in a few seconds.',
      sources: buildSources(relevantData, null)
    };
  }

  if (!parsed?.answer || /could not find this information/i.test(parsed.answer)) {
    updates?.signal.throwIfAborted();
    const fallback = fallbackAnswerFromContext(relevantData, trimmedQuestion);
    return {
      answer: fallback || parsed?.answer || relevantData[0].content,
      sources: buildSources(relevantData, parsed?.sourceIndexes)
    };
  }

  return {
    answer: parsed.answer,
    sources: buildSources(relevantData, parsed.sourceIndexes)
  };
}
