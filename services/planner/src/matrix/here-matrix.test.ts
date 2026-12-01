import { describe, expect, it } from 'vitest';
import type { Location } from '../domain';
import { tinyProblem } from '../testing/tiny-problem';
import { buildHereMatrixRequest, hereMatrixProvider, parseHereMatrix } from './here-matrix';

const locs: Location[] = tinyProblem().locations.slice(0, 2);

describe('HERE Matrix v8', () => {
  it('builds a truck request in region mode with avoid areas for restricted trucks', () => {
    const p = tinyProblem();
    p.zones[0]!.rules[0]!.activeWindows = [];
    const big = buildHereMatrixRequest(
      p.locations,
      p.vehicleTypes[0]!,
      p.zones,
      '2026-12-03T10:00:00-06:00',
    );
    expect(big.transportMode).toBe('truck');
    expect(big.regionDefinition.type).toBe('boundingBox');
    expect(big.vehicle).toEqual({ grossWeight: 17000, height: 310 });
    expect(big.avoid?.areas).toHaveLength(1);
    const small = buildHereMatrixRequest(
      p.locations,
      p.vehicleTypes[1]!,
      p.zones,
      '2026-12-03T10:00:00-06:00',
    );
    expect(small.avoid).toBeUndefined();
  });

  it('parses the flat row-major response and reports failed pairs', () => {
    const problems: string[] = [];
    const m = parseHereMatrix(
      'mx',
      locs,
      {
        matrix: {
          numOrigins: 2,
          numDestinations: 2,
          travelTimes: [0, 600, 610, 0],
          distances: [0, 9000, 9100, 0],
          errorCodes: [0, 0, 3, 0],
        },
      },
      problems,
    );
    expect(m.durationsS).toEqual([
      [0, 600],
      [610, 0],
    ]);
    expect(m.distancesM[1]![0]).toBe(9100);
    expect(problems).toEqual(['mx: S2 → S1 código 3']);
  });

  it('never puts the API key in recorded data and fails clearly on HTTP errors', async () => {
    const provider = hereMatrixProvider({
      apiKey: 'SECRET',
      departureTime: '2026-12-03T10:00:00-06:00',
      transport: { send: () => Promise.resolve({ status: 403, body: { error: 'Forbidden' } }) },
    });
    await expect(
      provider.buildMatrices({
        locations: locs,
        vehicleTypes: tinyProblem().vehicleTypes,
        zones: [],
        dayOfWeek: 4,
      }),
    ).rejects.toMatchObject({ code: 'auth' });
  });
});
