import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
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
import { AppError, errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(helmet());

  const allowedOrigins = env.clientOrigin
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const host of [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]) {
    if (host) {
      allowedOrigins.push(`https://${host.trim()}`);
    }
  }

  app.use((req, res, next) => {
    const requestOrigin = req.headers.origin;
    const forwardedHost = String(req.headers['x-forwarded-host'] || '')
      .split(',')[0]
      .trim();
    const hostHeader = String(req.headers.host || '').trim();
    const candidateHosts = [forwardedHost, hostHeader].filter(Boolean);

    const isSameHostOrigin =
      Boolean(requestOrigin) &&
      candidateHosts.some(
        (h) => requestOrigin === `https://${h}` || requestOrigin === `http://${h}`
      );

    // On Vercel Multi-Service deployments, internal routing can rewrite Host headers; allow deployment origins.
    const isVercelSameDeployment =
      env.isVercel &&
      Boolean(requestOrigin) &&
      /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(requestOrigin);

    return cors({
      origin(origin, callback) {
        if (
          !origin ||
          !env.isProduction ||
          isSameHostOrigin ||
          isVercelSameDeployment ||
          allowedOrigins.includes(origin)
        ) {
          return callback(null, true);
        }
        return callback(new AppError('Cross-origin request blocked by CORS.', 403));
      },
      credentials: false,
    })(req, res, next);
  });

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', async (req, res) => {
    let dbError = null;
    if (req.query.checkDb === 'true') {
      try {
        await connectDatabase();
      } catch (err) {
        dbError = err?.name || 'DatabaseError';
      }
    }

    res.json({
      success: true,
      status: 'ok',
      service: 'my-electrical-api',
      diagnostics: {
        mongodbUriConfigured: Boolean(env.mongodbUri),
        jwtSecretConfigured: Boolean(env.jwtSecret),
        databaseReadyState: mongoose.connection.readyState,
        ...(dbError ? { dbError } : {}),
      },
    });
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
