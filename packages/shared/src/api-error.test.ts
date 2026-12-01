import { describe, expect, it } from 'vitest';
import { apiError, apiErrorSchema } from './api-error';
import { z } from './zod';

describe('api error envelope', () => {
  it('builds the uniform SPEC §8 shape', () => {
    expect(apiError('validation_failed', 'La solicitud no es válida.', { field: 'sku' })).toEqual({
      error: {
        code: 'validation_failed',
        message: 'La solicitud no es válida.',
        details: { field: 'sku' },
      },
    });
  });

  it('rejects non snake_case codes', () => {
    expect(apiErrorSchema.safeParse({ error: { code: 'Bad-Code', message: 'x' } }).success).toBe(
      false,
    );
  });

  it('uses Spanish default messages from Zod', () => {
    const result = z.object({ name: z.string() }).safeParse({});
    expect(result.error?.issues[0]?.message).toMatch(/[Ee]ntrada inválida|esperado/);
  });
});
