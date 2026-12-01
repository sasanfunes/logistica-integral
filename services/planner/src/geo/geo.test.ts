import { describe, expect, it } from 'vitest';
import { haversineM, pointInPolygon } from './geo';

describe('geo', () => {
  it('computes great-circle distances (SPS → Choloma ≈ 16 km)', () => {
    const d = haversineM({ lat: 15.5042, lng: -88.025 }, { lat: 15.613, lng: -87.953 });
    expect(d).toBeGreaterThan(14_000);
    expect(d).toBeLessThan(16_500);
  });

  it('detects points inside, outside and on the edge of a polygon', () => {
    const square = [
      { lat: 0, lng: 0 },
      { lat: 0, lng: 1 },
      { lat: 1, lng: 1 },
      { lat: 1, lng: 0 },
    ];
    expect(pointInPolygon({ lat: 0.5, lng: 0.5 }, square)).toBe(true);
    expect(pointInPolygon({ lat: 1.5, lng: 0.5 }, square)).toBe(false);
    expect(pointInPolygon({ lat: 0, lng: 0.5 }, square)).toBe(true);
  });
});
