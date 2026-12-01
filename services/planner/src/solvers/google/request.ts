// Google Route Optimization API v1 — request builder (REST JSON, camelCase).
// Field semantics follow the official proto (google.maps.routeoptimization.v1):
// custom matrices per truck type via `vehicleStartTag`, tags instead of locations,
// int64 load amounts as strings, Durations as "123s", Timestamps RFC 3339.
// These types never leave the google/ folder.
import type { ObjectiveProfile, PlanningProblem, Shipment, TimeWindow } from '../../domain';
import { incompatibilityClasses, toRfc3339 } from '../common';

/** One solver vehicle: a physical truck (single call) or one trip of it (virtual vehicles). */
export interface VehicleSlot {
  vehicleId: string;
  label: string;
  earliestStartS: number;
  latestEndS: number;
  softEndS: number;
  fixedCost: number;
  lunch: { earliestStartS: number; latestStartS: number; durationS: number } | null;
}

export interface BuildOptions {
  slots: VehicleSlot[];
  shipmentIds: string[];
  /** Virtual-vehicle modelling: forbid going back to a pickup after a delivery (one trip). */
  singleTripPerVehicle: boolean;
  label: string;
}

interface GTimeWindow {
  startTime?: string;
  endTime?: string;
  softEndTime?: string;
  costPerHourAfterSoftEndTime?: number;
}
type GLoad = Record<string, { amount: string }>;

export interface GoogleRequest {
  label: string;
  timeout: string;
  model: {
    globalStartTime: string;
    globalEndTime: string;
    shipments: {
      label: string;
      pickups: { tags: string[]; timeWindows: GTimeWindow[]; duration: string }[];
      deliveries: { tags: string[]; timeWindows: GTimeWindow[]; duration: string }[];
      loadDemands: GLoad;
      allowedVehicleIndices: number[];
      penaltyCost: number;
      shipmentType?: string;
    }[];
    vehicles: {
      label: string;
      startTags: string[];
      endTags: string[];
      startTimeWindows: GTimeWindow[];
      endTimeWindows: GTimeWindow[];
      loadLimits: Record<string, { maxLoad: string }>;
      fixedCost: number;
      costPerKilometer: number;
      costPerHour?: number;
      breakRule?: {
        breakRequests: {
          earliestStartTime: string;
          latestStartTime: string;
          minDuration: string;
        }[];
      };
    }[];
    durationDistanceMatrixSrcTags: string[];
    durationDistanceMatrixDstTags: string[];
    durationDistanceMatrices: {
      vehicleStartTag: string;
      rows: { durations: string[]; meters: number[] }[];
    }[];
    transitionAttributes: {
      srcTag?: string;
      excludedSrcTag?: string;
      dstTag: string;
      delay?: string;
      cost?: number;
    }[];
    shipmentTypeIncompatibilities: { types: string[]; incompatibilityMode: string }[];
  };
}

export const LOAD_WEIGHT = 'weight_kg';
export const LOAD_VOLUME = 'volume_dm3';
export const LOAD_DELIVERIES = 'deliveries';

export const locTag = (locationId: string) => `L:${locationId}`;
export const siteTag = (locationId: string) => `S:${locationId}`;
export const matrixTag = (profileId: string) => `M:${profileId}`;
const PICKUP_TAG = 'K:pickup';
const DELIVERY_TAG = 'K:delivery';

const dur = (s: number) => `${Math.max(0, Math.round(s))}s`;

