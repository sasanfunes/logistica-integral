import { localDateSchema, timeZoneSchema, z } from '@li/shared';

// Neutral planning model (SPEC §6.1). Provider types (Google, HERE) never leave their adapter.
// Units: kg, m³, m, s. Times are integer seconds since `timeOrigin` (local midnight of the
// operating date in the region's time zone). Money is a plain number in the problem currency:
// solvers work with doubles; amounts are rounded to numeric(14,2) when persisted.

const id = z.string().min(1);
export const secondsSchema = z.number().int().min(0);
const nonNegative = z.number().min(0);
const positive = z.number().positive();

export const timeWindowSchema = z
  .object({ startS: secondsSchema, endS: secondsSchema })
  .refine((w) => w.endS >= w.startS, { message: 'La ventana de tiempo termina antes de empezar.' });
export type TimeWindow = z.infer<typeof timeWindowSchema>;

export const geoPointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
export type GeoPoint = z.infer<typeof geoPointSchema>;

export const locationSchema = z.object({
  id,
  name: z.string().min(1),
  kind: z.enum(['site', 'destination']),
  point: geoPointSchema,
});
export type Location = z.infer<typeof locationSchema>;

/** Origin/base (factory, branch, CEDIS). Loading time applies once per truck load. */
export const siteSchema = z.object({
  locationId: id,
  hasForklift: z.boolean(),
  loadingTimeS: secondsSchema,
  loadingHours: z.array(timeWindowSchema).min(1),
});
export type Site = z.infer<typeof siteSchema>;

/** Delivery point restrictions (SPEC §4.2). `null` = no restriction. */
export const destinationSchema = z.object({
  locationId: id,
  hasForklift: z.boolean(),
  maxVehicleLengthM: positive.nullable(),
  maxVehicleGrossWeightKg: positive.nullable(),
  allowedVehicleTypeIds: z.array(id).nullable(),
});
export type Destination = z.infer<typeof destinationSchema>;

export const vehicleTypeSchema = z.object({
  id,
  name: z.string().min(1),
  bodyType: z.string().min(1),
  payloadKg: positive,
  volumeM3: positive,
  overallLengthM: positive,
  widthM: positive,
  heightM: positive,
  grossWeightKg: positive,
  axleCount: z.number().int().positive(),
  isArticulated: z.boolean(),
  /** Which travel matrix applies (matrices differ by truck because of zone avoidance). */
  matrixProfileId: id,
});
export type VehicleType = z.infer<typeof vehicleTypeSchema>;

/** Costs translated from cost_profiles (SPEC §6.3.7). */
export const vehicleCostsSchema = z.object({
  fixedPerDay: nonNegative,
  perKm: nonNegative,
  perHour: nonNegative,
  overtimePerHour: nonNegative,
});
export type VehicleCosts = z.infer<typeof vehicleCostsSchema>;

export const lunchBreakSchema = z
  .object({ durationS: secondsSchema, earliestStartS: secondsSchema, latestStartS: secondsSchema })
  .refine((b) => b.latestStartS >= b.earliestStartS, {
    message: 'La ventana de comida termina antes de empezar.',
  });

/** A physical truck for the operating day. Starts and ends at its home site (D-009). */
export const vehicleSchema = z.object({
  id,
  label: z.string().min(1),
  vehicleTypeId: id,
  homeLocationId: id,
  shift: timeWindowSchema,
  maxOvertimeS: secondsSchema,
  lunchBreak: lunchBreakSchema.nullable(),
  costs: vehicleCostsSchema,
});
export type Vehicle = z.infer<typeof vehicleSchema>;

