import type { Instrumentation } from 'next';

// Sentry loads only when a DSN is configured at build time (D-003: no account yet). Without
// it, NEXT_PUBLIC_SENTRY_DSN is inlined as undefined, the import is dropped and the server
// starts without the SDK (it was most of each function's cold-start files).
export async function register(): Promise<void> {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
  const [Sentry, { sentryOptions }] = await Promise.all([
    import('@sentry/nextjs'),
    import('./lib/sentry-options'),
  ]);
  Sentry.init(sentryOptions);
}

export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
  const Sentry = await import('@sentry/nextjs');
  Sentry.captureRequestError(...args);
};
