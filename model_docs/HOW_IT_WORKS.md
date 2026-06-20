# How the System Works

Real RAG architecture: **import data → embed → pgvector search → Groq answers**.

---

## Architecture

```
Excel / CSV / JSON
       ↓
  npm run import        →  PostgreSQL (school_documents)
       ↓
  npm run embeddings    →  Local model → vector(384) in pgvector
       ↓
  User question
       ↓
  Embed question (same model)
       ↓
  pgvector cosine search + metadata boost
       ↓
  Top records → Groq (Llama) → answer + sources
```

| Layer | Technology |
|---|---|
| **Data store** | PostgreSQL 16 (Docker) + **pgvector** |
| **Embeddings** | Local `Xenova/all-MiniLM-L6-v2` (384 dims, free, no API key) |
| **Vector search** | pgvector `<=>` cosine distance |
| **LLM answers** | Groq API (`llama-3.3-70b-versatile`) |
| **UI** | React + Vite |

Groq provides the **LLM only**. Groq has no embeddings API, so embeddings run **locally** via Transformers.js.

---

## Data flow

### 1. Import (`npm run import`)

Reads `data/school_data.json` and inserts rows into `school_documents`:

- `content` — full text of each student/summary record
- `metadata` — name, adm_num, class, doc_type, etc.
- `search_vector` — keyword index (backup search)

The JSON file is **not** read at chat time.

### 2. Embed (`npm run embeddings`)

For each document without an embedding:

1. Local model encodes `content` → 384-dimensional vector
2. Vector stored in `embedding vector(384)` column
3. IVFFlat index created for fast similarity search

Run once after import, or again after data changes.

### 3. Chat (`npm run dev`)

Each question:

1. **Embed the question** with the same local model
2. **Vector search** — find nearest documents in pgvector
3. **Metadata boost** — also match on student name / admission number
4. **Keyword fallback** — if no embeddings exist yet
5. Send top 10 records to **Groq** as context
6. Groq returns JSON answer + source indexes

---

## Why this is real RAG

- **Semantic search**: "IQRA KHALID info" matches IQRA KHALID's record because embeddings capture meaning, not exact keywords
- **pgvector**: proper vector database queries, not JSON grep
- **Grounded answers**: LLM only sees retrieved records, not the full dataset

---

## Setup commands

```bash
docker compose -p school_rag up -d
npm run db:migrate
npm run import
npm run embeddings    # ~5-15 min for 2,347 docs (first run downloads model)
npm run dev
```

---

## Known limitations

| Limitation | Notes |
|---|---|
| No chat memory | Each question searched independently |
| Local embeddings | Good quality, not as strong as OpenAI/xAI large embedding models |
| First embedding run is slow | Downloads ~25MB model, processes 2,347 docs |
| IVFFlat index | Built after embeddings; needs data before index is useful |
| Excel/CSV | Currently imports JSON; Excel/CSV import can be added to the same pipeline |

---

## File map

```
backend/services/embeddingService.js   Local vector generation
backend/services/ragService.js           pgvector + metadata + keyword search
backend/services/groqClient.js         Groq LLM API
backend/services/chatService.js        RAG prompt + answer parsing
backend/scripts/import-json-data.js    JSON → Postgres
backend/scripts/generate-embeddings.js Content → vectors
backend/db/schema.sql                  pgvector schema
data/school_data.json                  Source data
```
