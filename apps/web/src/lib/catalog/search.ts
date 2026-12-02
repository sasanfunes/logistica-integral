/**
 * Search terms → accent- and case-insensitive patterns for PostgREST `imatch` (Postgres
 * `~*`). "camion" finds "camión", "fabrica" finds "Fábrica". Each word must match some
 * searchable column (words in any order).
 */

const VARIANTS: Record<string, string> = {
  a: 'aáàäâ',
  e: 'eéèëê',
  i: 'iíìïî',
  o: 'oóòöô',
  u: 'uúùüû',
  n: 'nñ',
  c: 'cç',
};

// Base letter of each accented variant ("á" → "a").
const BASE = new Map<string, string>(
  Object.entries(VARIANTS).flatMap(([base, all]) => [...all].map((ch) => [ch, base] as const)),
);

/** Words of a search term: letters, digits, "-" and "_" only (no filter syntax). */
export function searchWords(q: string): string[] {
  return q
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_-]+/gu, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .slice(0, 6)
    .map((w) => w.slice(0, 40));
}

/** One word → regex that ignores accents ("camion" → "cam[iíìïî][oóòöô][nñ]"). */
export function wordPattern(word: string): string {
  return [...word.toLowerCase()]
    .map((ch) => {
      const base = BASE.get(ch) ?? ch;
      const variants = VARIANTS[base];
      // searchWords leaves only letters, digits, "_" and "-": all literal outside a class.
      return variants ? `[${variants}]` : ch;
    })
    .join('');
}
