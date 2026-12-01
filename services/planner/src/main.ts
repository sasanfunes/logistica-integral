import { serve } from '@hono/node-server';
import * as Sentry from '@sentry/node';
import { SENTRY_DATA_COLLECTION } from '@li/shared';
import { createApp } from './app';
import { parseEnv } from './env';
import { createLogger } from './logger';

const env = parseEnv(process.env);
const logger = createLogger(env);

Sentry.init({
  dsn: env.SENTRY_DSN,
  enabled: Boolean(env.SENTRY_DSN),
  environment: env.APP_ENV,
  dataCollection: SENTRY_DATA_COLLECTION,
});

const version = process.env.K_REVISION ?? 'dev'; // Cloud Run revision name
const app = createApp({ logger, version });

const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  logger.info({ port: info.port, version }, 'planner listening');
});

// Cloud Run sends SIGTERM before stopping an instance.
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down');
  server.close(() => {
    void Sentry.close(2000).finally(() => process.exit(0));
  });
});
