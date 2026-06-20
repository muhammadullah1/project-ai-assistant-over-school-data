import { pipeline } from '@xenova/transformers';
import { env } from '../config/env.js';

let extractor;

async function getExtractor() {
  if (!extractor) {
    extractor = await pipeline('feature-extraction', env.embeddingModel);
  }
  return extractor;
}

export async function createEmbedding(text) {
  const model = await getExtractor();
  const output = await model(text, { pooling: 'mean', normalize: true });
  return Array.from(output.data);
}

export async function createEmbeddings(texts) {
  const vectors = [];
  for (const text of texts) {
    vectors.push(await createEmbedding(text));
  }
  return vectors;
}