export function buildGoogleRequest(
  problem: PlanningProblem,
  profile: ObjectiveProfile,
  opts: BuildOptions,
): GoogleRequest {
  const ts = (s: number) => toRfc3339(problem, s);
  const windows = (ws: TimeWindow[]): GTimeWindow[] =>
    ws.map((w) => ({ startTime: ts(w.startS), endTime: ts(w.endS) }));
  const vehicleById = new Map(problem.vehicles.map((v) => [v.id, v]));
  const typeById = new Map(problem.vehicleTypes.map((t) => [t.id, t]));
  const shipmentById = new Map(problem.shipments.map((s) => [s.id, s]));
  const { classOf, conflictingPairs } = incompatibilityClasses(problem);

  const slotIndexesByVehicle = new Map<string, number[]>();
  opts.slots.forEach((slot, i) => {
    slotIndexesByVehicle.set(slot.vehicleId, [
      ...(slotIndexesByVehicle.get(slot.vehicleId) ?? []),
      i,
    ]);
  });

  const shipments = opts.shipmentIds.map((id) => {
    const s: Shipment = shipmentById.get(id)!;
    const cls = classOf.get(id) ?? null;
    return {
      label: s.id,
      pickups: [
        {
          tags: [locTag(s.pickupLocationId), siteTag(s.pickupLocationId), PICKUP_TAG],
          timeWindows: windows(s.pickupTimeWindows),
          duration: '0s',
        },
      ],
      deliveries: [
        {
          tags: [locTag(s.deliveryLocationId), DELIVERY_TAG],
          timeWindows: windows(s.deliveryTimeWindows),
          duration: dur(s.deliveryDurationS),
        },
      ],
      loadDemands: {
        [LOAD_WEIGHT]: { amount: String(Math.ceil(s.weightKg)) },
        [LOAD_VOLUME]: { amount: String(Math.ceil(s.volumeM3 * 1000)) },
        [LOAD_DELIVERIES]: { amount: '1' },
      },
      allowedVehicleIndices: s.allowedVehicleIds.flatMap((v) => slotIndexesByVehicle.get(v) ?? []),
      penaltyCost: s.unservedPenalty * profile.unservedPenaltyMultiplier,
      ...(cls ? { shipmentType: cls } : {}),
    };
  });

  const usedProfiles = new Set<string>();
  const vehicles = opts.slots.map((slot) => {
    const v = vehicleById.get(slot.vehicleId)!;
    const type = typeById.get(v.vehicleTypeId)!;
    usedProfiles.add(type.matrixProfileId);
    const end: GTimeWindow =
      v.costs.overtimePerHour > 0 && slot.softEndS < slot.latestEndS
        ? {
            endTime: ts(slot.latestEndS),
            softEndTime: ts(slot.softEndS),
            costPerHourAfterSoftEndTime: v.costs.overtimePerHour,
          }
        : { endTime: ts(slot.latestEndS) };
    return {
      label: slot.label,
      startTags: [locTag(v.homeLocationId), matrixTag(type.matrixProfileId)],
      endTags: [locTag(v.homeLocationId)],
      startTimeWindows: [{ startTime: ts(slot.earliestStartS), endTime: ts(slot.latestEndS) }],
      endTimeWindows: [end],
      loadLimits: {
        [LOAD_WEIGHT]: {
          maxLoad: String(
            Math.floor((type.payloadKg * problem.rules.maxWeightUtilizationPct) / 100),
          ),
        },
        [LOAD_VOLUME]: {
          maxLoad: String(
            Math.floor((type.volumeM3 * 1000 * problem.rules.maxVolumeUtilizationPct) / 100),
          ),
        },
        [LOAD_DELIVERIES]: { maxLoad: String(problem.rules.maxDeliveryStopsPerTrip) },
      },
      fixedCost: slot.fixedCost,
      costPerKilometer: v.costs.perKm,
      ...(v.costs.perHour > 0 ? { costPerHour: v.costs.perHour } : {}),
      ...(slot.lunch
        ? {
            breakRule: {
              breakRequests: [
                {
                  earliestStartTime: ts(slot.lunch.earliestStartS),
                  latestStartTime: ts(slot.lunch.latestStartS),
                  minDuration: dur(slot.lunch.durationS),
                },
              ],
            },
          }
        : {}),
    };
  });

  const locationIds = problem.locations.map((l) => l.id);
  const matrices = problem.matrices
    .filter((m) => usedProfiles.has(m.profileId))
    .map((m) => {
      const index = new Map(m.locationIds.map((id, i) => [id, i]));
      return {
        vehicleStartTag: matrixTag(m.profileId),
        rows: locationIds.map((from) => {
          const i = index.get(from)!;
          return {
            durations: locationIds.map((to) => dur(m.durationsS[i]![index.get(to)!]!)),
            meters: locationIds.map((to) => Math.round(m.distancesM[i]![index.get(to)!]!)),
          };
        }),
      };
    });

  // Loading once per stay at a site: delay when arriving at a site from anywhere else.
  const transitionAttributes: GoogleRequest['model']['transitionAttributes'] = problem.sites.map(
    (site) => ({
      excludedSrcTag: siteTag(site.locationId),
      dstTag: siteTag(site.locationId),
      delay: dur(site.loadingTimeS),
    }),
  );
  if (opts.singleTripPerVehicle) {
    // No hard "forbid" exists for transitions; a cost above all penalties makes it never worth it.
    const totalPenalty = shipments.reduce((sum, s) => sum + s.penaltyCost, 0);
    transitionAttributes.push({
      srcTag: DELIVERY_TAG,
      dstTag: PICKUP_TAG,
      cost: 10 * totalPenalty + 1_000_000,
    });
  }

  return {
    label: opts.label,
    timeout: dur(problem.solverTimeoutS),
    model: {
      globalStartTime: ts(0),
      globalEndTime: ts(86_400),
      shipments,
      vehicles,
      durationDistanceMatrixSrcTags: locationIds.map(locTag),
      durationDistanceMatrixDstTags: locationIds.map(locTag),
      durationDistanceMatrices: matrices,
      transitionAttributes,
      shipmentTypeIncompatibilities: conflictingPairs.map(([a, b]) => ({
        types: [a, b],
        incompatibilityMode: 'NOT_IN_SAME_VEHICLE_SIMULTANEOUSLY',
      })),
    },
  };
}
