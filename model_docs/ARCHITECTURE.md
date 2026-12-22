# Classroom AI from zero to an answer

**Start with a question.** If you ask “Which kids still need to settle their school bills in 10F?”, the assistant has two jobs. It must understand that “settle their school bills” means unpaid fees. Then it must check the actual ledger. Qwen can help with the first job. PostgreSQL and the records service do the second.

[Setup and commands](RUN.md) · [Sample input](demo.json) · [Live model scenarios](../backend/demo/model-live.js)

## 1. The whole system

```mermaid
flowchart TD
    web["React web · Vite 5174"] -->|"/api proxy"| api["Node and Express · 5000"]
    phone["React Native · Expo Go"] --> metro["Metro · 8082"]
    metro -->|"chat and audio proxy"| api
    api -->|"POST /api/transcribe"| whisper["Mac audio conversion and Whisper"]
    whisper -->|"transcript for review or sending"| phone
    api -->|"POST /api/chat"| router["Correct spelling and choose a path"]
    router -->|"school_demo"| demo["Interpret the request"]
    demo <-->|"conversational questions"| qwen["Ollama · Qwen 2.5 3B · 11434"]
    demo -->|"student or report"| records["Records service"]
    demo -->|"policy question"| handbook["MiniLM and handbook search"]
    records <--> db[("PostgreSQL and pgvector · 5433")]
    handbook <--> db
    router -->|"other database"| rag["Targeted search, vector or keyword retrieval"]
    rag <--> db
    rag -->|"selected records and question"| groq["Groq if configured"]
    groq --> reply["Answer and sources"]
    rag -->|"retrieval fallback"| reply
    records --> reply
    handbook --> reply
    reply -->|"stream or single JSON response"| clients["Web or mobile"]
```

**Read the diagram in three layers.** The clients collect input and render replies. Express coordinates the work. PostgreSQL stores the facts. Only some paths need a model. The separate preparation pipeline in section 3 fills the database before you ask a question.

### What runs where

