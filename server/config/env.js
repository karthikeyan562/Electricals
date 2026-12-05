import dotenv from 'dotenv';

dotenv.config();

const isVercel = Boolean(process.env.VERCEL);
const nodeEnv = process.env.NODE_ENV || (isVercel ? 'production' : 'development');
const isProduction = nodeEnv === 'production' || isVercel;

const rawJwtSecret = String(process.env.JWT_SECRET || '').trim();
const rawMongoUri = String(process.env.MONGODB_URI || '').trim();
const rawJwtExpires = String(process.env.JWT_EXPIRES_IN || '').trim();

const env = {
  port: Number(process.env.PORT) || 5000,
  mongodbUri: rawMongoUri || (isProduction ? '' : 'mongodb://127.0.0.1:27017/sk_electrical_stock'),
  // Keep a dev-only fallback locally; in production leave empty so endpoints return clear diagnostics instead of crashing on import.
  jwtSecret: rawJwtSecret || (isProduction ? '' : 'dev_only_sk_electrical_secret_replace_me'),
  jwtExpiresIn: rawJwtExpires || '7d',
  clientOrigin: String(process.env.CLIENT_ORIGIN || 'http://localhost:5173').trim(),
  nodeEnv,
  isVercel,
  isProduction,
  ollamaUrl: String(process.env.OLLAMA_URL || 'http://127.0.0.1:11434').trim(),
  ollamaModel: String(process.env.OLLAMA_MODEL || 'llama3.2').trim(),
};

if (!env.jwtSecret && env.isProduction) {
  console.error('WARNING: JWT_SECRET environment variable is not set in production.');
}
if (!env.mongodbUri && env.isProduction) {
  console.error('WARNING: MONGODB_URI environment variable is not set in production.');
}

export default env;
