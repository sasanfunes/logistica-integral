import { describe, expect, it } from 'vitest';
import type { PlanningProblem, VehicleRoute } from '../../domain';
import { asapRoute, tinyProblem } from '../../testing/tiny-problem';
import { validateSolution } from '../../validation/validator';
import { toRfc3339 } from '../common';
import { HereTourPlanningAdapter } from './adapter';
import type { HereTourPlanningApi } from './client';
import { buildHereProblem, type HereProblem } from './problem';

const PROFILE = { name: 'min_cost' as const, unservedPenaltyMultiplier: 1 };

/** Renders a neutral route as a HERE tour (UTC times, activities per stop). */
function hereTour(p: PlanningProblem, route: VehicleRoute) {
  const ts = (s: number) => toRfc3339(p, s);
  return {
    vehicleId: `${route.vehicleId}_1`,
    typeId: route.vehicleId,
    stops: route.stops.map((s) => ({
      time: { arrival: ts(s.arrivalS), departure: ts(s.endS) },
      activities: [
        {
          jobId:
            s.kind === 'start'
              ? 'departure'
              : s.kind === 'end'
                ? 'arrival'
                : s.kind === 'break'
                  ? 'break'
                  : s.shipmentIds[0]!,
          type: s.kind === 'start' ? 'departure' : s.kind === 'end' ? 'arrival' : s.kind,
          time: { start: ts(s.startS), end: ts(s.endS) },
        },
      ],
    })),
  };
}

class FakeHere implements HereTourPlanningApi {
  readonly problems: HereProblem[] = [];
  constructor(private readonly respond: () => unknown) {}
  solve(problem: HereProblem) {
    this.problems.push(problem);
    return Promise.resolve(this.respond());
  }
}

describe('HERE Tour Planning problem builder', () => {
  it('models pickup-and-delivery jobs, truck profiles with avoid areas and allowed vehicles as skills', () => {
    const p = tinyProblem();
    const here = buildHereProblem(p, { useMixingRestrictions: true });
    const big = here.fleet.types.find((t) => t.id === 'vBig')!;
    expect(big.capacity).toEqual([9500, 31500, 4]);
    expect(big.shifts[0]!.end.time).toBe('2026-12-04T00:30:00Z');
    expect(big.costs).toEqual({ fixed: 2640, distance: 0.017, time: 0 });
    expect(here.fleet.profiles.find((x) => x.name === 'p_big')!.options).toEqual({
      grossWeight: 17000,
      height: 310,
    });
    const jobA = here.plan.jobs.find((j) => j.id === 'A')!;
    expect(jobA.tasks.pickups[0]!.demand).toEqual([4000, 10000, 1]);
    expect(jobA.priority).toBe(1);
    expect(jobA.category).toBe('cat_mortero');
    // A is only allowed on vBig → a skill that only vBig has.
    expect(big.skills).toContain(jobA.skills![0]);
    expect(here.fleet.types.find((t) => t.id === 'vSmall')!.skills ?? []).not.toContain(
      jobA.skills![0],
    );
    // C is allowed on every truck → no skill.
    expect(here.plan.jobs.find((j) => j.id === 'C')!.skills).toBeUndefined();
    expect(big.mixingRestrictions).toEqual({
      level: 'subTour',
      restrictions: [['cat_mortero', 'cat_pvc']],
    });
  });

  it('adds avoid areas only for trucks restricted by a permanent zone rule', () => {
    const p = tinyProblem();
    p.zones[0]!.rules[0]!.activeWindows = []; // make the > 6 t ban permanent
    const here = buildHereProblem(p, { useMixingRestrictions: false });
    expect(here.fleet.profiles.find((x) => x.name === 'p_big')!.avoid?.areas).toHaveLength(1);
    expect(here.fleet.profiles.find((x) => x.name === 'p_small')!.avoid).toBeUndefined();
  });
});

describe('HERE Tour Planning adapter', () => {
  it('turns a recorded solution into a valid neutral plan and bills per location', async () => {
    const p = tinyProblem();
    const big = asapRoute(p, 'vBig', [
      'P:A',
      'P:B',
      'D:A',
      'D:B',
      'BREAK',
      'P:Z',
      'WAIT:49900',
      'D:Z',
    ]);
    const small = asapRoute(p, 'vSmall', ['P:C', 'D:C', 'BREAK']);
    const fake = new FakeHere(() => ({
      statistic: { cost: 999 },
      tours: [hereTour(p, big), hereTour(p, small)],
      unassigned: [],
    }));
    const sol = await new HereTourPlanningAdapter(fake).solve(p, PROFILE);
    expect(sol.unassigned).toEqual([]);
    expect(sol.calls[0]!.billableUnits).toBe(2 * 2 + 4 * 2); // shift start/end + pickup/delivery places
    const report = validateSolution(p, sol);
    expect(report.violations).toEqual([]);
  });

  it('reports unassigned jobs with Spanish reasons', async () => {
    const p = tinyProblem();
    const fake = new FakeHere(() => ({
      tours: [],
      unassigned: ['A', 'B', 'C', 'Z'].map((jobId) => ({
        jobId,
        reasons: [{ code: 'CAPACITY_CONSTRAINT' }],
      })),
    }));
    const sol = await new HereTourPlanningAdapter(fake).solve(p, PROFILE);
    expect(sol.unassigned).toHaveLength(4);
    expect(sol.unassigned[0]!.reason).toMatch(/capacidad/);
  });
});
