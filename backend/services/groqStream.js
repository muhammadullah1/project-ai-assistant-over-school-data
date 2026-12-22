// Only forward the answer field. Hold incomplete escape sequences until their next chunk.
function answerPrefix(content) {
  const match =
    /"answer"\s*:\s*"((?:[^"\\]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*)/.exec(
      content,
    );
  if (!match) return '';
  return JSON.parse('"' + match[1] + '"').replace(/[\uD800-\uDBFF]$/, '');
}

export async function readGroqStream(body, onText) {
  let buffer = '',
    content = '',
    sent = 0;
  const decoder = new TextDecoder();
  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return content;
      const event = JSON.parse(data);
      if (event.error) throw new Error('Generation interrupted');
      const delta = event.choices?.[0]?.delta?.content;
      if (!delta) continue;
      content += delta;
      const answer = answerPrefix(content);
      if (answer.length > sent) {
        onText(answer.slice(sent));
        sent = answer.length;
      }
    }
  }
  throw new Error('Incomplete generation');
}