/** One unit of demand to move (a freight request or a split part of it). */
export const shipmentSchema = z.object({
  id,
  requestId: id,
  organizationId: id,
  label: z.string().min(1),
  pickupLocationId: id,
  pickupTimeWindows: z.array(timeWindowSchema).min(1),
  deliveryLocationId: id,
  deliveryTimeWindows: z.array(timeWindowSchema).min(1),
  deliveryDurationS: secondsSchema,
  weightKg: positive,
  volumeM3: positive,
  categoryIds: z.array(id).min(1),
  /** Output of preprocessing (destination + zone rules); the validator re-checks access itself. */
  allowedVehicleIds: z.array(id).min(1),
  /** Cost of NOT serving it in this plan (urgency of the promised date, SPEC §6.3.6). */
  unservedPenalty: nonNegative,
  promisedDate: localDateSchema,
});
export type Shipment = z.infer<typeof shipmentSchema>;

export const zoneActiveWindowSchema = z.object({
  /** ISO weekday numbers: 1 = Monday … 7 = Sunday. */
  daysOfWeek: z.array(z.number().int().min(1).max(7)).min(1),
  startS: secondsSchema,
  endS: secondsSchema,
});

/** Restriction inside a zone (SPEC §4.2 zone_rules). Without active windows it always applies. */
export const zoneRuleSchema = z.object({
  id,
  description: z.string(),
  maxGrossWeightKg: positive.nullable(),
  maxLengthM: positive.nullable(),
  forbiddenVehicleTypeIds: z.array(id),
  allowedVehicleTypeIds: z.array(id).nullable(),
  activeWindows: z.array(zoneActiveWindowSchema),
});
export type ZoneRule = z.infer<typeof zoneRuleSchema>;

export const zoneSchema = z.object({
  id,
  name: z.string().min(1),
  /** Outer ring, counter-clockwise or clockwise; first point need not repeat. */
  polygon: z.array(geoPointSchema).min(3),
  rules: z.array(zoneRuleSchema).min(1),
});
export type Zone = z.infer<typeof zoneSchema>;

export const travelMatrixSchema = z.object({
  profileId: id,
  source: z.enum(['here_matrix_v8', 'approximate_dev']),
  locationIds: z.array(id).min(1),
  /** durationsS[i][j] = travel time from locationIds[i] to locationIds[j]. */
  durationsS: z.array(z.array(nonNegative)),
  distancesM: z.array(z.array(nonNegative)),
});
export type TravelMatrix = z.infer<typeof travelMatrixSchema>;

/** Hard business rules the plan must satisfy (values come from `settings`, SPEC §7). */
export const planningRulesSchema = z.object({
  maxWeightUtilizationPct: z.number().min(1).max(100),
  maxVolumeUtilizationPct: z.number().min(1).max(100),
  maxDeliveryStopsPerTrip: z.number().int().min(1),
  maxDetourPct: nonNegative,
  maxDetourM: nonNegative,
  unloadingFixedS: secondsSchema,
  unloadingPerTonneManualS: secondsSchema,
  unloadingPerTonneForkliftS: secondsSchema,
});
export type PlanningRules = z.infer<typeof planningRulesSchema>;

export const planningProblemSchema = z.object({
  id,
  kind: z.enum(['daily', 'replan']),
  regionCode: id,
  operatingDate: localDateSchema,
  /** ISO weekday of the operating date (1 = Monday). */
  dayOfWeek: z.number().int().min(1).max(7),
  timeZone: timeZoneSchema,
  timeOrigin: z.iso.datetime({ offset: true }),
  currency: z.string().regex(/^[A-Z]{3}$/),
  locations: z.array(locationSchema).min(1),
  sites: z.array(siteSchema).min(1),
  destinations: z.array(destinationSchema),
  vehicleTypes: z.array(vehicleTypeSchema).min(1),
  vehicles: z.array(vehicleSchema).min(1),
  shipments: z.array(shipmentSchema),
  categories: z.array(z.object({ id, name: z.string().min(1) })),
  incompatibleCategoryPairs: z.array(z.tuple([id, id])),
  zones: z.array(zoneSchema),
  matrices: z.array(travelMatrixSchema).min(1),
  rules: planningRulesSchema,
  solverTimeoutS: z.number().int().positive(),
});
export type PlanningProblem = z.infer<typeof planningProblemSchema>;
