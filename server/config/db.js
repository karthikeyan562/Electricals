import mongoose from 'mongoose';
import env from './env.js';

const globalCache = globalThis.__skMongooseCache || { conn: null, promise: null };
globalThis.__skMongooseCache = globalCache;

export async function connectDatabase() {
  if (globalCache.conn && mongoose.connection.readyState === 1) {
    return globalCache.conn;
  }

  if (!env.mongodbUri) {
    const err = new Error('MONGODB_URI environment variable is not configured.');
    err.name = 'MongooseMissingUriError';
    throw err;
  }

  if (!globalCache.promise) {
    mongoose.set('strictQuery', true);
    globalCache.promise = mongoose
      .connect(env.mongodbUri, {
        bufferCommands: false,
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 5000,
      })
      .then((m) => m.connection)
      .catch((err) => {
        globalCache.promise = null;
        globalCache.conn = null;
        throw err;
      });
  }

  globalCache.conn = await globalCache.promise;
  return globalCache.conn;
}
