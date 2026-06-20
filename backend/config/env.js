import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 4000),
  databaseUrl: process.env.DATABASE_URL,
  xaiApiKey: process.env.XAI_API_KEY || process.env.GROQ_API_KEY,
  xaiChatModel: process.env.XAI_CHAT_MODEL || 'grok-4.3',
  xaiEmbeddingModel: process.env.XAI_EMBEDDING_MODEL || 'grok-embedding-small',
  embeddingDimensions: Number(process.env.EMBEDDING_DIMENSIONS || 1024),
  aiProvider: process.env.AI_PROVIDER || 'xai',
  ollamaModel: process.env.OLLAMA_MODEL || 'llama3',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173'
};

export function requireEnv(name, value) {
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
}
