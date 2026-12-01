import type { PlanningProblem } from './problem';

/**
 * Referential checks Zod cannot express (ids that must exist, square matrices covering every
 * location). Returns Spanish messages; an empty list means the problem is consistent.
 */
export function problemIntegrityErrors(problem: PlanningProblem): string[] {
  const errors: string[] = [];
  const locationIds = new Set(problem.locations.map((l) => l.id));
  const typeIds = new Set(problem.vehicleTypes.map((t) => t.id));
  const vehicleIds = new Set(problem.vehicles.map((v) => v.id));
  const categoryIds = new Set(problem.categories.map((c) => c.id));
  const siteIds = new Set(problem.sites.map((s) => s.locationId));
  const destinationIds = new Set(problem.destinations.map((d) => d.locationId));

  const unique = (label: string, ids: string[]) => {
    if (new Set(ids).size !== ids.length) errors.push(`Identificadores repetidos en ${label}.`);
  };
  unique(
    'ubicaciones',
    problem.locations.map((l) => l.id),
  );
  unique(
    'vehículos',
    problem.vehicles.map((v) => v.id),
  );
  unique(
    'envíos',
    problem.shipments.map((s) => s.id),
  );

  for (const id of [...siteIds, ...destinationIds]) {
    if (!locationIds.has(id)) errors.push(`Ubicación inexistente: ${id}.`);
  }
  for (const v of problem.vehicles) {
    if (!typeIds.has(v.vehicleTypeId)) errors.push(`Vehículo ${v.id}: tipo inexistente.`);
    if (!siteIds.has(v.homeLocationId)) errors.push(`Vehículo ${v.id}: su base no es un sitio.`);
  }
  for (const s of problem.shipments) {
    if (!siteIds.has(s.pickupLocationId)) errors.push(`Envío ${s.id}: origen no es un sitio.`);
    if (!destinationIds.has(s.deliveryLocationId))
      errors.push(`Envío ${s.id}: destino inexistente.`);
    for (const v of s.allowedVehicleIds) {
      if (!vehicleIds.has(v)) errors.push(`Envío ${s.id}: vehículo permitido inexistente ${v}.`);
    }
    for (const c of s.categoryIds) {
      if (!categoryIds.has(c)) errors.push(`Envío ${s.id}: categoría inexistente ${c}.`);
    }
  }
  for (const [a, b] of problem.incompatibleCategoryPairs) {
    if (!categoryIds.has(a) || !categoryIds.has(b)) {
      errors.push(`Par incompatible con categoría inexistente: ${a}/${b}.`);
    }
  }

  const matrixByProfile = new Map(problem.matrices.map((m) => [m.profileId, m]));
  for (const t of problem.vehicleTypes) {
    const m = matrixByProfile.get(t.matrixProfileId);
    if (!m) {
      errors.push(`Tipo ${t.id}: no hay matriz para el perfil ${t.matrixProfileId}.`);
      continue;
    }
    const covered = new Set(m.locationIds);
    for (const id of locationIds) {
      if (!covered.has(id)) errors.push(`Matriz ${m.profileId}: falta la ubicación ${id}.`);
    }
  }
  for (const m of problem.matrices) {
    const n = m.locationIds.length;
    const square = (rows: number[][]) => rows.length === n && rows.every((r) => r.length === n);
    if (!square(m.durationsS) || !square(m.distancesM)) {
      errors.push(`Matriz ${m.profileId}: no es cuadrada de ${n}×${n}.`);
    }
  }
  return errors;
}
