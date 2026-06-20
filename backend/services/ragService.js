import { query } from '../db/pool.js';
import { createEmbedding } from './embeddingService.js';
import { toPgVector } from './xaiClient.js';

export async function searchSchoolData(question, limit = 10) {
  const questionEmbedding = await createEmbedding(question);
  const vector = toPgVector(questionEmbedding);

  const result = await query(
    `
      SELECT
        sd.id,
        sd.external_id,
        sd.content,
        sd.metadata,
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

  return result.rows.map((row) => ({
    id: row.id,
    source_type: row.source_type,
    source_id: row.id,
    content: row.content,
    distance: row.distance,
    adm_no: row.adm_no,
    name: row.name,
    class: row.class
  }));
}
