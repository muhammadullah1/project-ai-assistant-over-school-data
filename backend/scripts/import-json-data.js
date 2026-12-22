import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, withTransaction } from '../db/pool.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultJsonPath = path.resolve(__dirname, '../../data/school_data.json');
const jsonPath = path.resolve(process.argv[2] || defaultJsonPath);

async function importJsonDocuments(filePath) {
  const raw = await fs.readFile(filePath, 'utf8');
  const payload = JSON.parse(raw);
  const documents = payload.documents || [];

  if (!Array.isArray(documents) || documents.length === 0) {
    throw new Error('No documents found in JSON file.');
  }

  const stats = {
    documents: 0,
    skipped: 0
  };

  await withTransaction(async (client) => {
    for (const document of documents) {
      if (!document.id || !document.text) {
        stats.skipped += 1;
        continue;
      }

      await client.query(
        `
          INSERT INTO school_documents (external_id, content, metadata, search_vector)
          VALUES ($1, $2, $3::jsonb, to_tsvector('english', $2))
          ON CONFLICT (external_id) DO UPDATE SET
            content = EXCLUDED.content,
            metadata = EXCLUDED.metadata,
            search_vector = to_tsvector('english', EXCLUDED.content),
            embedding = CASE WHEN school_documents.content IS DISTINCT FROM EXCLUDED.content
                             THEN NULL ELSE school_documents.embedding END
        `,
        [document.id, document.text, JSON.stringify(document.metadata || {})]
      );

      stats.documents += 1;
    }
  });

  return stats;
}

try {
  const stats = await importJsonDocuments(jsonPath);
  console.log(`Imported ${jsonPath}`);
  console.table(stats);
} finally {
  await pool.end();
}
