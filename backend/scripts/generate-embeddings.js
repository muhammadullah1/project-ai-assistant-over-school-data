import { pool, query } from '../db/pool.js';
import { createEmbeddings } from '../services/embeddingService.js';
import { toPgVector } from '../utils/vectorUtils.js';
import { env } from '../config/env.js';

const BATCH_SIZE = 16;

async function fetchPendingDocuments(limit) {
  const result = await query(
    `
      SELECT id, content
      FROM school_documents
      WHERE embedding IS NULL
      ORDER BY id
      LIMIT $1
    `,
    [limit]
  );

  return result.rows;
}

async function embedBatch(rows) {
  const embeddings = await createEmbeddings(rows.map((row) => row.content));

  for (let index = 0; index < rows.length; index += 1) {
    await query(
      `
        UPDATE school_documents
        SET embedding = $2::vector(${env.embeddingDimensions})
        WHERE id = $1
      `,
      [rows[index].id, toPgVector(embeddings[index])]
    );
  }
}

try {
  let processed = 0;
  console.log(`Generating ${env.embeddingDimensions}-dim embeddings with ${env.embeddingModel}...`);

  while (true) {
    const rows = await fetchPendingDocuments(BATCH_SIZE);
    if (rows.length === 0) {
      break;
    }

    await embedBatch(rows);
    processed += rows.length;
    console.log(`Embedded ${processed} documents...`);
  }

  if (processed > 0) {
    await query(`
      CREATE INDEX IF NOT EXISTS idx_school_documents_vector
      ON school_documents USING ivfflat (embedding vector_cosine_ops)
      WITH (lists = 100)
    `);
  }

  console.table({ embedded: processed });
  console.log('Vector search index is ready.');
} finally {
  await pool.end();
}
