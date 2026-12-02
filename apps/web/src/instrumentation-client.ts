// Browser side: Sentry is downloaded only when a DSN is configured (see instrumentation.ts).
if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
  void Promise.all([import('@sentry/nextjs'), import('./lib/sentry-options')]).then(
    ([Sentry, { sentryOptions }]) => Sentry.init(sentryOptions),
  );
}

export {};
