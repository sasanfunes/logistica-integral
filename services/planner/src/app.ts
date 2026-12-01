import * as Sentry from '@sentry/node';
import { apiError } from '@li/shared';
import { Hono } from 'hono';
import type { Logger } from 'pino';

export interface AppDeps {
  logger: Pick<Logger, 'error'>;
  version: string;
}

/**
 * HTTP surface of the planning service. H0 exposes only /health; POST /plan and
 * POST /replan (SPEC §6.9) arrive in H5 behind service-to-service authentication.
 */
export function createApp({ logger, version }: AppDeps): Hono {
  const app = new Hono();

  app.get('/health', (c) => c.json({ status: 'ok', service: 'planner', version }));

  app.notFound((c) => c.json(apiError('not_found', 'Recurso no encontrado.'), 404));

  app.onError((err, c) => {
    Sentry.captureException(err);
    logger.error({ err }, 'unhandled error');
    return c.json(apiError('internal_error', 'Error interno del servicio de planeación.'), 500);
  });

  return app;
}
