import * as Sentry from '@sentry/react-native';
import type * as React from 'react';
import { appEnv } from './env';

/** Sentry stays disabled without a DSN (no account yet). No PII is ever sent. */
export function initSentry(): void {
  Sentry.init({
    dsn: appEnv.EXPO_PUBLIC_SENTRY_DSN,
    enabled: Boolean(appEnv.EXPO_PUBLIC_SENTRY_DSN),
    environment: appEnv.EXPO_PUBLIC_APP_ENV,
    sendDefaultPii: false,
  });
}

export function wrapWithSentry<P extends Record<string, unknown>>(
  component: React.ComponentType<P>,
): React.ComponentType<P> {
  return Sentry.wrap(component);
}
