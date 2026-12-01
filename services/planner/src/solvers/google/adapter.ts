import {
  type ObjectiveProfile,
  type PlanningProblem,
  type PlanningSolution,
  type RouteStop,
  type SolverAdapter,
  type SolverCall,
  SolverError,
  type VehicleRoute,
} from '../../domain';
import { reasonEs, selfIncompatible } from '../common';
import type { GoogleOptimizeClient } from './client';
import { buildGoogleRequest, type VehicleSlot } from './request';
import { parseGoogleResponse } from './response';

export type GoogleModeling = 'pickup_delivery' | 'virtual_vehicles_sequential';

export interface GoogleAdapterOptions {
  modeling: GoogleModeling;
  /** Virtual vehicles: maximum trips (passes) per truck and day. */
  maxTripsPerVehicle?: number;
}

/**
 * Google Route Optimization adapter (SPEC §6.4). Two ways to get several trips per truck:
 * - pickup_delivery: one call; each shipment is picked up at its origin site and capacity
 *   forces the truck to go back and reload (multi-trip emerges from the model).
 * - virtual_vehicles_sequential: one single-trip vehicle per truck per pass; pass k starts
 *   when trip k−1 ended (SPEC §6.4 "pasadas sucesivas"); trips are merged afterwards.
 */
export class GoogleRouteOptimizationAdapter implements SolverAdapter {
  readonly name = 'google_route_optimization' as const;
  readonly modeling: GoogleModeling;

  constructor(
    private readonly client: GoogleOptimizeClient,
    private readonly options: GoogleAdapterOptions,
  ) {
    this.modeling = options.modeling;
  }

  async solve(problem: PlanningProblem, profile: ObjectiveProfile): Promise<PlanningSolution> {
    const bad = problem.shipments.filter((s) => selfIncompatible(problem, s));
    if (bad.length > 0) {
      throw new SolverError(
        'invalid_request',
        `Envíos con carga incompatible consigo misma: ${bad.map((s) => s.id).join(', ')}.`,
      );
    }
    const started = Date.now();
    const result =
      this.modeling === 'pickup_delivery'
        ? await this.solvePickupDelivery(problem, profile)
        : await this.solveVirtualVehicles(problem, profile);
    return {
      ...result,
      engine: this.name,
      modeling: this.modeling,
      profile: profile.name,
      computeMs: Date.now() - started,
    };
  }

  private fullDaySlot(problem: PlanningProblem, vehicleId: string): VehicleSlot {
    const v = problem.vehicles.find((x) => x.id === vehicleId)!;
    return {
      vehicleId: v.id,
      label: v.id,
      earliestStartS: v.shift.startS,
      latestEndS: v.shift.endS + v.maxOvertimeS,
      softEndS: v.shift.endS,
      fixedCost: v.costs.fixedPerDay,
      lunch: v.lunchBreak,
    };
  }

  private async call(
    problem: PlanningProblem,
    profile: ObjectiveProfile,
    slots: VehicleSlot[],
    shipmentIds: string[],
    singleTrip: boolean,
    label: string,
  ) {
    const request = buildGoogleRequest(problem, profile, {
      slots,
      shipmentIds,
      singleTripPerVehicle: singleTrip,
      label,
    });
    const t0 = Date.now();
    const response = await this.client.optimizeTours(request);
    const call: SolverCall = {
      label,
      durationMs: Date.now() - t0,
      billableUnits: shipmentIds.length,
      request,
      response,
    };
    return { parsed: parseGoogleResponse(problem, response, slots, shipmentIds), call };
  }

  private async solvePickupDelivery(problem: PlanningProblem, profile: ObjectiveProfile) {
    const slots = problem.vehicles.map((v) => this.fullDaySlot(problem, v.id));
    const ids = problem.shipments.map((s) => s.id);
    const { parsed, call } = await this.call(
      problem,
      profile,
      slots,
      ids,
      false,
      `${problem.id}:pd`,
    );
    const routes: VehicleRoute[] = parsed.routes
      .filter((r) => r.stops.length > 0)
      .map((r) => ({ vehicleId: r.vehicleId, stops: r.stops }));
    return {
      routes,
      unassigned: unassignedFrom(problem, routes, parsed.skipped),
      engineReportedCost: parsed.totalCost,
      calls: [call],
    };
  }

