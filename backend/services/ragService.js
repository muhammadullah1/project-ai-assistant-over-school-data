import { query } from '../db/pool.js';
import { createEmbedding } from './embeddingService.js';
import { cleanSearchQuery, nameSearchPattern } from '../utils/queryUtils.js';
import { toPgVector } from '../utils/vectorUtils.js';

function mapRow(row) {
  return {
    id: row.id,
    source_type: row.source_type,
    source_id: row.id,
    content: row.content,
    adm_no: row.adm_no,
    name: row.name,
    class: row.class
  };
}

async function vectorSearch(question, limit) {
  const questionEmbedding = await createEmbedding(question);
  const vector = toPgVector(questionEmbedding);

  const result = await query(
    `
      SELECT
        sd.id,
        sd.content,
        sd.embedding <=> $1::vector AS distance,
        COALESCE(sd.metadata->>'doc_type', 'document') AS source_type,
        sd.metadata->>'adm_num' AS adm_no,
        sd.metadata->>'name' AS name,
        sd.metadata->>'class' AS class
      FROM school_documents sd
      WHERE sd.embedding IS NOT NULL
      ORDER BY sd.embedding <=> $1::vector
      LIMIT $2
    `,
    [vector, limit]
  );

  return result.rows.map(mapRow);
}

async function metadataSearch(question, limit) {
  const pattern = nameSearchPattern(question);
  if (!pattern) {
    return [];
  }

  const result = await query(
    `
      SELECT
        sd.id,
        sd.content,
        COALESCE(sd.metadata->>'doc_type', 'document') AS source_type,
        sd.metadata->>'adm_num' AS adm_no,
        sd.metadata->>'name' AS name,
        sd.metadata->>'class' AS class
      FROM school_documents sd
      WHERE sd.metadata->>'name' ILIKE $1
         OR sd.metadata->>'name_upper' ILIKE upper($1)
         OR sd.metadata->>'adm_num' = $2
      ORDER BY
        CASE WHEN sd.metadata->>'name' ILIKE $1 THEN 0 ELSE 1 END,
        sd.id
      LIMIT $3
    `,
    [pattern, cleanSearchQuery(question).replace(/\s+/g, ''), limit]
  );

  return result.rows.map(mapRow);
}

async function keywordSearch(question, limit) {
  const cleaned = cleanSearchQuery(question) || question;

  const result = await query(
    `
      SELECT
        sd.id,
        sd.content,
        ts_rank(sd.search_vector, query) AS rank,
        COALESCE(sd.metadata->>'doc_type', 'document') AS source_type,
        sd.metadata->>'adm_num' AS adm_no,
        sd.metadata->>'name' AS name,
        sd.metadata->>'class' AS class
      FROM school_documents sd,
           plainto_tsquery('english', $1) query
      WHERE sd.search_vector @@ query
      ORDER BY rank DESC
      LIMIT $2
    `,
    [cleaned, limit]
  );

  return result.rows.map(mapRow);
}

function mergeResults(...lists) {
  const seen = new Set();
  const merged = [];

  for (const list of lists) {
    for (const row of list) {
      if (seen.has(row.id)) {
        continue;
      }
      seen.add(row.id);
      merged.push(row);
    }
  }

  return merged;
}

export async function searchSchoolData(question, limit = 10) {
  const hasEmbeddings = await query(
    `SELECT 1 FROM school_documents WHERE embedding IS NOT NULL LIMIT 1`
  );

  if (hasEmbeddings.rowCount > 0) {
    const [vectorResults, metadataResults] = await Promise.all([
      vectorSearch(question, limit),
      metadataSearch(question, limit)
    ]);

    const merged = mergeResults(metadataResults, vectorResults);
    if (merged.length > 0) {
      return merged.slice(0, limit);
    }
  }

  const keywordResults = await keywordSearch(question, limit);
  if (keywordResults.length > 0) {
    return keywordResults;
  }

  return metadataSearch(question, limit);
}
