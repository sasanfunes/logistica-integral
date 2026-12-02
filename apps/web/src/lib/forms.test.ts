import { z } from '@li/shared';
import { describe, expect, it } from 'vitest';
import { fieldErrorsFrom, formValues } from './forms';

describe('forms helpers', () => {
  it('keeps the first message per field', () => {
    const schema = z.object({
      email: z.email('Escribe un correo válido.'),
      name: z.string().min(2),
    });
    const result = schema.safeParse({ email: 'x', name: '' });
    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = fieldErrorsFrom(result.error);
      expect(errors.email).toBe('Escribe un correo válido.');
      expect(errors.name).toBeTypeOf('string');
    }
  });

  it('reads string fields and skips Next.js action fields', () => {
    const fd = new FormData();
    fd.set('email', 'a@b.hn');
    fd.set('$ACTION_ID_123', '');
    expect(formValues(fd)).toEqual({ email: 'a@b.hn' });
  });
});
