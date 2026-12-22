import { spawnSync } from 'node:child_process';
import { env } from '../config/env.js';
const db = new URL(env.databaseUrl);
if (!['localhost', '127.0.0.1'].includes(db.hostname))
  throw Error('Use a local demo database.');
db.pathname = '/school_demo';
const args =
  process.argv[2] === 'ui-test'
    ? [process.execPath, 'mobile/test/web-chat.mjs']
    : process.argv[2] === 'test'
      ? [process.execPath, 'backend/demo/test.js']
      : ['npm', 'run', 'dev'];
const result = spawnSync(args[0], args.slice(1), {
  stdio: 'inherit',
  env: { ...process.env, DATABASE_URL: db.href, GROQ_API_KEY: '' },
});
process.exitCode = result.status ?? 1;
