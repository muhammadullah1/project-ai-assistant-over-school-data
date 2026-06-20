import { pool, query } from '../db/pool.js';
import { buildDefaulterContent, buildFeeContent, buildStudentContent } from '../utils/schoolDataParser.js';
import { createEmbedding } from '../services/embeddingService.js';
import { toPgVector } from '../services/xaiClient.js';

async function upsertEmbedding(sourceType, sourceId, content) {
  const embedding = await createEmbedding(content);
  await query(
    `
      INSERT INTO school_embeddings (source_type, source_id, content, embedding)
      VALUES ($1, $2, $3, $4::vector)
      ON CONFLICT (source_type, source_id) DO UPDATE SET
        content = EXCLUDED.content,
        embedding = EXCLUDED.embedding,
        created_at = NOW()
    `,
    [sourceType, sourceId, content, toPgVector(embedding)]
  );
}

async function generateStudentEmbeddings() {
  const result = await query('SELECT * FROM students ORDER BY id');
  for (const student of result.rows) {
    await upsertEmbedding('student', student.id, buildStudentContent(student));
  }
  return result.rowCount;
}

async function generateFeeEmbeddings() {
  const result = await query(
    `
      SELECT fr.*, s.adm_no, s.name, s.class
      FROM fee_records fr
      JOIN students s ON s.id = fr.student_id
      ORDER BY fr.id
    `
  );

  for (const feeRecord of result.rows) {
    await upsertEmbedding('fee', feeRecord.id, buildFeeContent(feeRecord));
  }
  return result.rowCount;
}

async function generateDefaulterEmbeddings() {
  const result = await query(
    `
      SELECT d.*, s.adm_no, s.name, s.class
      FROM defaulters d
      JOIN students s ON s.id = d.student_id
      ORDER BY d.id
    `
  );

  for (const defaulter of result.rows) {
    await upsertEmbedding('defaulter', defaulter.id, buildDefaulterContent(defaulter));
  }
  return result.rowCount;
}

try {
  const students = await generateStudentEmbeddings();
  const fees = await generateFeeEmbeddings();
  const defaulters = await generateDefaulterEmbeddings();
  console.table({ students, fees, defaulters });
} finally {
  await pool.end();
}
