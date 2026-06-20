# AI Assistant Over School Data Using RAG

This project implements a Retrieval Augmented Generation assistant over school Excel data.

It does not train or fine-tune a model. Excel sheets are normalized into PostgreSQL, embedded with OpenAI embeddings, stored in pgvector, retrieved by vector similarity, and sent as context to GPT or a local Ollama model.

## Setup

1. Install PostgreSQL and pgvector.
2. Create a database:

```bash
createdb school_rag
```

3. Copy environment variables:

```bash
cp .env.example .env
```

4. Install dependencies:

```bash
npm install
```

5. Run migrations:

```bash
npm run db:migrate
```

6. Import an Excel workbook:

```bash
npm run import -- ./path/to/school-data.xlsx
```

7. Generate embeddings:

```bash
npm run embeddings
```

8. Start the app:

```bash
npm run dev
```

Backend: `http://localhost:4000`

Frontend: `http://localhost:5173`

## Excel Import

The importer detects month columns like `JULY 2023`, `AUG 2023`, and `JAN 2025`.

Supported fee cell parsing:

- `99562` -> paid receipt
- `BAL500` -> balance 500
- `STRUCK OFF` -> student status struck off
- empty -> missing

Worksheets are classified by name:

- current student sheets: names containing `current`
- alumni sheets: names containing `alumni`
- defaulter sheets: names containing `defaulter`

If sheet names are different, the importer still attempts to infer columns from headers.
