# Run the School Records Assistant

Start in the repository root. On this Mac the folder is

```bash
cd ~/Documents/extra_code/examples_dir/project-ai-assistant-over-school-data
npm run db:status
```

The status command reads the root `.env` and prints the host, port, database, extension status and document counts. It never prints the password. If packages are missing, run `npm ci` from the root and `npm --prefix mobile ci` once.

## Which database am I using?

The app uses one PostgreSQL database. Each row holds text, metadata, a keyword search field and a 384-number embedding. The pgvector extension allows similarity search on that last column. You do not need a separate vector database.

| Connection verified on this Mac | What was there before setup |
| --- | --- |
| localhost port 5433, school_rag | Root .env target. Docker PostgreSQL 16. pgvector available, not enabled. No user tables. |
| localhost port 5432, school_rag | Homebrew PostgreSQL 14. No user tables. This installation lacks pgvector. |

If you want local Homebrew PostgreSQL, install pgvector for that specific PostgreSQL server first, update DATABASE_URL in the root .env and verify the target with npm run db:status. Switching ports alone will fail. The steps below use your configured port 5433. If the container is stopped, open Docker Desktop and run `docker compose -p school_rag up -d --wait postgres`. Do not remove volumes to troubleshoot missing data.

## Classroom AI demo

The populated database on this Mac is **school_demo** on Docker port 5433. It is separate from the regular school_rag database configured in .env. Use Node 24 LTS.

### Each session

Start Docker Desktop first. From the repository root in terminal 1, run

```bash
docker compose -p school_rag up -d --wait postgres
npm run model:up
npm run demo
```

Open [the web assistant](http://localhost:5174). The header should show 5,200 students. The [overview](http://localhost:5000/api/overview) should report demo true. The demo launcher selects school_demo and disables Groq in its child process without editing .env. Stop any older instance on port 5000 before launching a second one.

### Local language model

The model command launches only Ollama on 127.0.0.1 port 11434 and downloads Qwen 2.5 3B to a Docker volume. It leaves the existing database alone. Run `npm run model:stop` to stop inference. The web and Expo clients both use the backend. They need no Ollama URL or API key.

Use `npm run demo:test:model` for live inference on fictional questions. Use `npm run test:intent` for offline validation. The standard regression suite runs with inference disabled so it can also verify the fallback. Set `SCHOOL_AI=off npm run demo` to deliberately use only direct lookups.

### First installation on a fresh machine only

Use the URL for your local PostgreSQL server in the root .env. For the supplied development container use DATABASE_URL=postgres://postgres:postgres@localhost:5433/school_rag. Start the database as above. Create school_demo once if it does not exist.

```bash
npm ci
npm --prefix mobile ci
docker exec school_rag_postgres createdb -U postgres school_demo
npm run demo:setup
npm run demo:test
npm run test:stream
# Optional browser checks require Chrome and mobile dependencies
npm run demo:test:web
```

Setup generates data/az26.json from the fictional name pools and fee ladder adapted from the provided CLS example, migrates the demo schema, imports documents, embeds pending rows and prints counts. It requires access to the MiniLM model on first use. It preserves unrelated rows. The 5,200 students, 104 sections, six monthly ledger entries per student, marks, attendance and eight handbook entries are synthetic. They are not recovered school records. On the existing Mac there are also three older example rows, excluded from new cohort totals. The three rows in model_docs/demo.json remain available for testing duplicate names and IDs.

### Demo walkthrough

| Ask | Expected result |
| --- | --- |
| School overview | 5,200 students, 4,992 active |
| Ahmad | Two distinct matches. Click an admission ID. |
| Show fee history of Mahnoor | Six months, PKR 2,250 due |
| Receipt RC0000307 | Mahnoor, July, PKR 1,500 paid |
| How many students are in class 9S? | 48 active |
| Who are the fee defaulters in class 10F? | 16 students, PKR 95,625 due |
| Attendance below 75% in class 10F | 13 students |
| Who teaches class 9S? | Saima Bibi, room 196 |
| How many library books can I borrow? | Two books for 14 days, from the fictional handbook |

Use explicit names, class codes or admission IDs. Chat history is in memory. Follow-ups can reuse the preceding request and roster page. Totals use the matching set. Many rosters and fee lists use 20 students per page. Ranking and summary previews have separate limits. See [the architecture guide](ARCHITECTURE.md). Ledger dates cover July–December 2026.

## Mobile on your phone

In terminal 2 on the same trusted private Wi-Fi, from the repository root, run

```bash
cd mobile
npx expo start --go --clear --port 8082
```

Scan with an Expo Go version compatible with SDK 58. The app forwards questions through Metro to port 5000 on your Mac. Keep EXPO_PUBLIC_API_URL empty for this setup. Tap the microphone, grant access, speak and tap stop within 25 seconds. English audio is sent over the local network to the Mac for transcription. Review the editable question before sending. Browser voice input still uses the browser's speech service.

The native client needs a macOS backend with /usr/bin/afconvert. Run `npm run test:voice` at the root to cache Whisper Base English and transcribe a synthetic recording without using the microphone. Use a trusted network because the development server uses HTTP. No emulator is required.

The API has no login. Other devices on the network may be able to query it. Use fictional data for this setup. Outside demo mode the regular backend sends questions and retrieved records to Groq for generated answers. Only use real records with authorization and appropriate access controls. Keep GROQ_API_KEY in the root .env, never in mobile.

## When you recover the original JSON

The earlier project referenced `data/Workbook1.xlsx` and `data/school_data.json`. Git ignores the data directory. The old guide mentioned 2,347 documents, which is a historical figure. Cloning does not restore them. Look for the original files in backups of the old Documents/Codex/2026-06-20/project-ai-assistant-over-school-data/data folder.

Only JSON is supported. See [demo.json](demo.json) for the required documents array. Every item needs a stable unique id and text. Metadata such as doc_type, class, name and adm_num drives school-specific filters. A workbook must be converted to this format first. Renaming Excel to JSON will not work.

Stop the demo with Ctrl+C. In terminal 1 return to the regular database and check the target before importing.

```bash
unset DATABASE_URL
npm run db:status
mkdir -p data
```

Put the recovered file at `data/school_data.json` in the repository root. When ready, use

```bash
test -s data/school_data.json &&
npm run db:migrate &&
npm run import &&
npm run embeddings &&
npm run db:status
```

Re-importing updates matching IDs and clears vectors only for changed text. It does not delete rows absent from the new file. Do not mix demo and real records. If an existing database already has documents, back it up before replacing data.

## Daily use and shutdown

For normal use, start the configured database if needed and run `npm run dev` at the root. This starts both Express and Vite. If you prefer separate terminals, use `npm run server:dev` and `npm run client:dev` instead. Launch mobile as above.

Stop each terminal with Ctrl+C. To stop just this Docker database without deleting records, use `docker compose -p school_rag stop postgres`. Close the demo shell or run `unset DATABASE_URL` before working on the normal database.
