import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SCENARIO_PATH, loadScenario } from '../benchmark/load-scenario';
import { approximateMatrixProvider } from '../matrix/approximate';
import { buildProblemFromScenario, isoDayOfWeek } from './build-problem';
import { subtractWindows } from './windows';

const scenario = loadScenario(fileURLToPath(DEFAULT_SCENARIO_PATH));
const build = () =>
  buildProblemFromScenario(
    scenario,
    approximateMatrixProvider(scenario.benchmarkParameters.approximateMatrix),
  );

const H = (h: number, m = 0) => h * 3600 + m * 60;

describe('preprocess: synthetic Cortés scenario → PlanningProblem', () => {
  it('builds a consistent problem with every request plannable', async () => {
    const { problem, issues } = await build();
    expect(issues).toEqual([]);
    expect(problem.vehicles).toHaveLength(8);
    expect(problem.shipments).toHaveLength(25);
    expect(problem.dayOfWeek).toBe(4); // 2026-12-03 is a Thursday
    expect(problem.timeOrigin).toBe('2026-12-03T06:00:00.000Z'); // midnight in Tegucigalpa
    // Inactive CEDIS Baracoa is not part of the problem.
    expect(problem.locations.map((l) => l.id)).not.toContain('site_baracoa');
  });

  it('computes weight, volume and categories from the product catalog', async () => {
    const { problem } = await build();
    const s = problem.shipments.find((x) => x.requestId === 'ODS-1002')!;
    expect(s.weightKg).toBe(11_000); // 200 × 50 kg + 50 × 20 kg
    expect(s.volumeM3).toBeCloseTo(8.8);
    expect(s.categoryIds).toEqual(['cat_adhesivo', 'cat_mortero']);
  });

  it('only the 12 t truck can carry 11 t (95 % hard cap)', async () => {
    const { problem } = await build();
    expect(problem.shipments.find((x) => x.requestId === 'ODS-1002')!.allowedVehicleIds).toEqual([
      'v_12t_01',
    ]);
  });

  it('applies destination limits: max length 7.5 m and max gross weight 18 t', async () => {
    const { problem } = await build();
    // Rivera Hernández (≤ 7.5 m): 2.5 t of mortar → only the 5 t truck (2.5 t truck caps at 2,375 kg).
    expect(problem.shipments.find((x) => x.requestId === 'ODS-1012')!.allowedVehicleIds).toEqual([
      'v_05t_01',
    ]);
    // Omoa (bridge ≤ 18 t gross): the 12 t truck (21 t gross) is excluded.
    expect(
      problem.shipments.find((x) => x.requestId === 'ODS-1013')!.allowedVehicleIds,
    ).not.toContain('v_12t_01');
  });

  it('applies the permanent zone rule (SPS centre, gross weight ≤ 12 t)', async () => {
    const { problem } = await build();
    const allowed = problem.shipments.find((x) => x.requestId === 'ODS-1006')!.allowedVehicleIds;
    expect(allowed.some((v) => v.startsWith('v_10t') || v.startsWith('v_12t'))).toBe(false);
  });

  it('removes the 11:00–14:00 ban from the delivery window in Choloma centre', async () => {
    const { problem } = await build();
    const s = problem.shipments.find((x) => x.requestId === 'ODS-1004')!;
    expect(s.deliveryTimeWindows).toEqual([
      { startS: H(8), endS: H(11) },
      { startS: H(14), endS: H(17) },
    ]);
  });

  it('weighs overdue and due-today requests above later ones', async () => {
    const { problem } = await build();
    const p = (id: string) => problem.shipments.find((x) => x.requestId === id)!.unservedPenalty;
    expect(p('ODS-1014')).toBeGreaterThan(0); // overdue (promised 2026-12-02)
    expect(p('ODS-1006') / p('ODS-1009')).toBeGreaterThan(2); // today vs tomorrow, similar trips
  });

  it('builds one matrix per vehicle type covering every location', async () => {
    const { problem } = await build();
    expect(problem.matrices).toHaveLength(4);
    for (const m of problem.matrices) expect(m.locationIds).toHaveLength(problem.locations.length);
  });

  it('subtracts ban windows correctly', () => {
    expect(subtractWindows([{ startS: 0, endS: 100 }], [{ startS: 20, endS: 30 }])).toEqual([
      { startS: 0, endS: 20 },
      { startS: 30, endS: 100 },
    ]);
    expect(isoDayOfWeek('2026-12-06')).toBe(7);
  });
});
