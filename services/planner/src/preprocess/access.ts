import type { Destination, GeoPoint, TimeWindow, VehicleType, Zone, ZoneRule } from '../domain';
import { pointInPolygon } from '../geo/geo';

// Access rules shared by preprocessing and the independent validator (SPEC §6.3.3, §6.5.2).

/** Does `rule` restrict this vehicle type (ignoring when it is active)? */
export function ruleRestricts(rule: ZoneRule, type: VehicleType): boolean {
  if (rule.maxGrossWeightKg !== null && type.grossWeightKg > rule.maxGrossWeightKg) return true;
  if (rule.maxLengthM !== null && type.overallLengthM > rule.maxLengthM) return true;
  if (rule.forbiddenVehicleTypeIds.includes(type.id)) return true;
  if (rule.allowedVehicleTypeIds !== null && !rule.allowedVehicleTypeIds.includes(type.id))
    return true;
  return false;
}

export const ruleAlwaysActive = (rule: ZoneRule): boolean => rule.activeWindows.length === 0;

/** Windows of the operating day during which `rule` is active. */
export function ruleActiveWindows(rule: ZoneRule, dayOfWeek: number): TimeWindow[] {
  return rule.activeWindows
    .filter((w) => w.daysOfWeek.includes(dayOfWeek))
    .map((w) => ({ startS: w.startS, endS: w.endS }));
}

export function zonesContaining(point: GeoPoint, zones: Zone[]): Zone[] {
  return zones.filter((z) => pointInPolygon(point, z.polygon));
}

/** Reasons (Spanish) why a vehicle type can never serve a destination; empty = allowed. */
export function permanentAccessViolations(
  type: VehicleType,
  destination: Destination | undefined,
  zonesAtPoint: Zone[],
): string[] {
  const reasons: string[] = [];
  if (destination) {
    if (
      destination.maxVehicleLengthM !== null &&
      type.overallLengthM > destination.maxVehicleLengthM
    ) {
      reasons.push(
        `largo ${type.overallLengthM} m supera el máximo del destino (${destination.maxVehicleLengthM} m)`,
      );
    }
    if (
      destination.maxVehicleGrossWeightKg !== null &&
      type.grossWeightKg > destination.maxVehicleGrossWeightKg
    ) {
      reasons.push(
        `peso bruto ${type.grossWeightKg} kg supera el máximo del destino (${destination.maxVehicleGrossWeightKg} kg)`,
      );
    }
    if (destination.allowedVehicleTypeIds && !destination.allowedVehicleTypeIds.includes(type.id)) {
      reasons.push('tipo de vehículo no permitido en el destino');
    }
  }
  for (const zone of zonesAtPoint) {
    for (const rule of zone.rules) {
      if (ruleAlwaysActive(rule) && ruleRestricts(rule, type)) {
        reasons.push(`zona «${zone.name}»: ${rule.description}`);
      }
    }
  }
  return reasons;
}

/** Time intervals of the day during which this vehicle type may not operate at the point. */
export function timeBans(type: VehicleType, zonesAtPoint: Zone[], dayOfWeek: number): TimeWindow[] {
  const bans: TimeWindow[] = [];
  for (const zone of zonesAtPoint) {
    for (const rule of zone.rules) {
      if (!ruleAlwaysActive(rule) && ruleRestricts(rule, type)) {
        bans.push(...ruleActiveWindows(rule, dayOfWeek));
      }
    }
  }
  return bans;
}
