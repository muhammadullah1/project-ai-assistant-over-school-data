CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS school_documents (
  id SERIAL PRIMARY KEY,
  external_id TEXT UNIQUE NOT NULL,
  content TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  search_vector tsvector,
  embedding vector(384),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_school_documents_metadata ON school_documents USING gin (metadata);
