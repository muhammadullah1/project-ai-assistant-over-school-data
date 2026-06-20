import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 4000),
  databaseUrl: process.env.DATABASE_URL,
  groqApiKey: process.env.GROQ_API_KEY,
  groqChatModel: process.env.GROQ_CHAT_MODEL || 'llama-3.3-70b-versatile',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173'
};

export function requireEnv(name, value) {
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
}
