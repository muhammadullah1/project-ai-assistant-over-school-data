import { query } from '../db/pool.js';
import { createEmbedding } from './embeddingService.js';
import {
  cleanSearchQuery,
  detectIntent,
  extractClassCode,
  extractPersonName,
  extractStudentName,
  isStatsQuery,
  nameSearchPattern
} from '../utils/queryUtils.js';
import { toPgVector } from '../utils/vectorUtils.js';

const BASE_SELECT = `
  SELECT
    sd.id,
    sd.external_id,
    sd.content,
    COALESCE(sd.metadata->>'doc_type', 'document') AS source_type,
    sd.metadata->>'adm_num' AS adm_no,
    sd.metadata->>'name' AS name,
    sd.metadata->>'class' AS class,
    sd.metadata->>'category' AS category
`;

function buildLabel(row) {
  if (row.source_type === 'summary') {
    const summaryLabel = row.external_id?.replace(/^summary_/, '').replace(/_/g, ' ');
    return summaryLabel || row.category?.replace(/_/g, ' ') || 'School summary';
  }

  if (row.source_type === 'stats') {
    return row.label || 'School statistics';
  }

  if (row.name && row.adm_no) {
    return `${row.name} (${row.adm_no})`;
  }

  return row.name || row.external_id || 'Record';
}

function mapRow(row) {
  return {
    id: row.id,
    external_id: row.external_id,
    source_type: row.source_type,
    source_id: row.id,
    content: row.content,
    adm_no: row.adm_no,
    name: row.name,
    class: row.class,
    category: row.category,
    label: buildLabel(row)
  };
}

async function runDocumentQuery(sql, params) {
  const result = await query(sql, params);
  return result.rows.map(mapRow);
}

async function getDirectStats(question) {
  const stats = [];
  const lower = question.toLowerCase();

  if (/\b(current|active)\b.*\bstudent|\bstudent.*\b(current|active)\b|\btotal\b.*\bstudent/i.test(lower)) {
    const result = await query(`
      SELECT COUNT(*)::int AS count
      FROM school_documents
      WHERE metadata->>'doc_type' = 'student_current'
    `);
    stats.push({
      id: 'stat-current',
      external_id: 'stat_current_students',
      source_type: 'stats',
      source_id: 0,
      content: `Current/active students in the CURRENT sheet: ${result.rows[0].count}.`,
      adm_no: null,
      name: 'School statistics',
      class: null,
      category: 'count',
      label: 'Current students count'
    });
  }

  if (/\balumni|\bformer student|\bgraduated\b/i.test(lower)) {
    const result = await query(`
      SELECT COUNT(*)::int AS count
      FROM school_documents
      WHERE metadata->>'doc_type' = 'student_alumni'
    `);
    stats.push({
      id: 'stat-alumni',
      external_id: 'stat_alumni',
      source_type: 'stats',
      source_id: 0,
      content: `Alumni/former students in the ALUMNI sheet: ${result.rows[0].count}.`,
      adm_no: null,
      name: 'School statistics',
      class: null,
      category: 'count',
      label: 'Alumni count'
    });
  }

  if (/\bdefaulter|\bbalance|\boutstanding\b/i.test(lower)) {
    const result = await query(`
      SELECT COUNT(*)::int AS count
      FROM school_documents
      WHERE metadata->>'doc_type' = 'student_defaulter'
    `);
    stats.push({
      id: 'stat-defaulters',
      external_id: 'stat_defaulters',
      source_type: 'stats',
      source_id: 0,
      content: `Fee defaulters in the DEFAULTERS sheet: ${result.rows[0].count}.`,
      adm_no: null,
      name: 'School statistics',
      class: null,
      category: 'count',
      label: 'Defaulters count'
    });
  }

  return stats;
}

