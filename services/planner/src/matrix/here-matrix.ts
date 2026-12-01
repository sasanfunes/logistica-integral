// HERE Matrix Routing API v8 — truck travel matrix per vehicle type (SPEC §6.3.4).
// Region mode (bounding box of the locations + margin, ≤ 400 km) allows truck attributes
// and avoid areas with up to 500×500 synchronous. Avoid areas = zones whose permanent rules
// forbid this truck type. Attributes beyond grossWeight/height (length, width, axles) are
// pending verification against the OpenAPI spec before being sent.
import { z } from '@li/shared';
import {
  SolverError,
  type GeoPoint,
  type Location,
  type TravelMatrix,
  type VehicleType,
  type Zone,
} from '../domain';
import { HttpTimeoutError, type HttpTransport } from '../http/transport';
import { ruleAlwaysActive, ruleRestricts } from '../preprocess/access';
import type { MatrixProvider } from './approximate';

const ENDPOINT = 'https://matrix.router.hereapi.com/v8/matrix';
const MARGIN_DEG = 0.1; // ≈ 11 km around the locations

export interface HereMatrixRequest {
  origins: GeoPoint[];
  regionDefinition: {
    type: 'boundingBox';
    north: number;
    south: number;
    east: number;
    west: number;
  };
  transportMode: 'truck';
  departureTime: string;
  matrixAttributes: ['travelTimes', 'distances'];
  vehicle: { grossWeight: number; height: number };
  avoid?: { areas: { type: 'polygon'; outer: GeoPoint[] }[] };
}

const responseSchema = z.object({
  matrix: z.object({
    numOrigins: z.number().int(),
    numDestinations: z.number().int(),
    travelTimes: z.array(z.number()),
    distances: z.array(z.number()),
    errorCodes: z.array(z.number()).optional(),
  }),
});

export function buildHereMatrixRequest(
  locations: Location[],
  type: VehicleType,
  zones: Zone[],
  departureTime: string,
): HereMatrixRequest {
  const lats = locations.map((l) => l.point.lat);
  const lngs = locations.map((l) => l.point.lng);
  const areas = zones
    .filter((z) => z.rules.some((r) => ruleAlwaysActive(r) && ruleRestricts(r, type)))
    .map((z) => ({ type: 'polygon' as const, outer: z.polygon }));
  return {
    origins: locations.map((l) => l.point),
    regionDefinition: {
      type: 'boundingBox',
      north: Math.max(...lats) + MARGIN_DEG,
      south: Math.min(...lats) - MARGIN_DEG,
      east: Math.max(...lngs) + MARGIN_DEG,
      west: Math.min(...lngs) - MARGIN_DEG,
    },
    transportMode: 'truck',
    departureTime,
    matrixAttributes: ['travelTimes', 'distances'],
    vehicle: {
      grossWeight: Math.round(type.grossWeightKg),
      height: Math.round(type.heightM * 100),
    },
    ...(areas.length > 0 ? { avoid: { areas } } : {}),
  };
}

export interface HereMatrixOptions {
  transport: HttpTransport;
  apiKey: string;
  /** RFC 3339 departure used for typical (historical) traffic, e.g. 10:00 of the operating day. */
  departureTime: string;
  timeoutMs?: number;
}

/** Real matrix provider. Pairs with errorCodes ≠ 0 are reported, never silently trusted. */
export function hereMatrixProvider(
  opts: HereMatrixOptions,
): MatrixProvider & { problems: string[] } {
  const problems: string[] = [];
  return {
    problems,
    async buildMatrices({ locations, vehicleTypes, zones }) {
      const out: TravelMatrix[] = [];
      for (const type of vehicleTypes) {
        const body = buildHereMatrixRequest(locations, type, zones, opts.departureTime);
        let res;
        try {
          res = await opts.transport.send({
            method: 'POST',
            url: `${ENDPOINT}?async=false&apiKey=${encodeURIComponent(opts.apiKey)}`,
            headers: {},
            body,
            timeoutMs: opts.timeoutMs ?? 60_000,
          });
        } catch (err) {
          if (err instanceof HttpTimeoutError)
            throw new SolverError('timeout', 'HERE Matrix no respondió a tiempo.');
          throw new SolverError('network', 'No se pudo conectar con HERE Matrix.', String(err));
        }
        if (res.status !== 200) {
          throw new SolverError(
            res.status === 401 || res.status === 403 ? 'auth' : 'provider_error',
            `HERE Matrix respondió ${res.status}.`,
            res.body,
          );
        }
        out.push(parseHereMatrix(type.matrixProfileId, locations, res.body, problems));
      }
      return out;
    },
  };
}

export function parseHereMatrix(
  profileId: string,
  locations: Location[],
  raw: unknown,
  problems: string[] = [],
): TravelMatrix {
  const { matrix } = responseSchema.parse(raw);
  const n = locations.length;
  if (matrix.numOrigins !== n || matrix.numDestinations !== n) {
    throw new SolverError(
      'invalid_response',
      `Matriz HERE de ${matrix.numOrigins}×${matrix.numDestinations}, se esperaba ${n}×${n}.`,
    );
  }
  const durationsS: number[][] = [];
  const distancesM: number[][] = [];
  for (let i = 0; i < n; i++) {
    durationsS.push([]);
    distancesM.push([]);
    for (let j = 0; j < n; j++) {
      const k = n * i + j; // row-major
      const code = matrix.errorCodes?.[k] ?? 0;
      if (code !== 0 && i !== j) {
        problems.push(`${profileId}: ${locations[i]!.id} → ${locations[j]!.id} código ${code}`);
      }
      durationsS[i]!.push(matrix.travelTimes[k]!);
      distancesM[i]!.push(matrix.distances[k]!);
    }
  }
  return {
    profileId,
    source: 'here_matrix_v8',
    locationIds: locations.map((l) => l.id),
    durationsS,
    distancesM,
  };
}
