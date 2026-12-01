import type { PlanningProblem, Shipment } from '../domain';

// Helpers shared by adapters. Nothing here is provider-specific.

/** Seconds since the problem's time origin → RFC 3339 UTC without fractional seconds. */
export function toRfc3339(problem: PlanningProblem, seconds: number): string {
  const ms = Date.parse(problem.timeOrigin) + seconds * 1000;
  return new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/** RFC 3339 instant → seconds since the problem's time origin (rounded). */
export function fromRfc3339(problem: PlanningProblem, instant: string): number {
  return Math.round((Date.parse(instant) - Date.parse(problem.timeOrigin)) / 1000);
}

/** "123s" / "1.5s" protobuf Duration → seconds. */
export function parseDurationS(value: string | undefined): number {
  if (!value) return 0;
  const m = /^(-?\d+(?:\.\d+)?)s$/.exec(value);
  if (!m) throw new Error(`Duración inválida: ${value}`);
  return Number(m[1]);
}

/**
 * Incompatibility classes. Each shipment gets a class = the sorted set of its categories
 * that take part in some incompatible pair (or null). Two classes conflict when any
 * category of one is incompatible with any category of the other.
 */
export function incompatibilityClasses(problem: PlanningProblem): {
  classOf: Map<string, string | null>;
  conflictingPairs: [string, string][];
} {
  const incompatible = new Set(
    problem.incompatibleCategoryPairs.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]),
  );
  const involved = new Set(problem.incompatibleCategoryPairs.flat());
  const classOf = new Map<string, string | null>();
  const members = new Map<string, string[]>();
  for (const s of problem.shipments) {
    const cats = s.categoryIds.filter((c) => involved.has(c)).sort();
    const cls = cats.length > 0 ? cats.join('+') : null;
    classOf.set(s.id, cls);
    if (cls) members.set(cls, cats);
  }
  const classes = [...members.keys()].sort();
  const conflictingPairs: [string, string][] = [];
  for (let i = 0; i < classes.length; i++) {
    for (let j = i + 1; j < classes.length; j++) {
      const a = members.get(classes[i]!)!;
      const b = members.get(classes[j]!)!;
      if (a.some((x) => b.some((y) => incompatible.has(`${x}|${y}`)))) {
        conflictingPairs.push([classes[i]!, classes[j]!]);
      }
    }
  }
  return { classOf, conflictingPairs };
}

/** A shipment whose own categories are mutually incompatible must be split before solving. */
export function selfIncompatible(problem: PlanningProblem, s: Shipment): boolean {
  const pairs = new Set(problem.incompatibleCategoryPairs.map(([a, b]) => `${a}|${b}`));
  return s.categoryIds.some((a) => s.categoryIds.some((b) => pairs.has(`${a}|${b}`)));
}

/** Spanish explanation for unassigned shipments (shown to the planner). */
export const UNASSIGNED_REASON_ES: Record<string, string> = {
  NO_VEHICLE: 'No hay vehículo disponible.',
  DEMAND_EXCEEDS_VEHICLE_CAPACITY: 'La carga excede la capacidad de los vehículos permitidos.',
  CANNOT_BE_PERFORMED_WITHIN_VEHICLE_TIME_WINDOWS:
    'No cabe en la jornada ni en las ventanas de entrega.',
  CANNOT_BE_PERFORMED_WITHIN_VEHICLE_DURATION_LIMIT: 'No cabe en la duración máxima de la jornada.',
  CANNOT_BE_PERFORMED_WITHIN_VEHICLE_DISTANCE_LIMIT: 'Excede la distancia máxima del vehículo.',
  VEHICLE_NOT_ALLOWED: 'Ningún vehículo permitido puede atenderlo.',
  CAPACITY_CONSTRAINT: 'La carga excede la capacidad disponible.',
  TIME_WINDOW_CONSTRAINT: 'No cabe en las ventanas de entrega.',
  SHIFT_TIME_CONSTRAINT: 'No cabe en la jornada.',
  SKILL_CONSTRAINT: 'Ningún vehículo permitido puede atenderlo.',
  MIXING_RESTRICTION_CONSTRAINT: 'Restricción de carga incompatible.',
  MAX_STOPS_CONSTRAINT: 'Excede el máximo de entregas por viaje.',
  REACHABLE_CONSTRAINT: 'Destino inalcanzable para los vehículos permitidos.',
  NOT_WORTH_SERVING: 'El motor decidió no atenderlo hoy (costo mayor que la penalización).',
};

export function reasonEs(code: string): string {
  return UNASSIGNED_REASON_ES[code] ?? `Motivo del motor: ${code}.`;
}
