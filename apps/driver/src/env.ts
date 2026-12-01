import { z } from '@li/shared';

/**
 * Public app config. Only EXPO_PUBLIC_* values (bundled into the APK) and NEVER a
 * privileged key: scripts/check-client-secrets.mjs enforces it in CI.
 */
export const appEnvSchema = z.object({
  EXPO_PUBLIC_APP_ENV: z.enum(['local', 'preview', 'production']).default('local'),
  EXPO_PUBLIC_SENTRY_DSN: z.url().optional(),
});

export type AppEnv = z.infer<typeof appEnvSchema>;

export function parseAppEnv(raw: Record<string, string | undefined>): AppEnv {
  return appEnvSchema.parse({
    EXPO_PUBLIC_APP_ENV: raw.EXPO_PUBLIC_APP_ENV || undefined,
    EXPO_PUBLIC_SENTRY_DSN: raw.EXPO_PUBLIC_SENTRY_DSN || undefined,
  });
}

export const appEnv = parseAppEnv({
  EXPO_PUBLIC_APP_ENV: process.env.EXPO_PUBLIC_APP_ENV,
  EXPO_PUBLIC_SENTRY_DSN: process.env.EXPO_PUBLIC_SENTRY_DSN,
});
