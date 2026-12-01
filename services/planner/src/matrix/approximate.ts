import type { Location, TravelMatrix, VehicleType, Zone } from '../domain';
import { haversineM } from '../geo/geo';

export interface MatrixProvider {
  /** One matrix per vehicle type profile, covering every location (row/col order = locations). */
  buildMatrices(input: {
    locations: Location[];
    vehicleTypes: VehicleType[];
    zones: Zone[];
    dayOfWeek: number;
  }): Promise<TravelMatrix[]>;
}

export interface ApproximateMatrixParams {
  circuityFactor: number;
  shortLegKm: number;
  shortLegSpeedKmh: number;
  longLegSpeedKmh: number;
}

/** Straight-line distance × circuity, speed by leg length. */
export function approximateLeg(
  a: Location,
  b: Location,
  p: ApproximateMatrixParams,
): { distanceM: number; durationS: number } {
  if (a.id === b.id) return { distanceM: 0, durationS: 0 };
  const distanceM = Math.round(haversineM(a.point, b.point) * p.circuityFactor);
  const km = distanceM / 1000;
  const speed = km <= p.shortLegKm ? p.shortLegSpeedKmh : p.longLegSpeedKmh;
  return { distanceM, durationS: Math.round((km / speed) * 3600) };
}

/**
 * DEVELOPMENT ONLY. Approximate matrix so the pipeline and validator can run without a HERE
 * account. It ignores roads, truck restrictions and zone avoidance; never use it for decisions.
 */
export function approximateMatrixProvider(params: ApproximateMatrixParams): MatrixProvider {
  return {
    buildMatrices({ locations, vehicleTypes }) {
      const durationsS = locations.map((a) =>
        locations.map((b) => approximateLeg(a, b, params).durationS),
      );
      const distancesM = locations.map((a) =>
        locations.map((b) => approximateLeg(a, b, params).distanceM),
      );
      const profiles = [...new Set(vehicleTypes.map((t) => t.matrixProfileId))];
      return Promise.resolve(
        profiles.map((profileId) => ({
          profileId,
          source: 'approximate_dev' as const,
          locationIds: locations.map((l) => l.id),
          durationsS,
          distancesM,
        })),
      );
    },
  };
}
