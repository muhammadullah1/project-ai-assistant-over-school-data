import { query } from '../db/pool.js';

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

export async function searchSchoolData(question, limit = 10) {
  const ftsResult = await query(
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
    [question, limit]
  );

  if (ftsResult.rows.length > 0) {
    return ftsResult.rows.map(mapRow);
  }

  const fallbackResult = await query(
    `
      SELECT
        sd.id,
        sd.content,
        COALESCE(sd.metadata->>'doc_type', 'document') AS source_type,
        sd.metadata->>'adm_num' AS adm_no,
        sd.metadata->>'name' AS name,
        sd.metadata->>'class' AS class
      FROM school_documents sd
      WHERE sd.content ILIKE $1
         OR sd.metadata->>'name' ILIKE $1
         OR sd.metadata->>'adm_num' ILIKE $1
         OR sd.metadata->>'class' ILIKE $1
      LIMIT $2
    `,
    [`%${question.replace(/[%_]/g, '')}%`, limit]
  );

  return fallbackResult.rows.map(mapRow);
}
