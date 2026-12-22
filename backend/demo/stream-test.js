import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readGroqStream } from '../services/groqStream.js';
import { streamAnswer } from '../../frontend/src/streamAnswer.js';

test('model stream decodes split characters and escaped text without leaking JSON metadata', async () => {
  const answer = 'Fees · "Class 9S"\nPKR 500 🎓';
  const json = JSON.stringify({ answer, sourceIndexes: [1, 2] });
  const payload =
    [...json]
      .map(
        (content) =>
          'data: ' +
          JSON.stringify({ choices: [{ delta: { content } }] }) +
          '\r\n\r\n',
      )
      .join('') + 'data: [DONE]\n\n';
  async function* split() {
    for (const byte of Buffer.from(payload)) yield Buffer.of(byte);
  }
  const pieces = [];
  assert.equal(
    await readGroqStream(split(), (part) => pieces.push(part)),
    json,
  );
  assert.equal(pieces.join(''), answer);
  assert.ok(pieces.length > 2);
});

test('chat reader shows partial text before completion and applies a validated replacement', async (t) => {
  const chunks = new TransformStream();
  const writer = chunks.writable.getWriter();
  t.mock.method(
    globalThis,
    'fetch',
    async () =>
      new Response(chunks.readable, {
        headers: { 'Content-Type': 'application/x-ndjson' },
      }),
  );
  const updates = [];
  const result = streamAnswer('test', new AbortController().signal, (x) =>
    updates.push(x),
  );
  const send = (event) =>
    writer.write(new TextEncoder().encode(JSON.stringify(event) + '\n'));
  await send({ type: 'status', message: 'Searching' });
  await send({ type: 'delta', text: 'Working' });
  await send({ type: 'delta', text: '…' });
  assert.equal(updates[0].status, 'Searching');
  assert.equal(updates[1].answer, 'Working');
  await send({ type: 'done', replacement: 'Source text', sources: [] });
  assert.equal((await result).answer, 'Source text');
});

test('interrupted stream is never treated as a complete answer', async (t) => {
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('{"type":"row","text":"First row"}\n'),
  );
  await assert.rejects(
    streamAnswer('test', new AbortController().signal, () => {}),
    /before the final/,
  );
});
