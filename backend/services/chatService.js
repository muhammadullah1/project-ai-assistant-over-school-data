import ollama from 'ollama';
import { env } from '../config/env.js';
import { searchSchoolData } from './ragService.js';
import { createXaiResponse, parseJsonFromText } from './xaiClient.js';

function buildPrompt(question, records) {
  const context = records
    .map((record, index) => {
      return [
        `Source ${index + 1}`,
        `Type: ${record.source_type}`,
        `Admission Number: ${record.adm_no || 'Unknown'}`,
        `Name: ${record.name || 'Unknown'}`,
        `Class: ${record.class || 'Unknown'}`,
        record.content
      ].join('\n');
    })
    .join('\n\n---\n\n');

  return `
You are an AI School Assistant.

You answer ONLY from the provided school data.
If information is unavailable, say exactly:
"I could not find this information in the school records."

Never invent data.
Always use the retrieved context as the only source of truth.
Return strict JSON with this shape:
{
  "answer": "string",
  "sourceIndexes": [1, 2]
}

Context:
${context || 'No records retrieved.'}

Question:
${question}
`.trim();
}

async function callXai(prompt) {
  return createXaiResponse({
    system: 'You are a careful school records assistant. You only answer from retrieved records and return JSON.',
    user: prompt,
    store: false
  });
}

async function callOllama(prompt) {
  const response = await ollama.chat({
    model: env.ollamaModel,
    messages: [
      {
        role: 'system',
        content: 'You are a careful school records assistant. You only answer from retrieved records and return JSON.'
      },
      {
        role: 'user',
        content: prompt
      }
    ],
    options: {
      temperature: 0
    }
  });

  return response.message.content;
}

function buildSources(records, sourceIndexes) {
  const selected = new Set(
    Array.isArray(sourceIndexes)
      ? sourceIndexes.map((value) => Number(value)).filter((value) => Number.isInteger(value) && value > 0)
      : []
  );

  const sourceRecords = selected.size > 0 ? records.filter((_, index) => selected.has(index + 1)) : records.slice(0, 5);
  const seen = new Set();

  return sourceRecords
    .map((record) => ({
      source_type: record.source_type,
      source_id: record.source_id,
      adm_no: record.adm_no,
      name: record.name,
      class: record.class
    }))
    .filter((source) => {
      const key = `${source.source_type}:${source.source_id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export async function askSchoolAssistant(question) {
  if (!question || !question.trim()) {
    throw new Error('Question is required.');
  }

  const relevantData = await searchSchoolData(question.trim());
  const prompt = buildPrompt(question.trim(), relevantData);
  const rawResponse = env.aiProvider === 'ollama' ? await callOllama(prompt) : await callXai(prompt);
  const parsed = parseJsonFromText(rawResponse);

  if (!parsed?.answer) {
    return {
      answer: 'I could not find this information in the school records.',
      sources: buildSources(relevantData, [])
    };
  }

  return {
    answer: parsed.answer,
    sources: buildSources(relevantData, parsed.sourceIndexes)
  };
}
