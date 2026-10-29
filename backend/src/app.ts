import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import { env } from './config/env';
import apiRouter, { createApiRouter } from './routes';
import { V1RouterDependencies } from './routes/v1';
import healthRoute from './routes/health.route';
import { errorMiddleware } from './shared/middleware/error.middleware';
import { requestIdMiddleware } from './shared/middleware/request-id.middleware';

export function createApp(deps?: V1RouterDependencies): Application {
  const app: Application = express();

  // Security and middleware
  app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(requestIdMiddleware);

  // Health check endpoints (available at both /health and /api/health for Step 1 compatibility)
  app.use('/', healthRoute);
  app.use('/api', deps ? createApiRouter(deps) : apiRouter);

  // 404 handler matching Document 03 §8.2 format while preserving Step 1 compatibility
  app.use((req: Request, res: Response) => {
    res.status(404).json({
      error: 'Endpoint not found',
      code: 'NOT_FOUND',
      message: `Endpoint '${req.method} ${req.path}' not found.`,
      requestId: req.id || 'req_unknown',
    });
  });

  // Centralized error handler
  app.use(errorMiddleware);

  return app;
}

const app: Application = createApp();
export default app;
