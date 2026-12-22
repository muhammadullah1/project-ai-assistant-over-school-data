import { spawnSync } from 'node:child_process';
import { env } from '../config/env.js';
const db = new URL(env.databaseUrl);
if (!['localhost', '127.0.0.1'].includes(db.hostname))
  throw Error('Use a local demo database.');
db.pathname = '/school_demo';
for (const args of [
  ['backend/demo/generate.js'],
  ['backend/scripts/run-migrations.js'],
  ['backend/scripts/import-json-data.js', 'model_docs/demo.json'],
  ['backend/scripts/import-json-data.js', 'data/az26.json'],
  ['backend/scripts/generate-embeddings.js'],
  ['backend/scripts/db-status.js'],
]) {
  const p = spawnSync(process.execPath, args, {
    env: { ...process.env, DATABASE_URL: db.href },
    stdio: 'inherit',
  });
  if (p.status !== 0) process.exit(1);
}
