import { describe, expect, it } from 'vitest';
import { parseClientEnv } from './env';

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
});