  private async solveVirtualVehicles(problem: PlanningProblem, profile: ObjectiveProfile) {
    const maxPasses = this.options.maxTripsPerVehicle ?? 4;
    const state = new Map(
      problem.vehicles.map((v) => [
        v.id,
        { availableAtS: v.shift.startS, used: false, lunchTaken: false, stops: [] as RouteStop[] },
      ]),
    );
    let remaining = problem.shipments.map((s) => s.id);
    let lastSkipped: { shipmentId: string; reasonCode: string }[] = [];
    const calls: SolverCall[] = [];
    let engineCost = 0;

    for (let pass = 1; pass <= maxPasses && remaining.length > 0; pass++) {
      const slots: VehicleSlot[] = [];
      for (const v of problem.vehicles) {
        const st = state.get(v.id)!;
        const latestEnd = v.shift.endS + v.maxOvertimeS;
        if (st.availableAtS >= latestEnd) continue;
        const lunch =
          !st.lunchTaken && v.lunchBreak && st.availableAtS <= v.lunchBreak.latestStartS
            ? {
                ...v.lunchBreak,
                earliestStartS: Math.max(v.lunchBreak.earliestStartS, st.availableAtS),
              }
            : null;
        slots.push({
          vehicleId: v.id,
          label: `${v.id}#viaje${pass}`,
          earliestStartS: st.availableAtS,
          latestEndS: latestEnd,
          softEndS: v.shift.endS,
          fixedCost: st.used ? 0 : v.costs.fixedPerDay,
          lunch,
        });
      }
      if (slots.length === 0) break;
      const { parsed, call } = await this.call(
        problem,
        profile,
        slots,
        remaining,
        true,
        `${problem.id}:vv${pass}`,
      );
      calls.push(call);
      engineCost += parsed.totalCost ?? 0;
      lastSkipped = parsed.skipped;

      const delivered = new Set<string>();
      for (const r of parsed.routes) {
        if (r.stops.length === 0) continue;
        const st = state.get(r.vehicleId)!;
        const endStop = r.stops.find((s) => s.kind === 'end')!;
        if (st.stops.length === 0) {
          st.stops = r.stops;
        } else {
          // Trip k−1 "returned home" only for the model; the truck goes straight to its next pickup.
          const withoutEnd = st.stops.filter((s) => s.kind !== 'end');
          st.stops = [...withoutEnd, ...r.stops.filter((s) => s.kind !== 'start')];
        }
        st.availableAtS = endStop.arrivalS;
        st.used = true;
        st.lunchTaken ||= r.stops.some((s) => s.kind === 'break');
        for (const s of r.stops)
          if (s.kind === 'delivery') s.shipmentIds.forEach((id) => delivered.add(id));
      }
      if (delivered.size === 0) break;
      remaining = remaining.filter((id) => !delivered.has(id));
    }

    const routes: VehicleRoute[] = [...state.entries()]
      .filter(([, st]) => st.stops.length > 0)
      .map(([vehicleId, st]) => ({ vehicleId, stops: orderEndLast(st.stops) }));
    return {
      routes,
      unassigned: unassignedFrom(problem, routes, lastSkipped),
      engineReportedCost: engineCost,
      calls,
    };
  }
}

/** Keeps a single 'end' stop after the last visit (breaks after it remain after it). */
function orderEndLast(stops: RouteStop[]): RouteStop[] {
  const end = stops.filter((s) => s.kind === 'end').at(-1);
  if (!end) return stops;
  const idx = stops.lastIndexOf(end);
  return [...stops.slice(0, idx).filter((s) => s.kind !== 'end'), ...stops.slice(idx)];
}

function unassignedFrom(
  problem: PlanningProblem,
  routes: VehicleRoute[],
  skipped: { shipmentId: string; reasonCode: string }[],
) {
  const delivered = new Set(
    routes.flatMap((r) =>
      r.stops.filter((s) => s.kind === 'delivery').flatMap((s) => s.shipmentIds),
    ),
  );
  const reasonById = new Map(skipped.map((s) => [s.shipmentId, s.reasonCode]));
  return problem.shipments
    .filter((s) => !delivered.has(s.id))
    .map((s) => {
      const code = reasonById.get(s.id) ?? 'NOT_WORTH_SERVING';
      return { shipmentId: s.id, reasonCode: code, reason: reasonEs(code) };
    });
}