| Component | Location in the checked setup | Responsibility |
| --- | --- | --- |
| [React web](../frontend/src/App.jsx) | Mac, [localhost port 5174](http://localhost:5174) | Chat history, voice dictation, streaming, tables and actions |
| [Expo client](../mobile/src/screens/AssistantScreen.tsx) | Phone with Expo Go SDK 58 | Native UI, recording, chat threads, roster navigation |
| [Metro](../mobile/metro.config.js) | Mac, port 8082 in the run command | Serves the development bundle and forwards chat and transcription requests |
| [Express](../backend/server.js) | Mac, port 5000 | Validates requests, routes work and sends results |
| [PostgreSQL 16](../docker-compose.yml) | Local Docker container, Mac port 5433 to container port 5432 | Stores records, keywords and vectors in one database |
| [Ollama](../compose.model.yaml) | Separate Docker container, loopback port 11434 | Runs Qwen for language understanding in the demo |
| [MiniLM](../backend/services/embeddingService.js) | Node process using Transformers.js | Turns text into 384 numbers for similarity search |
| [Whisper Base English](../backend/services/transcription.js) | Node process on the Mac | Converts mobile audio to text |
| [Groq](../backend/services/groqClient.js) | External service | Optional generated answers outside the demo |

“Local” describes where the service runs. Docker describes how it runs. This Mac currently runs PostgreSQL and Ollama locally in **two separate containers**. The demo does not use the Homebrew server on 5432. The model commands leave the database container alone. There is no separate hosted vector database in this setup.

## 2. Running it from zero

Use Node 24, npm and Docker Desktop. Run commands from the repository root. Follow [RUN.md](RUN.md) to configure the root `.env` and check the database name, host and port. Keep secrets out of the clients.

**On a fresh machine** with the included database configuration, install dependencies and initialize the demo once. Skip database creation if it already exists. The setup script regenerates the synthetic JSON file. Back up manual changes before rerunning it.

```bash
npm ci
npm --prefix mobile ci
docker compose -p school_rag up -d --wait postgres
docker exec school_rag_postgres createdb -U postgres school_demo
npm run demo:setup
```

**On this populated Mac** use the following startup sequence when services are stopped. The first model download needs internet access. Subsequent starts reuse the Docker volume.

```bash
docker compose -p school_rag up -d --wait postgres
npm run model:up
npm run demo
```

In a second terminal for the phone, run

```bash
cd mobile
npx expo start --go --clear --port 8082
```

Open the web client or scan the QR code in Expo Go on the same trusted Wi-Fi. No emulator is needed. If the services are already running, avoid starting another copy. Restart Metro after changing its proxy configuration.

**Why the command matters.** [The demo launcher](../backend/demo/launch.js) takes the local database URL, substitutes the database name `school_demo`, clears the Groq key and runs the web and API development servers together. These overrides apply to child processes. A separate terminal running `npm run db:status` can still show the regular database from `.env`. Check the running server at [API overview](http://localhost:5000/api/overview). Look for `demo: true` and `students: 5200`. [Health](http://localhost:5000/health) only tells you that Express responds.

## 3. Where the information comes from

```mermaid
flowchart LR
    names["names.json and generation rules"] --> generate["generate.js"]
    policies["handbook.json"] --> generate
    generate --> file["data/az26.json"]
    file --> importer["JSON importer"]
    examples["model_docs/demo.json"] --> importer
    importer --> rows[("school_documents")]
    rows -->|"content with missing vectors"| model["MiniLM"]
    model -->|"384 numbers per document"| rows
```

[The setup script](../backend/demo/setup.js) performs these steps in order.

1. [Generate](../backend/demo/generate.js) a repeatable fictional school using a fixed random seed, [name pools](../backend/demo/names.json), tuition rules and [handbook text](../backend/demo/handbook.json). It writes `data/az26.json`. The generated data directory is ignored by Git. A fresh clone may have no generated file.
2. [Migrate](../backend/scripts/run-migrations.js) the database. Enable the vector extension, create the table, verify vector width and prepare the keyword index.
3. [Import](../backend/scripts/import-json-data.js) three small example documents and the generated dataset. Each JSON object needs an ID and text. The importer inserts or updates rows by external ID. An updated text clears its old embedding. Missing IDs in a later file are not deleted from the database.
4. [Embed](../backend/scripts/generate-embeddings.js) missing rows in batches of 16. MiniLM processes the content with mean pooling and normalization. New vectors go back into the same rows. The script prepares an IVFFlat cosine index after processing new rows.
5. [Check status](../backend/scripts/db-status.js). After preparation, requests read PostgreSQL. They do not reopen a spreadsheet for each answer.

### Why 5,211 database rows represent 5,200 students

| Data in the verified demo | Count |
| --- | ---: |
| Active AZ students | 4,992 |
| Alumni | 104 |
| Struck-off students | 104 |
| Total AZ student profiles | 5,200 |
| Handbook documents | 8 |
| Additional legacy example documents | 3 |
| Total document rows with embeddings | 5,211 |

There are 13 grades, eight sections per grade and 50 profiles per section. Each section has 48 active students, one alumnus and one struck-off student. That explains why a class count can return 48 while an all-status roster contains 50. The three legacy documents are outside the AZ cohort. Broad school totals use the AZ dataset. Explicit name or ID searches can also reach examples.

### Is the database tabular or vector?

Both. The [schema](../backend/db/schema.sql) defines a PostgreSQL table called `school_documents`. Its rows include structured data and a vector column.

| Column | What it means |
| --- | --- |
| `id` | Internal row key |
| `external_id` | Stable import key, for example `az26_AZ04801` |
| `content` | Short searchable summary or handbook passage |
| `metadata` | JSONB containing the name, ID, class, status, marks, attendance, guardian and fee ledger for a student |
| `search_vector` | PostgreSQL full-text tokens for matching words |
| `embedding` | pgvector representation of the content for matching meaning |
| `created_at` | Insertion timestamp |

Each student has six ledger entries nested in their metadata for July through December 2026. That is 31,200 monthly entries inside 5,200 profiles. The demo does not maintain a separate payments table. The summary text omits much of the detailed metadata. This is why structured lookup matters even though every row has an embedding.

**Embedding versus training.** An embedding is a searchable description of text expressed as numbers. Re-embedding changed content updates the search index. It does not teach Qwen new facts or change its weights. The app uses pretrained models. No fine-tuning happens here.

## 4. What happens when you speak or type

### Input

- **Web** uses the [browser speech recognizer](../frontend/src/dictation.js). It combines interim and final segments, resumes after short interruptions and stops after 15 seconds without transcript activity or at 500 characters. Stop allows a final revision. The browser's speech provider may process audio externally.
- **Expo Go** uses [expo-audio](../mobile/src/hooks/useSpeech.native.ts). The user can review the transcript or enable automatic sending. The app records up to 25 seconds of M4A audio. The meter indicates sound level. Words appear after transcription. The phone sends `audio/mp4` to `POST /api/transcribe` with a 2 MB server limit.
- **On the Mac** the transcription endpoint converts the recording with `afconvert` to mono 16 kHz PCM, checks for speech and runs Whisper. It returns text and cleans up temporary files. It accepts one transcription at a time. A second simultaneous recording can receive HTTP 429.
- **Typing** skips audio processing. All three input paths converge on the same chat endpoint.

### API contract

[The Express router](../backend/routes/chatRoutes.js) accepts a nonempty question of at most 500 characters. Both clients send `POST /api/chat`. The first request can be as small as

```json
{"question":"Which kids still need to settle their school bills in 10F?"}
```

A follow-up can send the previous resolved query. This is a simplified example of the context the UI supplies.

```json
{
  "question": "And what about 9S instead?",
  "previous": "list students with pending dues in class 10F"
}
```

The optional `roster` object carries the source question, page number and detail flag for pagination. A new chat starts without this context. Web and mobile each keep their own threads in memory. Reloading can clear them. UI parity does not provide cross-device account synchronization.

### How the server chooses an answer

1. [Chat service](../backend/services/chatService.js) trims the question. [Correction](../backend/services/correction.js) uses school vocabulary, word distance and common speech patterns. For example, “high, deals” near “students” can become “high dues”.
2. [Question parsing](../backend/services/recordQuery.js) extracts class, month, admission ID, receipt, status, financial cues, ranking, subject and possible name. It also detects policy questions and roster navigation.
3. [Intent selection](../backend/services/intent.js) keeps recognized direct lookups fast. For conversational wording, it asks Qwen for a structured operation. The prompt includes examples, the corrected question and optional previous request. Those texts can contain names and IDs. Database result rows stay out of the Qwen prompt.
4. The server checks the action, name, class and other parameters. It compiles a supported request into a standard phrase the records service understands. Qwen cannot submit arbitrary SQL through this path. A rejected plan can prompt clarification. If inference fails or times out, the server tries the original parser. `Local AI` identifies model-assisted interpretation and `Model offline` indicates fallback.
5. [Records service](../backend/services/records.js) runs parameterized lookups and application logic. It selects one record per admission number, filters the candidates, computes values, sorts ties and formats the result. It can present multiple students with the same name for selection. A close name can trigger a confirmation prompt. Vector similarity does not establish identity.
6. [Streaming](../backend/routes/streamReply.js) sends progress and the answer to the [shared client reader](../mobile/shared/streamAnswer.js). The UI adds the conversation turn and shows source labels, clickable IDs and relevant controls.

### What the model actually returns

A possible plan for the first question is

```json
{"action":"unpaid","followUp":false,"student":"","details":false,"limit":0}
```

The parser extracts `10F` from the question. The compiled query is `list students with pending dues in class 10F`. The model's job ends there. The database and records code determine who owes money. The interface can display “Understood as” so you can catch a wrong interpretation.

The model supports a defined set of operations including paid and unpaid lists, rankings, outstanding totals, collections, rosters, headcounts, attendance, marks, teachers, student profiles, fee histories, scholarships and an overview. It can also request clarification. Changing a fee, editing attendance or sending a reminder is outside this read-only workflow.

## 5. Follow the numbers by hand

### Example A — finding unpaid students in 10F

1. Start with the 50 profiles in 10F. A positive balance qualifies as unpaid, including partial payments.
2. For each profile the stored balance represents the sum of monthly fees minus payments. A month filter recalculates from that month's ledger.
3. Sixteen students have balances above zero. For **all 50** the billed amount is PKR 1,470,000 and collections are PKR 1,374,375. The difference is **PKR 95,625**. An unpaid-only report sums billed and collected amounts for the selected debtors, so those subtotals differ while the outstanding amount is the same.
4. “And what about 9S instead?” reuses the unpaid operation and changes the class. It returns **20 unpaid students**. The question “How many students are in 9S?” asks a different thing and returns **48 active students**.

### Example B — why Yasmin owes PKR 7,500

Yasmin Rashid, AZ04801, belongs to 10A. The generated ledger has these entries.

| Period | Billed PKR | Paid PKR | Remaining PKR |
| --- | ---: | ---: | ---: |
| July through October | 20,000 | 20,000 | 0 |
| November | 5,000 | 2,500 | 2,500 |
| December | 5,000 | 0 | 5,000 |
| Total | 30,000 | 22,500 | 7,500 |

“Top 3 maximum dues students and their full details” sorts positive balances from largest to smallest and breaks ties by admission number. It expands the chosen profiles. Three displayed records do not imply that only three students share the maximum.

The entire demo cohort has PKR 92,038,200 billed and PKR 85,521,272 collected. That leaves **PKR 6,516,928** outstanding across 1,868 profiles. The other 3,332 have zero balance. Counts for finance can include inactive profiles unless a status is specified. Use “active” when you mean currently enrolled students.

### Example C — searching the handbook

“How many library books can I borrow?” triggers [handbook retrieval](../backend/services/handbook.js). MiniLM embeds the question. PostgreSQL compares it against the eight embedded AZ handbook documents using cosine similarity. The service returns the highest-scoring passage and its title if the similarity is at least 0.36. Otherwise it reports that it could not verify the answer. The demo policy allows two books for 14 days. The score measures text similarity, not the probability that an answer is correct.

## 6. What RAG means here

Retrieval-augmented generation means retrieving relevant source material and giving it to a language model to compose an answer. This repository contains two workflows.

| Decision | Demo database `school_demo` | Other database, usually `school_rag` |
| --- | --- | --- |
| Entry command | `npm run demo` | `npm run dev` with regular environment |
| Interpretation | Rules plus local Qwen for conversational requests | [Retrieval logic](../backend/services/ragService.js) |
| Source selection | Structured student data or filtered handbook vectors | Targeted SQL, then vector similarity or keyword fallback |
| Answer | Records code formats facts or returns a handbook passage | [Groq](../backend/services/groqClient.js) can generate from retrieved context, with fallback to records |
| Data boundary | Qwen runs locally. Browser dictation is separate | The external model may receive the question and selected records |

The database name in the process environment determines the branch. Changing the database can therefore change inference behavior. The non-demo path normally retrieves up to 20 candidates, with different limits for specific searches. It may trim long lists before generation. Use verified database aggregation for complete totals.

## 7. How replies arrive on screen

The client requests `application/x-ndjson`. Each line is a separate JSON event on one HTTP response. There is no WebSocket requirement.

| Event | Purpose |
| --- | --- |
| `status` | Show current work such as interpreting the question or checking the ledger |
| `correction` | Display the resolved wording |
| `row` | Append a completed report line |
| `delta` | Append a piece of generated text in the Groq path |
| `done` | Attach sources, context, engine and optional final replacement |
| `error` | Mark an interrupted response so it can be retried |

The demo calculates a report before emitting rows. A total appears when its calculation finishes. Clients that do not request streaming get one JSON response. Stop aborts the HTTP request. It may not cancel an already-running SQL query.

[Web state](../frontend/src/useConversations.js) and [mobile state](../mobile/src/hooks/useChat.ts) track pending requests per thread. Retrying replaces the last turn. Many roster and fee lists use 20 rows per page. Rankings support a requested limit up to 50. Other summaries can have shorter previews. Always read the heading to distinguish a page from a full total.

## 8. Test and debug one layer at a time

From the project root, try these read-only calls against the demo.

```bash
curl -s http://localhost:5000/health
curl -s http://localhost:5000/api/overview
curl -s http://127.0.0.1:11434/api/tags
curl -N http://localhost:5000/api/chat \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/x-ndjson' \
  -d '{"question":"What is the headcount of pupils in 9S?"}'
```

To verify the data independently in the demo container, open psql with `docker exec -it school_rag_postgres psql -U postgres -d school_demo`. Run these read-only queries.

```sql
SELECT count(*) AS documents, count(embedding) AS embedded
FROM school_documents;

SELECT count(*) AS unpaid_students,
       sum((metadata->>'balance')::int) AS outstanding_pkr
FROM school_documents
WHERE metadata->>'dataset' = 'az26'
  AND metadata->>'class' = '10F'
  AND (metadata->>'balance')::int > 0;
```

Expect 5,211 documents with 5,211 embeddings in the checked setup and 16 students owing PKR 95,625 in 10F. These queries check the stored values independently of Qwen.

| Symptom | First place to look |
| --- | --- |
| Spoken words are wrong before sending | [Web dictation](../frontend/src/dictation.js) or [native recorder](../mobile/src/hooks/useSpeech.native.ts) and Whisper |
| Transcript is correct, interpretation is wrong | [Correction](../backend/services/correction.js), [intent validation](../backend/services/intent.js) and [query parser](../backend/services/recordQuery.js) |
| Correct intent, incorrect count | Check active versus all, month, class and [records filters](../backend/services/records.js) |
| Class counts work but handbook fails | Check missing vectors, policy metadata and MiniLM |
| Web works but phone cannot connect | Check Wi-Fi, Metro port 8082, API port 5000 and mobile URL override |
| Browser gives one complete reply | Verify the Accept header and proxy. Restart Metro after proxy changes on mobile |
| Model offline | Check Ollama tags, then run `npm run model:up` |
| Missing data after cloning | Generated files and credentials are excluded from Git. Follow [setup](RUN.md) |

### Regression checks

- `npm run demo:test` checks known questions, payment filters, roster continuity and streamed versus regular answers with local inference disabled.
- `npm run test:intent` tests validation and fallback without a live model.
- `npm run demo:test:model` exercises real local Qwen with the fictional database.
- `npm run test:stream` tests stream decoding and interruption.
- `npm run demo:test:web` builds the web client and uses Chrome to test interaction.
- `npm run test:voice` tests synthesized audio through the Mac transcription endpoint.
- `npm --prefix mobile run check` and `npm --prefix mobile test` check TypeScript and the mobile web build with simulated speech. Verify the physical mic separately.

## 9. Before using real school records

The current build is a demonstration with synthetic records. The API has no login or role checks. CORS controls browser behavior and cannot provide record-level authorization. Do not expose this setup publicly or load private student information into an unrestricted instance.

For a real rollout, establish authentication, school and role restrictions, encrypted connections, audit trails, backup and retention rules, and explicit decisions about speech and external model providers. Integrate the real student and ledger source with verified IDs, reversals, date ranges and reconciliation. The JSON importer expects a documents array. Excel needs a conversion and validation step. The demo logic relies on AZ-specific fields, a six-month ledger and a 100-day attendance model. A different data source needs matching business rules and tests.

**A useful debugging habit** is to compare four things in sequence. Check the transcript, then the interpreted question, then the database rows, then the displayed result. This tells you which layer to fix before changing the model.

