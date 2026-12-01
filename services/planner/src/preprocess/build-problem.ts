import { addLocalDays, timeOfDayToSeconds, zonedToUtc } from '@li/shared';
import type { Scenario } from '../benchmark/scenario-schema';
import {
  type Destination,
  type Location,
  type PlanningProblem,
  planningProblemSchema,
  type Shipment,
  type Site,
  type TimeWindow,
  type Vehicle,
  type VehicleType,
  type Zone,
} from '../domain';
import { problemIntegrityErrors } from '../domain/integrity';
import { approximateLeg, type MatrixProvider } from '../matrix/approximate';
import { permanentAccessViolations, timeBans, zonesContaining } from './access';
import {
  intersectWindows,
  normalizeWindows,
  subtractWindows,
  totalWindowSeconds,
  windowsEqual,
} from './windows';

/** Something the planner could not plan and why (shown in the pending tray). */
export interface PreprocessIssue {
  requestId: string;
  code:
    | 'outside_horizon'
    | 'inactive_origin'
    | 'unknown_product'
    | 'no_vehicle_can_access'
    | 'exceeds_largest_allowed_vehicle'
    | 'no_feasible_window';
  message: string;
}

export interface BuildResult {
  problem: PlanningProblem;
  issues: PreprocessIssue[];
}

const hhmm = (w: { start: string; end: string }): TimeWindow => ({
  startS: timeOfDayToSeconds(w.start),
  endS: timeOfDayToSeconds(w.end),
});

/** ISO weekday (1 = Monday … 7 = Sunday) of a local date. */
export function isoDayOfWeek(localDate: string): number {
  const [y, m, d] = localDate.split('-').map(Number) as [number, number, number];
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return day === 0 ? 7 : day;
}

function daysBetween(fromDate: string, toDate: string): number {
  const toUtc = (s: string) => {
    const [y, m, d] = s.split('-').map(Number) as [number, number, number];
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUtc(toDate) - toUtc(fromDate)) / 86_400_000);
}

/**
 * Preprocessing (SPEC §6.3) of a business-shaped scenario into a neutral PlanningProblem:
 * horizon filter, weight/volume from the product catalog, allowed vehicles per shipment
 * (destination + zone rules, including time bans against the delivery window), service
 * times, unserved penalties by urgency, and travel matrices per vehicle type.
 */
