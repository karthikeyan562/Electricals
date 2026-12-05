import dotenv from 'dotenv';

dotenv.config();

const isVercel = Boolean(process.env.VERCEL);
const nodeEnv = process.env.NODE_ENV || (isVercel ? 'production' : 'development');
const isProduction = nodeEnv === 'production' || isVercel;

const env = {
  port: Number(process.env.PORT) || 5000,
  mongodbUri: process.env.MONGODB_URI || (isProduction ? '' : 'mongodb://127.0.0.1:27017/sk_electrical_stock'),
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  nodeEnv,
  isVercel,
  isProduction,
  ollamaUrl: process.env.OLLAMA_URL || 'http://127.0.0.1:11434',
  ollamaModel: process.env.OLLAMA_MODEL || 'llama3.2',
};

if (!env.jwtSecret) {
  if (env.isProduction) {
    throw new Error('JWT_SECRET environment variable must be set in production.');
  }
  // Development-only fallback so local setup works immediately after copying .env.example
  env.jwtSecret = 'dev_only_sk_electrical_secret_replace_me';
}

export default env;
