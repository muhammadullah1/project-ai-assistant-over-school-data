import { createXaiEmbedding } from './xaiClient.js';

export async function createEmbedding(input) {
  const [embedding] = await createXaiEmbedding(input);
  return embedding;
}

export async function createEmbeddings(inputs) {
  return createXaiEmbedding(inputs);
}
