import { describe, expect, it } from 'vitest';
import { dbErrorMessage } from './db-errors';

describe('dbErrorMessage', () => {
  it('uses the per-constraint message and field', () => {
    const result = dbErrorMessage(
      {
        code: '23505',
        message: 'duplicate key value violates unique constraint "vehicles_plate_key"',
      },
      { vehicles_plate_key: { message: 'Ya existe un camión con esa placa.', field: 'plate' } },
    );
    expect(result).toEqual({ message: 'Ya existe un camión con esa placa.', field: 'plate' });
  });

  it('passes through Spanish messages raised by our triggers', () => {
    const msg = 'No se puede quitar el rol de administrador al último administrador activo.';
    expect(dbErrorMessage({ code: '23514', message: msg }).message).toBe(msg);
    expect(
      dbErrorMessage({
        code: '23514',
        message: 'new row for relation "x" violates check constraint "y"',
      }).message,
    ).toMatch(/no cumple las reglas/);
  });

  it('explains RLS denials and foreign keys without internal details', () => {
    expect(
      dbErrorMessage({
        code: '42501',
        message: 'new row violates row-level security policy for table "x"',
      }).message,
    ).toBe('No tienes permiso para hacer este cambio.');
    expect(
      dbErrorMessage({
        code: '23503',
        message:
          'update or delete on table "sites" violates foreign key constraint "x" on table "y"',
      }).message,
    ).toMatch(/Archívalo/);
    expect(
      dbErrorMessage({ code: 'XX000', message: 'internal: select * from secret' }).message,
    ).not.toMatch(/secret/);
  });
});
