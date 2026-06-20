export function toPgVector(embedding) {
  return `[${embedding.join(',')}]`;
}
