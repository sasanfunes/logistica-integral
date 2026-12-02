import { describe, expect, it } from 'vitest';
import { matchesQuery, normalizeText, searchWords, wordPattern } from './search';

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

describe('client-side matching', () => {
  it('matches every word in any order, ignoring accents and case', () => {
    const text = normalizeText(
      'ODS-CHO Fábrica Odessa (Choloma) Fábrica Odessa Cortés – El Progreso',
    );
    expect(matchesQuery(text, 'choloma ODESSA')).toBe(true);
    expect(matchesQuery(text, 'cortes')).toBe(true);
    expect(matchesQuery(text, 'odessa sps')).toBe(false);
    expect(matchesQuery(text, '')).toBe(true);
    expect(normalizeText('Peña Camión')).toBe('pena camion');
  });
});
