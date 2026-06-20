# School Records Assistant — Run Guide

Step-by-step instructions to set up and run the app locally.

## Prerequisites

- **Node.js** (v18+ recommended)
- **Docker Desktop** (for Postgres)
- **Groq API key** (free tier available) — [console.groq.com](https://console.groq.com)

## Project layout

```
project-ai-assistant-over-school-data/
├── backend/          # Express API, RAG, Groq integration
├── frontend/         # React chat UI
├── data/
│   └── school_data.json   # Source data (2,347 documents)
├── docker-compose.yml     # Postgres 16 (Docker)
├── .env                   # Environment variables (not committed)
└── model_docs/            # Documentation
```

---

## One-time setup

Open a terminal in the project root:

```bash
cd /Users/air/Documents/Codex/2026-06-20/project-ai-assistant-over-school-data
```

### Step 1 — Install packages

```bash
npm install
```

### Step 2 — Configure environment

Create or edit `.env` in the project root:

```env
PORT=4000
DATABASE_URL=postgres://postgres:postgres@localhost:5433/school_rag
GROQ_API_KEY=your-groq-api-key-here
GROQ_CHAT_MODEL=llama-3.3-70b-versatile
CLIENT_ORIGIN=http://localhost:5173
```

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Docker Postgres on port **5433** |
| `GROQ_API_KEY` | Groq API key for chat answers |
| `GROQ_CHAT_MODEL` | Llama model for answers |
| `EMBEDDING_MODEL` | Local embedding model (default: Xenova/all-MiniLM-L6-v2) |
| `EMBEDDING_DIMENSIONS` | Vector size for pgvector (default: 384) |

Get a free Groq key at [console.groq.com/keys](https://console.groq.com/keys). Embeddings run **locally** — no extra API key needed.

### Step 3 — Start Postgres (Docker)

Start **Docker Desktop**, then:

```bash
docker compose -p school_rag up -d
```

Verify the container is running:

```bash
docker ps --filter name=school_rag_postgres
```

Expected: Postgres container on port `5433->5432`.

### Step 4 — Create database tables + search index

```bash
npm run db:migrate
```

Expected output:
- `Database schema is ready.`
- `Search index updated for 2347 documents.`

### Step 5 — Import school data

```bash
npm run import
```

Loads `data/school_data.json` into the `school_documents` table (~2,347 records).

### Step 6 — Generate embeddings (required)

Builds vector index for semantic search using a **local** embedding model:

```bash
npm run embeddings
```

First run downloads the model (~25MB) and processes all documents. May take 5–15 minutes.

---

## Run the app (every session)

### Step 1 — Start Docker Postgres

```bash
docker compose -p school_rag up -d
```

Skip if Docker is already running and the container is up.

### Step 2 — Start frontend + backend

```bash
npm run dev
```

Keep this terminal open while using the app.

### Step 3 — Open in browser

| Service | URL |
|---|---|
| **Frontend (chat UI)** | http://localhost:5173/ |
| **Backend health check** | http://localhost:4000/health |

If port 5173 is in use, Vite picks the next free port (e.g. **5174**). Check the terminal output for the exact URL.

### Step 4 — Stop the app

Press `Ctrl+C` in the terminal running `npm run dev`.

To stop Postgres:

```bash
docker compose -p school_rag down
```

---

## npm scripts reference

| Command | Description |
|---|---|
| `npm run dev` | Start React frontend + Express API |
| `npm run server:dev` | Backend only (with auto-reload) |
| `npm run client:dev` | Frontend only |
| `npm run db:up` | Start Docker Postgres |
| `npm run db:down` | Stop Docker Postgres |
| `npm run db:migrate` | Apply database schema + build search index |
| `npm run import` | Import `data/school_data.json` |
| `npm run embeddings` | Generate pgvector embeddings (local model) |
| `npm run build` | Production frontend build |
| `npm run preview` | Preview production build |

---

## How it works

```
User question
    ↓
Frontend (React) → POST /api/chat
    ↓
Embed question (local model)
    ↓
pgvector cosine search on school_documents
    ↓
Top matching records sent to Groq (Llama)
    ↓
JSON answer + sources returned to UI
```

- **Embeddings**: Local Transformers.js model (free)
- **Vector DB**: pgvector in PostgreSQL
- **Chat**: Groq API (`llama-3.3-70b-versatile`)

---

## Troubleshooting

### Chat returns a Groq API error

1. Confirm `GROQ_API_KEY` in `.env` starts with `gsk_`
2. Get or regenerate a key at [console.groq.com/keys](https://console.groq.com/keys)
3. Restart the server: `npm run dev`

### Chat returns empty or wrong results

Rebuild vectors:

```bash
npm run db:migrate
npm run import
npm run embeddings
```

### Database connection failed

1. Ensure Docker Desktop is running.
2. Start Postgres:
   ```bash
   docker compose -p school_rag up -d
   ```
3. Confirm `DATABASE_URL` in `.env` uses port **5433**:
   ```env
   DATABASE_URL=postgres://postgres:postgres@localhost:5433/school_rag
   ```

### Docker container name conflict

If `school_rag_postgres` already exists:

```bash
docker rm -f school_rag_postgres
docker compose -p school_rag up -d
```

### Port already in use

- **5173 busy** — Vite auto-switches to 5174; use the URL shown in the terminal.
- **4000 busy** — Change `PORT` in `.env` and restart `npm run dev`.

### Re-import data from scratch

```bash
docker compose -p school_rag down -v   # removes DB volume
docker compose -p school_rag up -d
npm run db:migrate
npm run import
npm run embeddings
```

---

## Quick start (copy-paste)

First time:

```bash
npm install
docker compose -p school_rag up -d
npm run db:migrate
npm run import
npm run embeddings
npm run dev
```

Daily use:

```bash
docker compose -p school_rag up -d
npm run dev
```
