import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import env from './config/env.js';
import { connectDatabase } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import customerRoutes from './routes/customerRoutes.js';
import vehicleRoutes from './routes/vehicleRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import stockRoutes from './routes/stockRoutes.js';
import billRoutes from './routes/billRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';

export function createApp() {
  const app = express();

  app.use(helmet());

  const allowedOrigins = env.clientOrigin
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (process.env.VERCEL_URL) {
    allowedOrigins.push(`https://${process.env.VERCEL_URL}`);
  }
  if (process.env.VERCEL_BRANCH_URL) {
    allowedOrigins.push(`https://${process.env.VERCEL_BRANCH_URL}`);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    allowedOrigins.push(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }

  app.use((req, res, next) => {
    const requestOrigin = req.headers.origin;
    const hostHeader = req.headers.host;
    const isSameHostOrigin =
      Boolean(requestOrigin && hostHeader) &&
      (requestOrigin === `https://${hostHeader}` || requestOrigin === `http://${hostHeader}`);

    return cors({
      origin(origin, callback) {
        if (!origin || !env.isProduction || isSameHostOrigin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: false,
    })(req, res, next);
  });

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (req, res) => {
    res.json({ success: true, status: 'ok', service: 'sk-electrical-api' });
  });

  // Ensure MongoDB is connected in serverless environments before handling API routes.
  app.use('/api', async (req, res, next) => {
    await connectDatabase();
    return next();
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/customers', customerRoutes);
  app.use('/api/vehicles', vehicleRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/stock', stockRoutes);
  app.use('/api/bills', billRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/assistant', aiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
