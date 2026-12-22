import { query } from '../db/pool.js';
import { createEmbedding } from './embeddingService.js';
import { toPgVector } from '../utils/vectorUtils.js';

export async function handbookAnswer(question) {
  const vector = await createEmbedding(question);
  const {
    rows: [match],
  } = await query(
    `
 WITH policies AS MATERIALIZED (
  SELECT id, content, metadata->>'title' AS title, embedding
  FROM school_documents
  WHERE metadata->>'doc_type'='handbook' AND metadata->>'dataset'='az26'
  AND embedding IS NOT NULL
 )
 SELECT id, content, title, 1-(embedding <=> $1::vector) AS similarity
 FROM policies ORDER BY similarity DESC LIMIT 1`,
    [toPgVector(vector)],
  );
  if (!match || match.similarity < 0.36)
    return {
      answer: 'I could not verify that in the school handbook.',
      sources: [],
    };
  return {
    answer: match.content,
    sources: [
      { source_id: match.id, source_type: 'handbook', label: match.title },
    ],
  };
}
