import { describe, expect, it } from 'vitest';
import { parseEnv } from './env';

describe('planner env', () => {
  it('applies defaults (Cloud Run port 8080)', () => {
    expect(parseEnv({})).toMatchObject({ PORT: 8080, APP_ENV: 'local', LOG_LEVEL: 'info' });
  });

  it('treats empty strings as unset', () => {
    expect(parseEnv({ SENTRY_DSN: '' }).SENTRY_DSN).toBeUndefined();
  });

  it('rejects invalid values', () => {
    expect(() => parseEnv({ PORT: 'abc' })).toThrow();
    expect(() => parseEnv({ SENTRY_DSN: 'no-es-url' })).toThrow();
  });
});
