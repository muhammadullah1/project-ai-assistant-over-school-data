CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS students (
  id SERIAL PRIMARY KEY,
  adm_no VARCHAR UNIQUE NOT NULL,
  name TEXT NOT NULL,
  class TEXT,
  bus_no TEXT,
  monthly_fee NUMERIC,
  transport_fee NUMERIC,
  status TEXT NOT NULL DEFAULT 'active',
  remarks TEXT,
  student_type TEXT NOT NULL CHECK (student_type IN ('current', 'alumni'))
);

CREATE TABLE IF NOT EXISTS fee_records (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  year INTEGER NOT NULL,
  receipt_no TEXT,
  balance NUMERIC,
  status TEXT NOT NULL CHECK (status IN ('paid', 'balance', 'missing')),
  remarks TEXT,
  UNIQUE (student_id, month, year)
);

CREATE TABLE IF NOT EXISTS defaulters (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  balance NUMERIC NOT NULL DEFAULT 0,
  month INTEGER CHECK (month BETWEEN 1 AND 12),
  year INTEGER,
  UNIQUE (student_id, month, year)
);

CREATE TABLE IF NOT EXISTS school_embeddings (
  id SERIAL PRIMARY KEY,
  source_type TEXT NOT NULL CHECK (source_type IN ('student', 'fee', 'defaulter')),
  source_id INTEGER NOT NULL,
  content TEXT NOT NULL,
  embedding vector(1536) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (source_type, source_id)
);

CREATE TABLE IF NOT EXISTS school_documents (
  id SERIAL PRIMARY KEY,
  external_id TEXT UNIQUE NOT NULL,
  content TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  embedding vector(1024),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_students_class ON students (class);
CREATE INDEX IF NOT EXISTS idx_students_status ON students (status);
CREATE INDEX IF NOT EXISTS idx_fee_records_status ON fee_records (status);
CREATE INDEX IF NOT EXISTS idx_school_documents_metadata ON school_documents USING gin (metadata);
CREATE INDEX IF NOT EXISTS idx_school_documents_vector ON school_documents USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
CREATE INDEX IF NOT EXISTS idx_school_embeddings_vector ON school_embeddings USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
