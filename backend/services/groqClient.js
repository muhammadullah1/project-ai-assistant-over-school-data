import { readGroqStream } from './groqStream.js';
import { setTimeout as wait } from 'node:timers/promises';
import { env, requireEnv } from '../config/env.js';

const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';

async function groqFetch(path, body, signal, attempt = 0) {
  requireEnv('GROQ_API_KEY', env.groqApiKey);

  const response = await fetch(`${GROQ_BASE_URL}${path}`, {
    signal,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.groqApiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (response.ok && body.stream) return response.body;
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message =
      payload.error?.message || payload.error || response.statusText;

    if (response.status === 429 && attempt < 2) {
      const retryMatch = String(message).match(/try again in ([0-9.]+)s/i);
      const waitMs = retryMatch
        ? Math.ceil(Number(retryMatch[1]) * 1000) + 250
        : 2000;
      await wait(waitMs, undefined, { signal });
      return groqFetch(path, body, signal, attempt + 1);
    }

    throw new Error(`Groq API error (${response.status}): ${message}`);
  }

  return payload;
}

export function parseJsonFromText(text) {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

export async function createGroqChatResponse({ system, user, signal, onText }) {
  const payload = await groqFetch(
    '/chat/completions',
    {
      stream: Boolean(onText),
      model: env.groqChatModel,
      temperature: 0,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      response_format: { type: 'json_object' },
    },
    signal,
  );

  if (onText) return readGroqStream(payload, onText);
  return payload.choices?.[0]?.message?.content || '';
}
