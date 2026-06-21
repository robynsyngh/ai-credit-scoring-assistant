import { createApp } from './app';
import { env } from './config/env';
import { assertDatabaseConnection, closePool } from './config/database';
import { logger } from './utils/logger';

async function bootstrap(): Promise<void> {
  await assertDatabaseConnection();

  const app = createApp();
  const server = app.listen(env.port, () => {
    logger.info(`Backend listening on http://localhost:${env.port}`);
  });

  const shutdown = async (signal: string): Promise<void> => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
    // Force-exit if graceful shutdown stalls.
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  logger.error('Failed to start backend', {
    message: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
