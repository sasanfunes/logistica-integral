import { describe, expect, it } from 'vitest';
import { authErrorMessage, GENERIC_AUTH_ERROR } from './errors';

describe('authErrorMessage', () => {
  it('translates known Supabase Auth codes', () => {
    expect(authErrorMessage({ code: 'invalid_credentials' })).toMatch(/no coinciden/);
    expect(authErrorMessage({ code: 'user_banned' })).toMatch(/desactivado/);
    expect(authErrorMessage({ code: 'weak_password' })).toMatch(/10 caracteres/);
  });

  it('falls back to a generic message without internal details', () => {
    expect(authErrorMessage({ code: 'unexpected_failure' })).toBe(GENERIC_AUTH_ERROR);
    expect(authErrorMessage(undefined)).toBe(GENERIC_AUTH_ERROR);
  });
});
