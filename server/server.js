import env from './config/env.js';
import { createApp } from './app.js';

const app = createApp();

if (!env.isVercel) {
  app.listen(env.port, () => {
    console.log(`My Electrical API running on http://localhost:${env.port} (LocalStorage mode, no database required)`);
  });
}

export default app;
