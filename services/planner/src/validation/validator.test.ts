import { describe, expect, it } from 'vitest';
import type { PlanningProblem, PlanningSolution, VehicleRoute } from '../domain';
import { asapRoute, H, tinyProblem } from '../testing/tiny-problem';
import { evaluateCost } from './cost';
import { computeKpis } from './kpis';
import { validateSolution } from './validator';

function solution(routes: VehicleRoute[], unassigned: string[] = []): PlanningSolution {
  return {
    engine: 'google_route_optimization',
    modeling: 'test',
    profile: 'min_cost',
    routes,
    unassigned: unassigned.map((shipmentId) => ({
      shipmentId,
      reasonCode: 'TEST',
      reason: 'prueba',
    })),
    computeMs: 1,
    engineReportedCost: null,
    calls: [],
  };
}

const validBig = (p: PlanningProblem) =>
  asapRoute(p, 'vBig', ['P:A', 'P:B', 'D:A', 'D:B', 'BREAK', 'P:Z', 'WAIT:49900', 'D:Z']);
const validSmall = (p: PlanningProblem) => asapRoute(p, 'vSmall', ['P:C', 'D:C', 'BREAK']);

const codes = (p: PlanningProblem, s: PlanningSolution) =>
  validateSolution(p, s).violations.map((v) => v.code);

