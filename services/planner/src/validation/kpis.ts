import type { PlanningProblem, PlanningSolution } from '../domain';
import type { CostEvaluation } from './cost';
import type { ValidationReport } from './types';

export interface PlanKpis {
  totalCost: number;
  costPerTonne: number | null;
  vehiclesUsed: number;
  trips: number;
  tripsPerUsedVehicle: number;
  maxTripsPerVehicle: number;
  avgWeightUtilizationPct: number;
  avgVolumeUtilizationPct: number;
  assignedShipments: number;
  unassignedShipments: number;
  unassignedDueOrOverdue: number;
  deliveredKg: number;
  totalKm: number;
  overtimeMin: number;
  hardViolations: number;
  warnings: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Indicators used to compare engines (SPEC §12 subset). */
export function computeKpis(
  problem: PlanningProblem,
  solution: PlanningSolution,
  report: ValidationReport,
  cost: CostEvaluation,
): PlanKpis {
  const shipmentById = new Map(problem.shipments.map((s) => [s.id, s]));
  const used = report.routes.filter((r) => r.used);
  const trips = used.flatMap((r) => r.trips);
  const deliveredIds = new Set(
    solution.routes.flatMap((r) =>
      r.stops.filter((s) => s.kind === 'delivery').flatMap((s) => s.shipmentIds),
    ),
  );
  const deliveredKg = [...deliveredIds].reduce(
    (sum, id) => sum + (shipmentById.get(id)?.weightKg ?? 0),
    0,
  );
  const unassignedDue = solution.unassigned.filter(
    (u) => (shipmentById.get(u.shipmentId)?.promisedDate ?? '9999') <= problem.operatingDate,
  ).length;
  const avg = (xs: number[]) => (xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length);

  return {
    totalCost: cost.total,
    costPerTonne:
      deliveredKg > 0 ? Math.round((cost.total / (deliveredKg / 1000)) * 100) / 100 : null,
    vehiclesUsed: used.length,
    trips: trips.length,
    tripsPerUsedVehicle: used.length === 0 ? 0 : round1(trips.length / used.length),
    maxTripsPerVehicle: Math.max(0, ...used.map((r) => r.trips.length)),
    avgWeightUtilizationPct: round1(avg(trips.map((t) => t.weightUtilizationPct))),
    avgVolumeUtilizationPct: round1(avg(trips.map((t) => t.volumeUtilizationPct))),
    assignedShipments: deliveredIds.size,
    unassignedShipments: solution.unassigned.length,
    unassignedDueOrOverdue: unassignedDue,
    deliveredKg,
    totalKm: round1(used.reduce((s, r) => s + r.distanceM, 0) / 1000),
    overtimeMin: Math.round(used.reduce((s, r) => s + r.overtimeS, 0) / 60),
    hardViolations: report.hardViolationCount,
    warnings: report.warningCount,
  };
}
