import env from './config/env.js';
import { connectDatabase } from './config/db.js';
import { createApp } from './app.js';

const app = createApp();

async function startServer() {
  try {
    await connectDatabase();
    console.log('Connected to MongoDB');

    app.listen(env.port, () => {
      console.log(`My Electrical API running on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

// Vercel runs the exported Express app via serverless functions; only listen locally.
if (!env.isVercel) {
  startServer();
}

export default app;
