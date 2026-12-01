import { localDateSchema, timeOfDaySchema, timeZoneSchema, z } from '@li/shared';

// Business-shaped input for the H0b benchmark. It mirrors the future tables (sites,
// destinations, zones, zone_rules, vehicle_types, vehicles, cost_profiles, products,
// freight_requests) so the same preprocessing can later read from the database.

const id = z.string().min(1);
const point = z.object({ lat: z.number(), lng: z.number() });
const hhmmWindow = z.object({ start: timeOfDaySchema, end: timeOfDaySchema });

export const scenarioSchema = z.object({
  meta: z.object({
    id,
    title: z.string(),
    syntheticDataNotice: z.string().min(1),
    regionCode: id,
    operatingDate: localDateSchema,
    timeZone: timeZoneSchema,
    currency: z.string().regex(/^[A-Z]{3}$/),
  }),
  /** Snapshot of `settings` values used (keys = setting_definitions.key). */
  settings: z.record(z.string(), z.union([z.number(), z.string(), z.boolean()])),
  /** H0b-only parameters not yet defined in the spec (to become settings if adopted). */
  benchmarkParameters: z.object({
    penaltyMultiplierOverdueOrToday: z.number().positive(),
    penaltyExtraPerOverdueDay: z.number().min(0),
    penaltyMultiplierTomorrow: z.number().positive(),
    penaltyMultiplierLater: z.number().positive(),
    approximateMatrix: z.object({
      circuityFactor: z.number().min(1),
      shortLegKm: z.number().positive(),
      shortLegSpeedKmh: z.number().positive(),
      longLegSpeedKmh: z.number().positive(),
    }),
  }),
  organizations: z.array(z.object({ id, name: z.string() })),
  sites: z.array(
    z.object({
      id,
      name: z.string(),
      organizationId: id.nullable(),
      point,
      hasForklift: z.boolean(),
      isActive: z.boolean(),
      loadingHours: z.array(hhmmWindow).min(1),
    }),
  ),
  destinations: z.array(
    z.object({
      id,
      name: z.string(),
      kind: z.enum(['obra', 'tienda', 'distribuidora', 'bodega']),
      point,
      hasForklift: z.boolean(),
      maxVehicleLengthM: z.number().positive().nullable(),
      maxVehicleGrossWeightKg: z.number().positive().nullable(),
      receptionWindows: z.array(hhmmWindow).min(1),
      notes: z.string().optional(),
    }),
  ),
  zones: z.array(
    z.object({
      id,
      name: z.string(),
      polygon: z.array(point).min(3),
      rules: z.array(
        z.object({
          id,
          description: z.string(),
          maxGrossWeightKg: z.number().positive().nullable(),
          maxLengthM: z.number().positive().nullable(),
          forbiddenVehicleTypeIds: z.array(id),
          allowedVehicleTypeIds: z.array(id).nullable(),
          activeWindows: z.array(
            z.object({
              daysOfWeek: z.array(z.number().int().min(1).max(7)).min(1),
              start: timeOfDaySchema,
              end: timeOfDaySchema,
            }),
          ),
        }),
      ),
    }),
  ),
  vehicleTypes: z.array(
    z.object({
      id,
      name: z.string(),
      bodyType: z.string(),
      payloadKg: z.number().positive(),
      bedLengthM: z.number().positive(),
      bedWidthM: z.number().positive(),
      maxLoadHeightM: z.number().positive(),
      volumeM3: z.number().positive(),
      overallLengthM: z.number().positive(),
      widthM: z.number().positive(),
      heightM: z.number().positive(),
      grossWeightKg: z.number().positive(),
      axleCount: z.number().int().positive(),
      isArticulated: z.boolean(),
      costProfile: z.object({
        fixedPerDay: z.number().min(0),
        perKm: z.number().min(0),
        perHour: z.number().min(0),
        overtimePerHour: z.number().min(0),
        notes: z.string(),
      }),
    }),
  ),
  vehicles: z.array(z.object({ id, plate: z.string(), vehicleTypeId: id, homeSiteId: id })),
  categories: z.array(z.object({ id, name: z.string() })),
  incompatibleCategoryPairs: z.array(
    z.object({ categories: z.tuple([id, id]), reason: z.string() }),
  ),
  products: z.array(
    z.object({
      sku: id,
      organizationId: id,
      categoryId: id,
      name: z.string(),
      unitWeightKg: z.number().positive(),
      unitVolumeM3: z.number().positive(),
    }),
  ),
  requests: z.array(
    z.object({
      externalId: id,
      organizationId: id,
      originSiteId: id,
      destinationId: id,
      promisedDate: localDateSchema,
      window: hhmmWindow.nullable(),
      lines: z.array(z.object({ sku: id, quantity: z.number().int().positive() })).min(1),
    }),
  ),
});

export type Scenario = z.infer<typeof scenarioSchema>;
