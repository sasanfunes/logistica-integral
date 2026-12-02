import { describe, expect, it } from 'vitest';
import { parseClientEnv, supabaseConfig } from './env';

describe('client env', () => {
  it('defaults to local without Sentry', () => {
    expect(parseClientEnv({})).toEqual({ NEXT_PUBLIC_APP_ENV: 'local' });
  });

  it('rejects an invalid Sentry DSN', () => {
    expect(() => parseClientEnv({ NEXT_PUBLIC_SENTRY_DSN: 'no-es-una-url' })).toThrow();
  });

  it('rejects unknown environments', () => {
    expect(() => parseClientEnv({ NEXT_PUBLIC_APP_ENV: 'staging-x' })).toThrow();
  });

  it('accepts only the publishable Supabase key', () => {
    expect(() =>
      parseClientEnv({ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'eyJhbGciOiJIUzI1NiJ9.legacy' }),
    ).toThrow(/llave publicable/);
    const env = parseClientEnv({
      NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abc',
    });
    expect(supabaseConfig(env)).toEqual({
      url: 'http://127.0.0.1:54321',
      publishableKey: 'sb_publishable_abc',
    });
  });

  it('reports a missing Supabase configuration as null', () => {
    expect(
      supabaseConfig(parseClientEnv({ NEXT_PUBLIC_SUPABASE_URL: 'http://x.test' })),
    ).toBeNull();
  });
});
