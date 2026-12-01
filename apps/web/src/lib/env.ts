import { z } from '@li/shared';

/**
 * Public (browser-visible) environment. Only NEXT_PUBLIC_* values may appear here and
 * NEVER a privileged key (scripts/check-client-secrets.mjs enforces it in CI).
 * Each variable is referenced explicitly so Next.js can inline it at build time.
 */
export const clientEnvSchema = z.object({
  NEXT_PUBLIC_APP_ENV: z.enum(['local', 'preview', 'production']).default('local'),
  NEXT_PUBLIC_SENTRY_DSN: z.url().optional(),
});

export type ClientEnv = z.infer<typeof clientEnvSchema>;

export function parseClientEnv(raw: Record<string, string | undefined>): ClientEnv {
  return clientEnvSchema.parse({
    NEXT_PUBLIC_APP_ENV: raw.NEXT_PUBLIC_APP_ENV || undefined,
    NEXT_PUBLIC_SENTRY_DSN: raw.NEXT_PUBLIC_SENTRY_DSN || undefined,
  });
}

export const clientEnv = parseClientEnv({
  NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV,
  NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
});
