import pg from 'pg';
import { env, requireEnv } from '../config/env.js';

requireEnv('DATABASE_URL', env.databaseUrl);

export const pool = new pg.Pool({
  connectionString: env.databaseUrl
});

export async function query(text, params) {
  return pool.query(text, params);
}

export async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
