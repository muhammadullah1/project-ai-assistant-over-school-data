import { env, requireEnv } from '../config/env.js';

const XAI_BASE_URL = 'https://api.x.ai/v1';

async function xaiFetch(path, body) {
  requireEnv('XAI_API_KEY', env.xaiApiKey);

  const response = await fetch(`${XAI_BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.xaiApiKey}`
    },
    body: JSON.stringify(body)
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = payload.error?.message || payload.error || payload.message || response.statusText;
    throw new Error(`xAI API error (${response.status}): ${message}`);
  }

  return payload;
}

export function toPgVector(embedding) {
  return `[${embedding.join(',')}]`;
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

export function extractResponseText(response) {
  if (typeof response.output_text === 'string' && response.output_text.trim()) {
    return response.output_text;
  }

  if (!Array.isArray(response.output)) {
    return '';
  }

  const textParts = [];

  for (const item of response.output) {
    if (item.type !== 'message' || !Array.isArray(item.content)) {
      continue;
    }

    for (const part of item.content) {
      if (part.type === 'output_text' && part.text) {
        textParts.push(part.text);
      }
    }
  }

  return textParts.join('\n').trim();
}

export async function createXaiResponse({ system, user, store = false }) {
  const payload = await xaiFetch('/responses', {
    model: env.xaiChatModel,
    store,
    input: [
      { role: 'system', content: system },
      { role: 'user', content: user }
    ]
  });

  return extractResponseText(payload);
}

export async function createXaiEmbedding(input) {
  const body = {
    model: env.xaiEmbeddingModel,
    input
  };

  if (env.embeddingDimensions) {
    body.dimensions = env.embeddingDimensions;
  }

  const payload = await xaiFetch('/embeddings', body);
  const items = Array.isArray(payload.data) ? payload.data : [];

  if (items.length === 0) {
    throw new Error('xAI embeddings response did not include any vectors.');
  }

  return items.map((item) => item.embedding);
}
