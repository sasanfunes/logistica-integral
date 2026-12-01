import { SENTRY_DATA_COLLECTION } from '@li/shared';
import type * as Sentry from '@sentry/nextjs';
import { clientEnv } from './env';

/** Shared Sentry options. Without a DSN Sentry is disabled (no account yet). */
export const sentryOptions: Sentry.BrowserOptions & Sentry.NodeOptions = {
  dsn: clientEnv.NEXT_PUBLIC_SENTRY_DSN,
  enabled: Boolean(clientEnv.NEXT_PUBLIC_SENTRY_DSN),
  environment: clientEnv.NEXT_PUBLIC_APP_ENV,
  tracesSampleRate: clientEnv.NEXT_PUBLIC_APP_ENV === 'production' ? 0.1 : 1.0,
  dataCollection: SENTRY_DATA_COLLECTION,
};
