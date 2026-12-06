import dotenv from 'dotenv';

dotenv.config();

const isVercel = Boolean(process.env.VERCEL);
const nodeEnv = process.env.NODE_ENV || (isVercel ? 'production' : 'development');
const isProduction = nodeEnv === 'production' || isVercel;

const env = {
  port: Number(process.env.PORT) || 5000,
  clientOrigin: String(process.env.CLIENT_ORIGIN || 'http://localhost:5173').trim(),
  nodeEnv,
  isVercel,
  isProduction,
  ollamaUrl: String(process.env.OLLAMA_URL || 'http://127.0.0.1:11434').trim(),
  ollamaModel: String(process.env.OLLAMA_MODEL || 'llama3.2').trim(),
};

export default env;
