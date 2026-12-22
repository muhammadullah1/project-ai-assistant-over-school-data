import { pool } from '../db/pool.js';
import { env } from '../config/env.js';

try {
  const url = new URL(env.databaseUrl);
  const { rows: [db] } = await pool.query(`
    SELECT current_database() AS database, current_setting('server_version') AS version,
           EXISTS (SELECT 1 FROM pg_available_extensions WHERE name='vector') AS vector_available,
           EXISTS (SELECT 1 FROM pg_extension WHERE extname='vector') AS vector_enabled,
           to_regclass('school_documents') AS documents_table
  `);
  console.table({ host: url.hostname, port: url.port || '5432', ...db });
  if (db.documents_table) {
    const { rows: [counts] } = await pool.query(`
      SELECT count(*) AS documents, count(embedding) AS embedded,
             count(*) FILTER (WHERE embedding IS NULL) AS pending
      FROM school_documents
    `);
    console.table(counts);
  } else {
    console.log(db.vector_available
      ? 'No school_documents table. Run npm run db:migrate on the intended database.'
      : 'Install pgvector on this PostgreSQL server before running the migration.');
  }
} finally {
  await pool.end();
}
