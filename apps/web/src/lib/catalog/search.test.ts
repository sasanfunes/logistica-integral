import { describe, expect, it } from 'vitest';
import { searchWords, wordPattern } from './search';

const matches = (word: string, text: string): boolean =>
  new RegExp(wordPattern(word), 'iu').test(text);

describe('catalog search', () => {
  it('splits into words and drops filter syntax', () => {
    expect(searchWords('  Odessa,  CHO (x)* ')).toEqual(['odessa', 'cho', 'x']);
    expect(searchWords('PRUEBA-02')).toEqual(['prueba-02']);
    expect(searchWords('%.:"\'')).toEqual([]);
  });

  it('ignores accents and case in both directions', () => {
    expect(matches('fabrica', 'Fábrica Odessa (Choloma)')).toBe(true);
    expect(matches('camion', 'Tipos de camión')).toBe(true);
    expect(matches('CAMIÓN', 'camion')).toBe(true);
    expect(matches('pena', 'Peña')).toBe(true);
    expect(matches('prueba-02', 'PRUEBA-02A')).toBe(true);
    expect(matches('fabrica', 'Sucursal')).toBe(false);
  });
});
