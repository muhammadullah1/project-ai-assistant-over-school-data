import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../db/pool.js';
import { env } from '../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.resolve(__dirname, '../db/schema.sql');

try {
  await pool.query('CREATE EXTENSION IF NOT EXISTS vector');

  const schema = await fs.readFile(schemaPath, 'utf8');
  await pool.query(schema);

  await pool.query(`
    ALTER TABLE school_documents
    ADD COLUMN IF NOT EXISTS search_vector tsvector
  `);

  await pool.query(`
    ALTER TABLE school_documents
    ADD COLUMN IF NOT EXISTS embedding vector(${env.embeddingDimensions})
  `);
  const { rows: [column] } = await pool.query(`
    SELECT atttypmod AS dimensions FROM pg_attribute
    WHERE attrelid = 'school_documents'::regclass AND attname = 'embedding' AND NOT attisdropped
  `);
  if (column.dimensions !== env.embeddingDimensions) {
    throw new Error(`Stored vector width is ${column.dimensions}, configured width is ${env.embeddingDimensions}. Existing embeddings were preserved.`);
  }

  const indexed = await pool.query(`
    UPDATE school_documents
    SET search_vector = to_tsvector('english', content)
    WHERE search_vector IS NULL
    RETURNING id
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_school_documents_fts
    ON school_documents USING gin (search_vector)
  `);

  console.log('Database schema is ready.');
  console.log(`Keyword index updated for ${indexed.rowCount} documents.`);
  console.log('Run `npm run embeddings` to build vector index for semantic search.');
} finally {
  await pool.end();
}
