import type { PlanningProblem, TravelMatrix } from '../domain';

/** Fast travel lookups per vehicle (its type's matrix). */
export class MatrixLookup {
  private readonly byProfile = new Map<string, { m: TravelMatrix; index: Map<string, number> }>();
  private readonly profileByVehicle = new Map<string, string>();

  constructor(problem: PlanningProblem) {
    for (const m of problem.matrices) {
      this.byProfile.set(m.profileId, { m, index: new Map(m.locationIds.map((id, i) => [id, i])) });
    }
    const typeProfile = new Map(problem.vehicleTypes.map((t) => [t.id, t.matrixProfileId]));
    for (const v of problem.vehicles)
      this.profileByVehicle.set(v.id, typeProfile.get(v.vehicleTypeId)!);
  }

  leg(vehicleId: string, fromId: string, toId: string): { durationS: number; distanceM: number } {
    if (fromId === toId) return { durationS: 0, distanceM: 0 };
    const entry = this.byProfile.get(this.profileByVehicle.get(vehicleId) ?? '');
    const i = entry?.index.get(fromId);
    const j = entry?.index.get(toId);
    if (!entry || i === undefined || j === undefined) {
      throw new Error(`Sin datos de matriz para ${vehicleId}: ${fromId} → ${toId}`);
    }
    return { durationS: entry.m.durationsS[i]![j]!, distanceM: entry.m.distancesM[i]![j]! };
  }
}
