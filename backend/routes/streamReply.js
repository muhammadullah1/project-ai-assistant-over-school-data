import { once } from 'node:events';
import { askSchoolAssistant } from '../services/chatService.js';

export async function streamReply(question, res, roster, previous) {
  const controller = new AbortController();
  const { signal } = controller;
  res.once('close', () => controller.abort());
  res.set({
    'Content-Type': 'application/x-ndjson; charset=utf-8',
    'Cache-Control': 'no-store, no-transform',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  const send = (event) => {
    signal.throwIfAborted();
    return res.write(JSON.stringify(event) + '\n');
  };
  let streamed = '';
  try {
    const result = await askSchoolAssistant(
      question,
      {
        signal,
        status: (message) => send({ type: 'status', message }),
        correction: (text) => send({ type: 'correction', text }),
        delta(text) {
          streamed += text;
          send({ type: 'delta', text });
        },
      },
      roster,
      previous,
    );
    signal.throwIfAborted();
    if (!streamed) {
      const lines = result.answer.split('\n');
      for (const [index, line] of lines.entries()) {
        if (!send({ type: 'row', text: (index ? '\n' : '') + line })) {
          await once(res, 'drain', { signal });
        }
      }
    }
    send({
      type: 'done',
      sources: result.sources,
      roster: result.roster,
      previous: result.previous,
      engine: result.engine,
      suggestion: result.suggestion,
      replacement:
        streamed && streamed !== result.answer ? result.answer : undefined,
    });
  } catch {
    if (!signal.aborted) send({ type: 'error' });
  } finally {
    if (!res.destroyed) res.end();
  }
}