async function summarySearch(question, limit) {
  const cleaned = cleanSearchQuery(question);
  const classCode = extractClassCode(question);

  return runDocumentQuery(
    `
      ${BASE_SELECT}
      FROM school_documents sd
      WHERE sd.metadata->>'doc_type' = 'summary'
      ORDER BY
        CASE WHEN sd.external_id = 'summary_overall' THEN 0 ELSE 1 END,
        CASE WHEN $2::text IS NOT NULL AND sd.content ILIKE ('%' || $2 || '%') THEN 0 ELSE 1 END,
        CASE WHEN sd.content ILIKE $1 THEN 0 ELSE 1 END,
        sd.id
      LIMIT $3
    `,
    [`%${cleaned || question}%`, classCode, limit]
  );
}

async function studentNameSearch(name, limit = 15) {
  const pattern = `%${name.replace(/\s+/g, '%')}%`;

  return runDocumentQuery(
    `
      ${BASE_SELECT}
      FROM school_documents sd
      WHERE sd.metadata->>'name' ILIKE $1
         OR sd.metadata->>'name_upper' ILIKE upper($1)
         OR sd.content ILIKE $1
      ORDER BY
        CASE WHEN sd.metadata->>'doc_type' = 'student_current' THEN 0
             WHEN sd.metadata->>'doc_type' = 'student_defaulter' THEN 1
             WHEN sd.metadata->>'doc_type' = 'student_alumni' THEN 2
             ELSE 3 END,
        sd.metadata->>'name',
        sd.id
      LIMIT $2
    `,
    [pattern, limit]
  );
}

async function struckOffSearch(limit = 25) {
  return runDocumentQuery(
    `
      ${BASE_SELECT}
      FROM school_documents sd
      WHERE sd.content ILIKE '%struck off%'
         OR sd.content ILIKE '%STRUCK OFF%'
         OR sd.content ILIKE '%EXTRA=STRUCK OFF%'
      ORDER BY sd.metadata->>'name', sd.id
      LIMIT $1
    `,
    [limit]
  );
}

async function defaulterSearch(classCode, limit = 25) {
  if (classCode) {
    return runDocumentQuery(
      `
        ${BASE_SELECT}
        FROM school_documents sd
        WHERE sd.metadata->>'doc_type' = 'student_defaulter'
          AND upper(sd.metadata->>'class') = $1
        ORDER BY sd.metadata->>'name', sd.id
        LIMIT $2
      `,
      [classCode, limit]
    );
  }

  const [individuals, summaries, overall] = await Promise.all([
    runDocumentQuery(
      `
        ${BASE_SELECT}
        FROM school_documents sd
        WHERE sd.metadata->>'doc_type' = 'student_defaulter'
        ORDER BY sd.metadata->>'class', sd.metadata->>'name', sd.id
        LIMIT $1
      `,
      [limit]
    ),
    runDocumentQuery(
      `
        ${BASE_SELECT}
        FROM school_documents sd
        WHERE sd.metadata->>'doc_type' = 'summary'
          AND sd.metadata->>'category' = 'defaulter_list'
        ORDER BY sd.external_id
        LIMIT 8
      `,
      []
    ),
    summarySearch('overall defaulters statistics', 1)
  ]);

  return mergeResults(individuals, summaries, overall);
}

async function balanceSearch(limit = 25) {
  return runDocumentQuery(
    `
      ${BASE_SELECT}
      FROM school_documents sd
      WHERE sd.metadata->>'doc_type' = 'student_defaulter'
         OR sd.metadata->>'is_defaulter' = 'True'
         OR sd.content ~* 'BAL[0-9]'
         OR sd.content ILIKE '%balance%'
         OR sd.content ILIKE '%outstanding%'
      ORDER BY
        CASE WHEN sd.metadata->>'doc_type' = 'student_defaulter' THEN 0 ELSE 1 END,
        sd.metadata->>'name',
        sd.id
      LIMIT $1
    `,
    [limit]
  );
}

