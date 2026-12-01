import { parseAppEnv } from './env';

describe('driver app env', () => {
  it('defaults to local without Sentry', () => {
    expect(parseAppEnv({})).toEqual({ EXPO_PUBLIC_APP_ENV: 'local' });
  });

  it('rejects an invalid DSN', () => {
    expect(() => parseAppEnv({ EXPO_PUBLIC_SENTRY_DSN: 'x' })).toThrow();
  });
});
