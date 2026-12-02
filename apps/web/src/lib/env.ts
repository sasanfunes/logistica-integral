import { z } from '@li/shared';

/**
 * Public (browser-visible) environment. Only NEXT_PUBLIC_* values may appear here and
 * NEVER a privileged key (scripts/check-client-secrets.mjs enforces it in CI).
 * Each variable is referenced explicitly so Next.js can inline it at build time.
 *
 * Supabase values are optional so a build without them still succeeds; without them every
 * protected page redirects to the sign-in page, which explains the missing configuration
 * (fail closed).
 */
export const clientEnvSchema = z.object({
  NEXT_PUBLIC_APP_ENV: z.enum(['local', 'preview', 'production']).default('local'),
  NEXT_PUBLIC_SENTRY_DSN: z.url().optional(),
  NEXT_PUBLIC_SUPABASE_URL: z.url().optional(),
  // Only the publishable key is allowed in the browser.
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .startsWith('sb_publishable_', 'Usa la llave publicable de Supabase (sb_publishable_…).')
    .optional(),
});

export type ClientEnv = z.infer<typeof clientEnvSchema>;

export function parseClientEnv(raw: Record<string, string | undefined>): ClientEnv {
  return clientEnvSchema.parse({
    NEXT_PUBLIC_APP_ENV: raw.NEXT_PUBLIC_APP_ENV || undefined,
    NEXT_PUBLIC_SENTRY_DSN: raw.NEXT_PUBLIC_SENTRY_DSN || undefined,
    NEXT_PUBLIC_SUPABASE_URL: raw.NEXT_PUBLIC_SUPABASE_URL || undefined,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: raw.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || undefined,
  });
}

export const clientEnv = parseClientEnv({
  NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV,
  NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
});

export interface SupabaseConfig {
  url: string;
  publishableKey: string;
}

/** Supabase connection values, or null when the deployment is not configured yet. */
export function supabaseConfig(env: ClientEnv = clientEnv): SupabaseConfig | null {
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) return null;
  return {
    url: env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
}
