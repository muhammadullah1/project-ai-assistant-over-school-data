# How a question becomes an answer

[Start here to run the app](RUN.md). [Example input](demo.json) contains fictional records.

## Live web replies

The browser posts a question to `/api/chat` and requests `application/x-ndjson`. It reads one event per line, showing lookup progress, spelling corrections, answer text and finally sources. Demo reports arrive in rows once the calculations finish. When Groq is enabled outside demo mode, the server forwards answer text as the model generates it. Stop closes the stream and leaves the next draft intact. Mobile shares the web stream reader. Each client stores its own chat list in memory. Older clients can still request a single JSON reply.

## Demo mode

The demo uses a separate school_demo database. The student register contains one canonical profile per AZ admission ID. Structured queries use PostgreSQL and application code for exact name matches, filtered counts, grades and payment arithmetic. The assistant uses MiniLM and pgvector for semantic handbook search, restricted to handbook entries. It never resolves unknown names by finding a similar vector. The demo does not use a hosted LLM. Recognition and coverage depend on wording. This is not an unrestricted natural language interface.

## Local language understanding

In demo mode, straightforward commands and identifiers use direct lookups. For conversational questions the server sends the corrected text and the previous successful request to Qwen 2.5 3B on loopback. The text can include names and IDs. No database rows are sent to the model. It selects a read operation and parameters using a JSON schema. The server validates the selection and translates it into a register query. Totals, ordering and profile fields come from the records service.

The clients show the interpretation for review. A follow-up can reuse the previous request's class, month, ranking or student. This is one turn of context, with separate pagination state for the register. Unsupported requests may trigger clarification. When inference fails, the server falls back to its original parser. The standard non-demo Groq flow stays separate.

## Preparing the data

1. The [JSON importer](../backend/scripts/import-json-data.js) reads the documents array. It stores each document as a row in the PostgreSQL table school_documents. Excel and CSV require conversion first.
2. The [migration](../backend/scripts/run-migrations.js) enables pgvector and prepares the table and keyword index. Run the migration before the first import.
3. The [embedding job](../backend/scripts/generate-embeddings.js) uses Transformers.js and Xenova/all-MiniLM-L6-v2 locally in Node. Each document's text becomes 384 numbers. The job processes missing embeddings in batches of 16 and creates an IVFFlat index after processing rows. It does not train a model.

| Column | Role |
| --- | --- |
| external_id | Unique identifier for repeat imports |
| content | Document text used for embedding and answers |
| metadata | JSON fields for filters such as student name, class and category |
| search_vector | PostgreSQL text search tokens for keyword matching |
| embedding | pgvector column used to compare meaning by cosine distance |

## Answering a question outside demo mode

The React web app and Expo mobile client both send a question to POST /api/chat. The [retrieval service](../backend/services/ragService.js) tries targeted SQL queries for class counts, names, fees and status. Other queries can use vector similarity and keyword fallback. A successful class count alone does not prove that embeddings were generated.

The [chat service](../backend/services/chatService.js) sends the question and selected records to Groq. It can fall back to retrieved text if generation fails. The response contains an answer and source labels. The original JSON is not read on each question.

The included Docker Compose file runs PostgreSQL. The separate compose.model.yaml runs Ollama. The school_demo database selects the local demo workflow. Other database names select the retrieval and Groq workflow. See the [architecture guide](ARCHITECTURE.md).