export async function buildProblemFromScenario(
  scenario: Scenario,
  matrixProvider: MatrixProvider,
): Promise<BuildResult> {
  const { meta, settings, benchmarkParameters: bp } = scenario;
  const issues: PreprocessIssue[] = [];

  const num = (key: string): number => {
    const v = settings[key];
    if (typeof v !== 'number')
      throw new Error(`Parámetro numérico faltante en el escenario: ${key}`);
    return v;
  };
  const time = (key: string): number => {
    const v = settings[key];
    if (typeof v !== 'string')
      throw new Error(`Parámetro de hora faltante en el escenario: ${key}`);
    return timeOfDayToSeconds(v);
  };

  const dayOfWeek = isoDayOfWeek(meta.operatingDate);
  const shift: TimeWindow = { startS: time('shift.start_time'), endS: time('shift.end_time') };
  const maxOvertimeS = num('shift.max_overtime_s');
  const workableDay: TimeWindow = { startS: shift.startS, endS: shift.endS + maxOvertimeS };
  const lunchDurationS = num('shift.lunch_duration_s');
  const maxWeightPct = num('capacity.max_weight_utilization_pct');
  const maxVolumePct = num('capacity.max_volume_utilization_pct');

  // ---- locations, sites, destinations, zones ----
  const activeSites = scenario.sites.filter((s) => s.isActive);
  const locations: Location[] = [
    ...activeSites.map((s) => ({ id: s.id, name: s.name, kind: 'site' as const, point: s.point })),
    ...scenario.destinations.map((d) => ({
      id: d.id,
      name: d.name,
      kind: 'destination' as const,
      point: d.point,
    })),
  ];
  const locationById = new Map(locations.map((l) => [l.id, l]));
  const sites: Site[] = activeSites.map((s) => ({
    locationId: s.id,
    hasForklift: s.hasForklift,
    loadingTimeS: s.hasForklift
      ? num('service.loading_forklift_s')
      : num('service.loading_manual_s'),
    loadingHours: s.loadingHours.map(hhmm),
  }));
  const destinations: Destination[] = scenario.destinations.map((d) => ({
    locationId: d.id,
    hasForklift: d.hasForklift,
    maxVehicleLengthM: d.maxVehicleLengthM,
    maxVehicleGrossWeightKg: d.maxVehicleGrossWeightKg,
    allowedVehicleTypeIds: null,
  }));
  const destinationById = new Map(destinations.map((d) => [d.locationId, d]));
  const zones: Zone[] = scenario.zones.map((z) => ({
    id: z.id,
    name: z.name,
    polygon: z.polygon,
    rules: z.rules.map((r) => ({
      id: r.id,
      description: r.description,
      maxGrossWeightKg: r.maxGrossWeightKg,
      maxLengthM: r.maxLengthM,
      forbiddenVehicleTypeIds: r.forbiddenVehicleTypeIds,
      allowedVehicleTypeIds: r.allowedVehicleTypeIds,
      activeWindows: r.activeWindows.map((w) => ({
        daysOfWeek: w.daysOfWeek,
        startS: timeOfDayToSeconds(w.start),
        endS: timeOfDayToSeconds(w.end),
      })),
    })),
  }));

  // ---- fleet ----
  const vehicleTypes: VehicleType[] = scenario.vehicleTypes.map((t) => ({
    id: t.id,
    name: t.name,
    bodyType: t.bodyType,
    payloadKg: t.payloadKg,
    volumeM3: t.volumeM3,
    overallLengthM: t.overallLengthM,
    widthM: t.widthM,
    heightM: t.heightM,
    grossWeightKg: t.grossWeightKg,
    axleCount: t.axleCount,
    isArticulated: t.isArticulated,
    matrixProfileId: `mx_${t.id}`,
  }));
  const costById = new Map(scenario.vehicleTypes.map((t) => [t.id, t.costProfile]));
  const lunchStart = time('shift.lunch_window_start');
  const lunchEnd = time('shift.lunch_window_end');
  const vehicles: Vehicle[] = scenario.vehicles
    .filter((v) => locationById.has(v.homeSiteId))
    .map((v) => {
      const c = costById.get(v.vehicleTypeId);
      if (!c) throw new Error(`Tipo de vehículo inexistente: ${v.vehicleTypeId}`);
      return {
        id: v.id,
        label: v.plate,
        vehicleTypeId: v.vehicleTypeId,
        homeLocationId: v.homeSiteId,
        shift,
        maxOvertimeS,
        lunchBreak: {
          durationS: lunchDurationS,
          earliestStartS: lunchStart,
          latestStartS: Math.max(lunchStart, lunchEnd - lunchDurationS),
        },
        costs: {
          fixedPerDay: c.fixedPerDay,
          perKm: c.perKm,
          perHour: c.perHour,
          overtimePerHour: c.overtimePerHour,
        },
      };
    });

  // ---- shipments ----
  const productBySku = new Map(scenario.products.map((p) => [p.sku, p]));
  const siteById = new Map(sites.map((s) => [s.locationId, s]));
  const horizonDays = Math.max(1, Math.floor(num('planning.horizon_s') / 86_400));
  const lastPlannableDate = addLocalDays(meta.operatingDate, horizonDays - 1);
  const shipments: Shipment[] = [];

  for (const req of scenario.requests) {
    const reqId = req.externalId;
    if (req.promisedDate > lastPlannableDate) {
      issues.push({
        requestId: reqId,
        code: 'outside_horizon',
        message: `Fecha prometida ${req.promisedDate} fuera del horizonte de planeación.`,
      });
      continue;
    }
    const site = siteById.get(req.originSiteId);
    const origin = locationById.get(req.originSiteId);
    const dest = locationById.get(req.destinationId);
    const destination = destinationById.get(req.destinationId);
    if (!site || !origin) {
      issues.push({
        requestId: reqId,
        code: 'inactive_origin',
        message: 'El origen no está habilitado.',
      });
      continue;
    }
    if (!dest || !destination) throw new Error(`Destino inexistente: ${req.destinationId}`);

    let weightKg = 0;
    let volumeM3 = 0;
    const categoryIds = new Set<string>();
    let unknown = false;
    for (const line of req.lines) {
      const p = productBySku.get(line.sku);
      if (!p || p.organizationId !== req.organizationId) {
        unknown = true;
        continue;
      }
      weightKg += p.unitWeightKg * line.quantity;
      volumeM3 += p.unitVolumeM3 * line.quantity;
      categoryIds.add(p.categoryId);
    }
    if (unknown) {
      issues.push({
        requestId: reqId,
        code: 'unknown_product',
        message: 'SKU inexistente en el catálogo.',
      });
      continue;
    }
    volumeM3 = Math.round(volumeM3 * 1000) / 1000;

    // Delivery windows: reception windows ∩ requested window ∩ workable day.
    const reception = scenario.destinations.find(
      (d) => d.id === req.destinationId,
    )!.receptionWindows;
    let baseWindows = intersectWindows(reception.map(hhmm), [workableDay]);
    if (req.window) baseWindows = intersectWindows(baseWindows, [hhmm(req.window)]);

    const destZones = zonesContaining(dest.point, zones);
    const originZones = zonesContaining(origin.point, zones);

    // Candidate vehicle types: capacity + permanent access at origin and destination.
    const accessibleTypes = vehicleTypes.filter(
      (t) =>
        permanentAccessViolations(t, destination, destZones).length === 0 &&
        permanentAccessViolations(t, undefined, originZones).length === 0,
    );
    if (accessibleTypes.length === 0) {
      issues.push({
        requestId: reqId,
        code: 'no_vehicle_can_access',
        message: 'Ningún tipo de vehículo puede llegar al destino.',
      });
      continue;
    }
    const capableTypes = accessibleTypes.filter(
      (t) =>
        weightKg <= (t.payloadKg * maxWeightPct) / 100 &&
        volumeM3 <= (t.volumeM3 * maxVolumePct) / 100,
    );
    if (capableTypes.length === 0) {
      issues.push({
        requestId: reqId,
        code: 'exceeds_largest_allowed_vehicle',
        message:
          'Excede la capacidad del vehículo más grande permitido en el destino: requiere división.',
      });
      continue;
    }

    // Time bans against the delivery window (per type). Keep a single window set valid for
    // every type kept: intersection if non-empty, else the type group with the most time.
    const windowsByType = new Map(
      capableTypes.map((t) => [
        t.id,
        subtractWindows(baseWindows, timeBans(t, destZones, dayOfWeek)),
      ]),
    );
    let keptTypes = capableTypes.filter((t) => totalWindowSeconds(windowsByType.get(t.id)!) > 0);
    let deliveryWindows = keptTypes.reduce<TimeWindow[]>(
      (acc, t) => intersectWindows(acc, windowsByType.get(t.id)!),
      baseWindows,
    );
    if (keptTypes.length > 0 && totalWindowSeconds(deliveryWindows) === 0) {
      const best = keptTypes.reduce((a, b) =>
        totalWindowSeconds(windowsByType.get(a.id)!) >= totalWindowSeconds(windowsByType.get(b.id)!)
          ? a
          : b,
      );
      keptTypes = keptTypes.filter((t) =>
        windowsEqual(windowsByType.get(t.id)!, windowsByType.get(best.id)!),
      );
      deliveryWindows = windowsByType.get(best.id)!;
    }
    if (keptTypes.length === 0 || deliveryWindows.length === 0) {
      issues.push({
        requestId: reqId,
        code: 'no_feasible_window',
        message: 'No hay ventana de entrega compatible con las restricciones de zona.',
      });
      continue;
    }
    const keptTypeIds = new Set(keptTypes.map((t) => t.id));
    const allowedVehicles = vehicles.filter((v) => keptTypeIds.has(v.vehicleTypeId));

    const perTonne = destination.hasForklift
      ? num('service.unloading_forklift_per_tonne_s')
      : num('service.unloading_manual_per_tonne_s');
    const deliveryDurationS = Math.round(
      num('service.unloading_fixed_s') + (perTonne * weightKg) / 1000,
    );

    // Unserved penalty: cost of a dedicated round trip with the cheapest allowed vehicle,
    // multiplied by urgency (overdue and due today ≫ tomorrow ≫ later; older weighs more).
    const roundTripKm = (2 * approximateLeg(origin, dest, bp.approximateMatrix).distanceM) / 1000;
    const baseCost = Math.min(
      ...allowedVehicles.map((v) => v.costs.fixedPerDay + v.costs.perKm * roundTripKm),
    );
    const daysUntil = daysBetween(meta.operatingDate, req.promisedDate);
    const multiplier =
      daysUntil <= 0
        ? bp.penaltyMultiplierOverdueOrToday +
          bp.penaltyExtraPerOverdueDay * Math.max(0, -daysUntil)
        : daysUntil === 1
          ? bp.penaltyMultiplierTomorrow
          : bp.penaltyMultiplierLater;

    shipments.push({
      id: `shp_${reqId}`,
      requestId: reqId,
      organizationId: req.organizationId,
      label: `${reqId} → ${dest.name}`,
      pickupLocationId: site.locationId,
      pickupTimeWindows: intersectWindows(site.loadingHours, [workableDay]),
      deliveryLocationId: dest.id,
      deliveryTimeWindows: normalizeWindows(deliveryWindows),
      deliveryDurationS,
      weightKg,
      volumeM3,
      categoryIds: [...categoryIds].sort(),
      allowedVehicleIds: allowedVehicles.map((v) => v.id),
      unservedPenalty: Math.round(baseCost * multiplier),
      promisedDate: req.promisedDate,
    });
  }

  const matrices = await matrixProvider.buildMatrices({
    locations,
    vehicleTypes,
    zones,
    dayOfWeek,
  });

  const problem = planningProblemSchema.parse({
    id: `${meta.id}:${meta.operatingDate}`,
    kind: 'daily',
    regionCode: meta.regionCode,
    operatingDate: meta.operatingDate,
    dayOfWeek,
    timeZone: meta.timeZone,
    timeOrigin: zonedToUtc(meta.operatingDate, '00:00', meta.timeZone).toISOString(),
    currency: meta.currency,
    locations,
    sites,
    destinations,
    vehicleTypes,
    vehicles,
    shipments,
    categories: scenario.categories,
    incompatibleCategoryPairs: scenario.incompatibleCategoryPairs.map((p) => p.categories),
    zones,
    matrices,
    rules: {
      maxWeightUtilizationPct: maxWeightPct,
      maxVolumeUtilizationPct: maxVolumePct,
      maxDeliveryStopsPerTrip: num('planning.max_delivery_stops_per_trip'),
      maxDetourPct: num('planning.max_detour_pct'),
      maxDetourM: num('planning.max_detour_m'),
      unloadingFixedS: num('service.unloading_fixed_s'),
      unloadingPerTonneManualS: num('service.unloading_manual_per_tonne_s'),
      unloadingPerTonneForkliftS: num('service.unloading_forklift_per_tonne_s'),
    },
    solverTimeoutS: num('solver.timeout_daily_s'),
  });

  const integrity = problemIntegrityErrors(problem);
  if (integrity.length > 0) throw new Error(`Problema inconsistente:\n- ${integrity.join('\n- ')}`);
  return { problem, issues };
}
