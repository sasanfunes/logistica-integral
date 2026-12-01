import { describe, expect, it } from 'vitest';
import { SolverError, type SolverAdapter } from '../domain';
import { asapRoute, tinyProblem } from '../testing/tiny-problem';
import { renderComparisonMarkdown } from './report';
import { runBenchmark } from './run-benchmark';

const PROFILE = { name: 'min_cost' as const, unservedPenaltyMultiplier: 1 };

describe('benchmark runner', () => {
  it('scores every engine with our validator and survives provider failures', async () => {
    const p = tinyProblem();
    const good: SolverAdapter = {
      name: 'google_route_optimization',
      modeling: 'pickup_delivery',
      solve: () =>
        Promise.resolve({
          engine: 'google_route_optimization',
          modeling: 'pickup_delivery',
          profile: 'min_cost',
          routes: [
            asapRoute(p, 'vBig', ['P:A', 'P:B', 'D:A', 'D:B', 'BREAK', 'P:Z', 'WAIT:49900', 'D:Z']),
            asapRoute(p, 'vSmall', ['P:C', 'D:C', 'BREAK']),
          ],
          unassigned: [],
          computeMs: 5,
          engineReportedCost: 100,
          calls: [{ label: 'x', durationMs: 5, billableUnits: 4, request: {}, response: {} }],
        }),
    };
    const broken: SolverAdapter = {
      name: 'here_tour_planning',
      modeling: 'pickup_delivery',
      solve: () => Promise.reject(new SolverError('auth', 'HERE rechazó la llave.')),
    };
    const results = await runBenchmark(p, PROFILE, [
      { key: 'google_pd', label: 'Google', adapter: good },
      { key: 'here_tp', label: 'HERE', adapter: broken },
    ]);
    expect(results[0]).toMatchObject({ status: 'ok', billableUnits: 4, apiCalls: 1 });
    expect(results[0]!.kpis).toMatchObject({ totalCost: 5219, hardViolations: 0, trips: 3 });
    expect(results[1]).toMatchObject({ status: 'failed', error: { code: 'auth' } });

    const md = renderComparisonMarkdown(p, results, {
      matrixSource: 'approximate_dev',
      generatedAt: '2026-12-01T00:00:00Z',
      unitPrices: { google_pd: 0.03, here_tp: null },
    });
    expect(md).toContain('| Costo total | L 5,219.00 | — |');
    expect(md).toContain('✅ válido');
    expect(md).toContain('⚠️ falló: HERE rechazó la llave.');
    expect(md).toContain('US$ 0.12');
    expect(md).toContain('solo desarrollo');
  });
});
