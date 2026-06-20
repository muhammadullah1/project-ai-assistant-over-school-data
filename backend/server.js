import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { chatRoutes } from './routes/chatRoutes.js';

const app = express();

app.use(
  cors({
    origin: env.clientOrigin
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.use('/api', chatRoutes);

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({
    error: error.message || 'Unexpected server error'
  });
});

app.listen(env.port, () => {
  console.log(`School RAG API listening on http://localhost:${env.port}`);
});