async function classCountSearch(classCode) {
  const classSummaryId = `summary_class_${classCode}`;

  const summary = await runDocumentQuery(
    `
      ${BASE_SELECT}
      FROM school_documents sd
      WHERE sd.metadata->>'doc_type' = 'summary'
        AND (
          sd.external_id = $1
          OR sd.content ILIKE $2
        )
      ORDER BY
        CASE WHEN sd.external_id = $1 THEN 0 ELSE 1 END,
        sd.external_id
      LIMIT 3
    `,
    [classSummaryId, `%Class ${classCode}:%`]
  );

  if (summary.length > 0) {
    return summary;
  }

  const count = await query(
    `
      SELECT COUNT(*)::int AS count
      FROM school_documents
      WHERE metadata->>'doc_type' = 'student_current'
        AND upper(metadata->>'class') = $1
    `,
    [classCode]
  );

  return [
    {
      id: `stat-class-${classCode}`,
      external_id: `stat_class_${classCode}`,
      source_type: 'stats',
      source_id: 0,
      content: `Students in class ${classCode}: ${count.rows[0].count}.`,
      adm_no: null,
      name: `Class ${classCode}`,
      class: classCode,
      category: 'class_count',
      label: `Class ${classCode} count`
    }
  ];
}

async function vectorSearch(question, limit) {
  const questionEmbedding = await createEmbedding(question);
  const vector = toPgVector(questionEmbedding);

  return runDocumentQuery(
    `
      ${BASE_SELECT},
      sd.embedding <=> $1::vector AS distance
      FROM school_documents sd
      WHERE sd.embedding IS NOT NULL
      ORDER BY sd.embedding <=> $1::vector
      LIMIT $2
    `,
    [vector, limit]
  );
}

async function keywordSearch(question, limit) {
  const cleaned = cleanSearchQuery(question) || question;

  return runDocumentQuery(
    `
      ${BASE_SELECT},
      ts_rank(sd.search_vector, query) AS rank
      FROM school_documents sd,
           plainto_tsquery('english', $1) query
      WHERE sd.search_vector @@ query
      ORDER BY rank DESC
      LIMIT $2
    `,
    [cleaned, limit]
  );
}

function mergeResults(...lists) {
  const seen = new Set();
  const merged = [];

  for (const list of lists) {
    for (const row of list) {
      const key = row.external_id || String(row.id);
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      merged.push(row);
    }
  }

  return merged;
}

export async function searchSchoolData(question, limit = 20) {
  const intent = detectIntent(question);
  const classCode = extractClassCode(question);
  const studentName = extractStudentName(question);

  if (classCode && /\bhow many|students in|number in\b/i.test(question)) {
    const results = await classCountSearch(classCode);
    if (results.length > 0) {
      return results;
    }
  }

  if (intent === 'stats') {
    const [directStats, summaries] = await Promise.all([
      getDirectStats(question),
      summarySearch(question, 6)
    ]);
    const merged = mergeResults(directStats, summaries);
    if (merged.length > 0) {
      return merged.slice(0, limit);
    }
  }

  if (intent === 'struck_off') {
    const results = await struckOffSearch(limit);
    if (results.length > 0) {
      return results;
    }
  }

  if (intent === 'defaulters') {
    const results = await defaulterSearch(classCode, limit);
    if (results.length > 0) {
      return results;
    }
  }

  if (intent === 'balance') {
    const results = await balanceSearch(limit);
    if (results.length > 0) {
      return results;
    }
  }

  if ((intent === 'fee_history' || intent === 'student_lookup') && studentName) {
    const results = await studentNameSearch(studentName, limit);
    if (results.length > 0) {
      return results;
    }
  }

  const personName = extractPersonName(question);
  if (personName) {
    const results = await studentNameSearch(personName, limit);
    if (results.length > 0) {
      return results;
    }
  }

  const hasEmbeddings = await query(`SELECT 1 FROM school_documents WHERE embedding IS NOT NULL LIMIT 1`);
  if (hasEmbeddings.rowCount > 0) {
    const vectorResults = await vectorSearch(question, limit);
    if (vectorResults.length > 0) {
      return vectorResults;
    }
  }

  const keywordResults = await keywordSearch(question, limit);
  if (keywordResults.length > 0) {
    return keywordResults;
  }

  return studentName ? studentNameSearch(studentName, limit) : [];
}
