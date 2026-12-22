// A network chunk may end in the middle of a UTF-8 character or a JSON line.
export async function streamAnswer(
  question,
  signal,
  update,
  roster,
  previous,
  url = '/api/chat',
  transport = fetch,
) {
  const response = await transport(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/x-ndjson',
    },
    body: JSON.stringify({ question, roster, previous }),
    signal,
  });
  if (!response.ok) throw new Error('Request failed');
  if (response.headers.get('content-type')?.includes('application/json')) {
    const reply = await response.json();
    if (!reply.answer) throw new Error('Empty answer');
    return reply;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const reply = { answer: '' };
  let pending = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) throw new Error('Stream ended before the final event');
      pending += decoder.decode(value, { stream: true });
      const events = pending.split('\n');
      pending = events.pop();
      for (const line of events) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.type === 'error') throw new Error('Response interrupted');
        if (event.type === 'status') reply.status = event.message;
        if (event.type === 'correction') reply.interpretedAs = event.text;
        if (event.type === 'delta' || event.type === 'row')
          reply.answer += event.text;
        if (event.type === 'done') {
          const answer = event.replacement ?? reply.answer;
          if (!answer.trim()) throw new Error('Empty answer');
          return {
            ...reply,
            answer,
            sources: event.sources,
            roster: event.roster,
            previous: event.previous,
            engine: event.engine,
            suggestion: event.suggestion,
          };
        }
        update({ ...reply });
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
