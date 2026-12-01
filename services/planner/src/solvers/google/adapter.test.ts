import { describe, expect, it } from 'vitest';
import type { PlanningProblem, VehicleRoute } from '../../domain';
import { asapRoute, tinyProblem } from '../../testing/tiny-problem';
import { validateSolution } from '../../validation/validator';
import { toRfc3339 } from '../common';
import { GoogleRouteOptimizationAdapter } from './adapter';
import type { GoogleOptimizeClient } from './client';
import type { GoogleRequest } from './request';

const PROFILE = { name: 'min_cost' as const, unservedPenaltyMultiplier: 1 };

/** Renders a neutral route as Google would (proto3 JSON: default values omitted). */
function googleRoute(
  p: PlanningProblem,
  route: VehicleRoute,
  vehicleIndex: number,
  req: GoogleRequest,
) {
  const labels = req.model.shipments.map((s) => s.label);
  const ts = (s: number) => toRfc3339(p, s);
  const visits = route.stops
    .filter((s) => s.kind === 'pickup' || s.kind === 'delivery')
    .map((s) => {
      const shipmentIndex = labels.indexOf(s.shipmentIds[0]!);
      return {
        ...(shipmentIndex ? { shipmentIndex } : {}),
        ...(s.kind === 'pickup' ? { isPickup: true } : {}),
        startTime: ts(s.startS),
        shipmentLabel: s.shipmentIds[0],
      };
    });
  const start = route.stops[0]!;
  const end = route.stops.find((s) => s.kind === 'end')!;
  return {
    ...(vehicleIndex ? { vehicleIndex } : {}),
    vehicleLabel: req.model.vehicles[vehicleIndex]!.label,
    vehicleStartTime: ts(start.endS),
    vehicleEndTime: ts(end.arrivalS),
    visits,
    transitions: [...visits, null].map(() => ({ travelDuration: '0s' })),
    breaks: route.stops
      .filter((s) => s.kind === 'break')
      .map((s) => ({ startTime: ts(s.startS), duration: `${s.endS - s.startS}s` })),
  };
}

class FakeGoogle implements GoogleOptimizeClient {
  readonly requests: GoogleRequest[] = [];
  constructor(private readonly respond: (req: GoogleRequest, n: number) => unknown) {}
  optimizeTours(req: GoogleRequest) {
    this.requests.push(req);
    return Promise.resolve(this.respond(req, this.requests.length));
  }
}

describe('Google request builder', () => {
  it('uses one matrix per truck profile, tags instead of locations and int64 strings', async () => {
    const p = tinyProblem();
    const fake = new FakeGoogle(() => ({ routes: [] }));
    await new GoogleRouteOptimizationAdapter(fake, { modeling: 'pickup_delivery' }).solve(
      p,
      PROFILE,
    );
    const m = fake.requests[0]!.model;
    expect(m.globalStartTime).toBe('2026-12-03T06:00:00Z');
    expect(m.durationDistanceMatrices.map((x) => x.vehicleStartTag)).toEqual([
      'M:mx_big',
      'M:mx_small',
    ]);
    expect(m.durationDistanceMatrices[0]!.rows[0]!.durations[2]).toBe('2000s'); // S1 → D1
    expect(m.vehicles[0]!.startTags).toEqual(['L:S1', 'M:mx_big']);
    expect(m.vehicles[0]!.loadLimits).toEqual({
      weight_kg: { maxLoad: '9500' },
      volume_dm3: { maxLoad: '31500' },
      deliveries: { maxLoad: '4' },
    });
    expect(m.vehicles[0]!.endTimeWindows[0]).toEqual({
      endTime: '2026-12-04T00:30:00Z', // 18:30 local = 17:00 + 1.5 h overtime
      softEndTime: '2026-12-03T23:00:00Z',
      costPerHourAfterSoftEndTime: 800,
    });
    expect(m.shipments[0]!.loadDemands.weight_kg).toEqual({ amount: '4000' });
    expect(m.shipments[3]!.deliveries[0]!.timeWindows).toHaveLength(2); // Z: 08–11 and 14–17
    expect(m.shipmentTypeIncompatibilities).toEqual([
      {
        types: ['cat_mortero', 'cat_pvc'],
        incompatibilityMode: 'NOT_IN_SAME_VEHICLE_SIMULTANEOUSLY',
      },
    ]);
    expect(m.transitionAttributes).toContainEqual({
      excludedSrcTag: 'S:S1',
      dstTag: 'S:S1',
      delay: '1200s',
    });
    expect(m.transitionAttributes.some((t) => t.srcTag === 'K:delivery')).toBe(false);
    // Must never leak locations when custom matrices are used.
    expect(JSON.stringify(fake.requests[0])).not.toMatch(/arrivalLocation|startLocation/);
  });
});