describe('independent validator', () => {
  it('accepts a feasible plan: two trips for the big truck, one for the small one', () => {
    const p = tinyProblem();
    const report = validateSolution(p, solution([validBig(p), validSmall(p)]));
    expect(report.violations).toEqual([]);
    expect(report.valid).toBe(true);
    const big = report.routes.find((r) => r.vehicleId === 'vBig')!;
    expect(big.trips.map((t) => t.shipmentIds)).toEqual([['A', 'B'], ['Z']]);
    expect(big.trips[0]!.weightUtilizationPct).toBe(70);
  });

  it('computes cost from cost profiles and the re-simulated distance', () => {
    const p = tinyProblem();
    const sol = solution([validBig(p), validSmall(p)]);
    const report = validateSolution(p, sol);
    const cost = evaluateCost(p, report);
    // vBig: 53 km × 17 + 2,640 fixed; vSmall: 12 km × 9 + 1,570 fixed.
    expect(cost.byVehicle.map((c) => c.total)).toEqual([3541, 1678]);
    expect(cost.total).toBe(5219);
    const kpis = computeKpis(p, sol, report, cost);
    expect(kpis).toMatchObject({
      vehiclesUsed: 2,
      trips: 3,
      maxTripsPerVehicle: 2,
      unassignedShipments: 0,
    });
  });

  it('rejects loads above the 95 % weight cap', () => {
    const p = tinyProblem();
    p.shipments.find((s) => s.id === 'A')!.weightKg = 9000; // 9,000 + 3,000 on board > 9,500
    expect(codes(p, solution([validBig(p), validSmall(p)]))).toContain('capacity_exceeded');
  });

  it('rejects incompatible categories on board at the same time', () => {
    const p = tinyProblem();
    const big = asapRoute(p, 'vBig', [
      'P:A',
      'P:C',
      'D:A',
      'D:C',
      'BREAK',
      'P:B',
      'D:B',
      'P:Z',
      'WAIT:49900',
      'D:Z',
    ]);
    p.shipments.find((s) => s.id === 'C')!.allowedVehicleIds = ['vBig'];
    expect(codes(p, solution([big]))).toContain('incompatible_cargo');
  });

  it('allows incompatible categories on the same truck in different trips', () => {
    const p = tinyProblem();
    const big = asapRoute(p, 'vBig', [
      'P:A',
      'D:A',
      'P:C',
      'D:C',
      'BREAK',
      'P:B',
      'D:B',
      'P:Z',
      'WAIT:49900',
      'D:Z',
    ]);
    expect(codes(p, solution([big]))).not.toContain('incompatible_cargo');
  });

  it('rejects more deliveries per trip than allowed', () => {
    const p = tinyProblem();
    p.rules.maxDeliveryStopsPerTrip = 1;
    expect(codes(p, solution([validBig(p), validSmall(p)]))).toContain('too_many_deliveries');
  });

  it('rejects unloading inside a zone during its time ban (and outside the window)', () => {
    const p = tinyProblem();
    const big = asapRoute(p, 'vBig', ['P:A', 'P:B', 'D:A', 'D:B', 'BREAK', 'P:Z', 'D:Z']);
    const c = codes(p, solution([big, validSmall(p)]));
    expect(c).toContain('zone_time_ban');
    expect(c).toContain('time_window_violation');
  });

  it('re-checks destination access independently of the preprocessing', () => {
    const p = tinyProblem();
    p.shipments.push({
      ...p.shipments[2]!,
      id: 'N',
      deliveryLocationId: 'DN',
      allowedVehicleIds: ['vBig'],
    });
    const big = asapRoute(p, 'vBig', [
      'P:A',
      'P:B',
      'D:A',
      'D:B',
      'BREAK',
      'P:Z',
      'WAIT:49900',
      'D:Z',
      'P:N',
      'D:N',
    ]);
    expect(codes(p, solution([big, validSmall(p)]))).toContain('access_violation');
  });

  it('rejects a vehicle that is not allowed for the shipment', () => {
    const p = tinyProblem();
    const small = asapRoute(p, 'vSmall', ['P:A', 'D:A', 'BREAK']);
    const c = codes(p, solution([small], ['B', 'C', 'Z']));
    expect(c).toContain('vehicle_not_allowed');
    expect(c).toContain('capacity_exceeded');
  });

  it('requires the lunch break inside its window', () => {
    const p = tinyProblem();
    const big = asapRoute(p, 'vBig', ['P:A', 'P:B', 'D:A', 'D:B', 'P:Z', 'WAIT:49900', 'D:Z']);
    expect(codes(p, solution([big, validSmall(p)]))).toContain('lunch_missing');
  });

  it('rejects leaving before the shift and coming back after the overtime limit', () => {
    const p = tinyProblem();
    const early = asapRoute(p, 'vSmall', ['P:C', 'D:C', 'BREAK'], H(6));
    expect(codes(p, solution([validBig(p), early]))).toContain('shift_violation');
    const late = asapRoute(p, 'vSmall', ['WAIT:66000', 'P:C', 'D:C'], H(8));
    expect(codes(p, solution([validBig(p), late]))).toContain('shift_violation');
  });

  it('requires every shipment exactly once', () => {
    const p = tinyProblem();
    expect(codes(p, solution([validBig(p)]))).toContain('shipment_missing');
    expect(codes(p, solution([validBig(p), validSmall(p)], ['A']))).toContain(
      'shipment_duplicated',
    );
  });

  it('flags engine times that our matrix cannot achieve and validates with re-simulated times', () => {
    const p = tinyProblem();
    const big = validBig(p);
    const deliveryA = big.stops.find((s) => s.kind === 'delivery' && s.shipmentIds[0] === 'A')!;
    deliveryA.arrivalS -= 1800; // engine claims it arrives 30 min earlier than possible
    deliveryA.startS -= 1800;
    deliveryA.endS -= 1800;
    const report = validateSolution(p, solution([big, validSmall(p)]));
    expect(report.violations.map((v) => v.code)).toContain('timeline_inconsistent');
    const sim = report.routes
      .find((r) => r.vehicleId === 'vBig')!
      .stops.find((s) => s.shipmentIds[0] === 'A' && s.kind === 'delivery')!;
    expect(sim.simStartS).toBe(deliveryA.startS + 1800);
  });

  it('requires leaving from and returning to the home site', () => {
    const p = tinyProblem();
    const small = validSmall(p);
    small.stops.at(-1)!.locationId = 'S1';
    expect(codes(p, solution([validBig(p), small]))).toContain('wrong_depot');
  });
});
