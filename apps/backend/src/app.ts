import cors from 'cors';
import express, { type Application } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env, isProduction } from './config/env';
import {
  errorHandler,
  notFoundHandler,
} from './middleware/error.middleware';
import { apiRouter } from './routes';

/** Build and configure the Express application (no listening side effects). */
export function createApp(): Application {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin:
        env.corsOrigin === '*'
          ? true
          : env.corsOrigin.split(',').map((o) => o.trim()),
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(
    morgan(isProduction ? 'combined' : 'dev', {
      // Docker healthchecks poll this endpoint; skip to avoid log noise.
      skip: (req) => req.path === '/api/health',
    }),
  );

  app.use('/api', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
