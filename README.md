# School Records Assistant

With the populated local demo database running, run `npm run model:up` for local language understanding, then `npm run demo` and in a second terminal `cd mobile && npx expo start --go --clear --port 8082`. See the guide for initial setup.

[Architecture and workflow](model_docs/ARCHITECTURE.md) · [Run the web app, backend and mobile client](model_docs/RUN.md) · [How retrieval works](model_docs/HOW_IT_WORKS.md) · [Fictional sample records](model_docs/demo.json)

The app uses PostgreSQL with pgvector, local MiniLM embeddings, Groq chat, Express, React and Expo. Run `npm run db:status` to inspect the configured database. The importer accepts JSON. The original school records and credentials are excluded from Git.
