import type { PlanningProblem } from '../domain';
import type { ValidationReport } from './types';

export interface VehicleCost {
  vehicleId: string;
  fixed: number;
  distance: number;
  time: number;
  overtime: number;
  total: number;
  distanceM: number;
  durationS: number;
  overtimeS: number;
}

export interface CostEvaluation {
  currency: string;
  total: number;
  byVehicle: VehicleCost[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Plan cost computed by US from cost_profiles and the validator's re-simulated routes, so
 * every engine is compared with the same yardstick (the engine's own objective is ignored).
 * Unserved penalties are not money and are reported separately (unassigned shipments).
 */
export function evaluateCost(problem: PlanningProblem, report: ValidationReport): CostEvaluation {
  const vehicleById = new Map(problem.vehicles.map((v) => [v.id, v]));
  const byVehicle: VehicleCost[] = [];
  for (const r of report.routes) {
    if (!r.used) continue;
    const v = vehicleById.get(r.vehicleId)!;
    const durationS = Math.max(0, r.endS - r.startS);
    const fixed = v.costs.fixedPerDay;
    const distance = (v.costs.perKm * r.distanceM) / 1000;
    const time = (v.costs.perHour * durationS) / 3600;
    const overtime = (v.costs.overtimePerHour * r.overtimeS) / 3600;
    byVehicle.push({
      vehicleId: v.id,
      fixed: round2(fixed),
      distance: round2(distance),
      time: round2(time),
      overtime: round2(overtime),
      total: round2(fixed + distance + time + overtime),
      distanceM: r.distanceM,
      durationS,
      overtimeS: r.overtimeS,
    });
  }
  return {
    currency: problem.currency,
    total: round2(byVehicle.reduce((s, c) => s + c.total, 0)),
    byVehicle,
  };
}
