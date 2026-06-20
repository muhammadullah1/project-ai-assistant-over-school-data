import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../db/pool.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = path.resolve(__dirname, '../db/schema.sql');

try {
  const schema = await fs.readFile(schemaPath, 'utf8');
  await pool.query(schema);

  await pool.query(`
    ALTER TABLE school_documents
    ADD COLUMN IF NOT EXISTS search_vector tsvector
  `);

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
  console.log(`Search index updated for ${indexed.rowCount} documents.`);
} finally {
  await pool.end();
}
