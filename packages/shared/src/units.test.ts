import { describe, expect, it } from 'vitest';
import { formatDistance, formatDuration, formatWeight, kgToTonnes, tonnesToKg } from './units';

describe('units', () => {
  it('converts tonnes and kg', () => {
    expect(tonnesToKg(2.5)).toBe(2500);
    expect(kgToTonnes(12_000)).toBe(12);
  });

  it('formats for Spanish UI', () => {
    expect(formatWeight(850)).toBe('850 kg');
    expect(formatWeight(12_500)).toBe('12.5 t');
    expect(formatDistance(15_000)).toBe('15 km');
    expect(formatDuration(5400)).toBe('1 h 30 min');
    expect(formatDuration(900)).toBe('15 min');
  });
});