describe('Google adapter — pickup_delivery (single call)', () => {
  it('turns a recorded response into a valid neutral plan with two trips', async () => {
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
    const fake = new FakeGoogle((req) => ({
      routes: [googleRoute(p, big, 0, req), googleRoute(p, small, 1, req)],
      metrics: { totalCost: 4321.5, usedVehicleCount: 2 },
    }));
    const sol = await new GoogleRouteOptimizationAdapter(fake, {
      modeling: 'pickup_delivery',
    }).solve(p, PROFILE);
    expect(sol.unassigned).toEqual([]);
    expect(sol.engineReportedCost).toBe(4321.5);
    expect(sol.calls[0]!.billableUnits).toBe(4);
    const report = validateSolution(p, sol);
    expect(report.violations).toEqual([]);
    expect(report.routes.find((r) => r.vehicleId === 'vBig')!.trips).toHaveLength(2);
  });

  it('maps skipped shipments to Spanish reasons', async () => {
    const p = tinyProblem();
    const fake = new FakeGoogle(() => ({
      routes: [{ vehicleLabel: 'vBig' }, { vehicleIndex: 1, vehicleLabel: 'vSmall' }],
      skippedShipments: [{ label: 'A', reasons: [{ code: 'DEMAND_EXCEEDS_VEHICLE_CAPACITY' }] }],
    }));
    const sol = await new GoogleRouteOptimizationAdapter(fake, {
      modeling: 'pickup_delivery',
    }).solve(p, PROFILE);
    expect(sol.routes).toEqual([]);
    expect(sol.unassigned.find((u) => u.shipmentId === 'A')!.reason).toMatch(/capacidad/);
    expect(sol.unassigned).toHaveLength(4);
  });
});

describe('Google adapter — virtual vehicles in sequential passes', () => {
  it('chains trip 2 after trip 1 and merges them into one working day', async () => {
    const p = tinyProblem();
    const trip1 = asapRoute(p, 'vBig', ['P:A', 'P:B', 'D:A', 'D:B', 'BREAK']);
    const fake = new FakeGoogle((req, n) => {
      if (n === 1) {
        return {
          routes: [
            googleRoute(p, trip1, 0, req),
            { vehicleIndex: 1, vehicleLabel: req.model.vehicles[1]!.label },
          ],
        };
      }
      // Pass 2 must start when trip 1 ended, without fixed cost and without a second lunch.
      const v0 = req.model.vehicles[0]!;
      expect(v0.label).toBe('vBig#viaje2');
      expect(v0.fixedCost).toBe(0);
      expect(v0.breakRule).toBeUndefined();
      expect(req.model.transitionAttributes.some((t) => t.srcTag === 'K:delivery')).toBe(true);
      const departS = trip1.stops.find((s) => s.kind === 'end')!.arrivalS;
      const trip2 = asapRoute(p, 'vBig', ['P:Z', 'WAIT:49900', 'D:Z'], departS);
      const small = asapRoute(p, 'vSmall', ['P:C', 'D:C', 'BREAK']);
      return n === 2
        ? { routes: [googleRoute(p, trip2, 0, req), googleRoute(p, small, 1, req)] }
        : { routes: [] };
    });
    const sol = await new GoogleRouteOptimizationAdapter(fake, {
      modeling: 'virtual_vehicles_sequential',
    }).solve(p, PROFILE);
    expect(fake.requests).toHaveLength(2); // nothing left after pass 2
    expect(sol.calls.map((c) => c.billableUnits)).toEqual([4, 2]);
    const big = sol.routes.find((r) => r.vehicleId === 'vBig')!;
    expect(
      big.stops.filter((s) => s.kind === 'start' || s.kind === 'end').map((s) => s.kind),
    ).toEqual(['start', 'end']);
    const report = validateSolution(p, sol);
    expect(report.violations.filter((v) => v.severity === 'hard')).toEqual([]);
    expect(report.routes.find((r) => r.vehicleId === 'vBig')!.trips).toHaveLength(2);
  });
});
