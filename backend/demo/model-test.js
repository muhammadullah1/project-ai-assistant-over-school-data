import test from 'node:test';
import assert from 'node:assert/strict';
import { compileIntent, interpret } from '../services/intent.js';

const plan = (action, extra = {}) => ({
  action,
  student: '',
  followUp: false,
  limit: 0,
  details: false,
  ...extra,
});

test('reject invented identities, invalid operations and out of bounds limits', () => {
  for (const intent of [
    null,
    plan('delete'),
    plan('profile', { student: 'Ali' }),
    plan('profile', { student: 'class' }),
    plan('highest_debt', { limit: 500 }),
  ]) {
    assert.deepEqual(
      compileIntent(intent, 'show the worst accounts in class 9S').sources,
      [],
    );
  }
  assert.ok(compileIntent(plan('paid'), 'show unpaid fees').answer);
});

test('follow-up keeps scope and applies new filters without copying them into fresh questions', () => {
  const old = 'top 3 highest dues students in class 9S in December';
  assert.equal(
    compileIntent(plan('highest_debt', { followUp: true }), 'now for 10F', old)
      .query,
    'top 3 highest dues students in class 10F dec',
  );
  assert.equal(
    compileIntent(plan('roster'), 'give me the roll', old).query,
    'list students',
  );
  assert.equal(
    compileIntent(
      plan('fee_history', { followUp: true }),
      'what did she pay?',
      'details of Yasmin Rashid',
    ).query,
    'fee history of yasmin rashid',
  );
});

test('local inference gets only the request and previous query and falls back when unavailable', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'http://127.0.0.1:11434/api/chat');
    const { messages } = JSON.parse(options.body);
    assert.deepEqual(JSON.parse(messages.at(-1).content), {
      question: 'Which kids are behind on tuition?',
      previous: 'list students in class 9S',
    });
    return Response.json({
      message: { content: JSON.stringify(plan('unpaid', { followUp: true })) },
    });
  });
  const result = await interpret(
    'Which kids are behind on tuition?',
    'list students in class 9S',
  );
  assert.equal(result.query, 'list students with pending dues in class 9S');
  mock.mock.mockImplementation(async () => {
    throw Error('offline');
  });
  assert.equal(await interpret('Who has money left to pay?'), null);
});
