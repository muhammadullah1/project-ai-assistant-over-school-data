import assert from 'node:assert/strict';
import { env } from '../config/env.js';
import { pool } from '../db/pool.js';
import { askSchoolAssistant } from '../services/chatService.js';

assert.equal(new URL(env.databaseUrl).pathname, '/school_demo');
assert.ok(!env.groqApiKey);
const cases = [
  [
    'Which kids still need to settle their school bills in 10F?',
    /^16 students with unpaid fees in 10F/,
  ],
  ['And what about 9S instead?', /students with unpaid fees in 9S/, true],
  [
    'Give me the three biggest outstanding accounts in 10F.',
    /^Highest unpaid balances in 10F/,
    false,
    3,
  ],
  ['What is the headcount of pupils in 9S?', /^48 active students in 9S/],
  ['Pull up the report card for Yasmin Rashid.', /Yasmin Rashid · AZ04801/],
  ['How much does she still owe us?', /Due PKR 7,500/, true],
];
let previous;
try {
  for (const [question, expected, follow, count] of cases) {
    const start = Date.now();
    const reply = await askSchoolAssistant(
      question,
      undefined,
      undefined,
      follow ? previous : undefined,
    );
    previous = reply.previous;
    console.log(
      question,
      reply.engine,
      reply.interpretedAs,
      reply.answer.split('\n')[0],
      Date.now() - start + 'ms',
    );
    if (
      reply.engine !== 'local model' ||
      !expected.test(reply.answer) ||
      (count && reply.answer.match(/AZ\d{5}/g)?.length !== count)
    )
      process.exitCode = 1;
  }
} finally {
  await pool.end();
}
