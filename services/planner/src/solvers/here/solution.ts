// HERE Tour Planning API v3 — solution parser → neutral stops. Times come back in UTC.
import { z } from '@li/shared';
import type { PlanningProblem, RouteStop, VehicleRoute } from '../../domain';
import { fromRfc3339 } from '../common';

const activitySchema = z.object({
  jobId: z.string(),
  type: z.string(),
  time: z.object({ start: z.string(), end: z.string() }).optional(),
});
const stopSchema = z.object({
  time: z.object({ arrival: z.string(), departure: z.string() }),
  activities: z.array(activitySchema).default([]),
});
export const hereSolutionSchema = z.object({
  statistic: z.object({ cost: z.number().optional() }).optional(),
  tours: z
    .array(
      z.object({
        vehicleId: z.string(),
        typeId: z.string(),
        stops: z.array(stopSchema).default([]),
      }),
    )
    .default([]),
  unassigned: z
    .array(
      z.object({ jobId: z.string(), reasons: z.array(z.object({ code: z.string() })).default([]) }),
    )
    .default([]),
});

export interface ParsedHereSolution {
  routes: VehicleRoute[];
  unassigned: { shipmentId: string; reasonCode: string }[];
  cost: number | null;
}

export function parseHereSolution(problem: PlanningProblem, raw: unknown): ParsedHereSolution {
  const res = hereSolutionSchema.parse(raw);
  const t = (s: string) => fromRfc3339(problem, s);
  const shipmentById = new Map(problem.shipments.map((s) => [s.id, s]));
  const homeOf = new Map(problem.vehicles.map((v) => [v.id, v.homeLocationId]));

  const routes: VehicleRoute[] = res.tours.map((tour) => {
    const vehicleId = tour.typeId; // one fleet type per physical truck
    const home = homeOf.get(vehicleId);
    if (!home) throw new Error(`Solución con vehículo inexistente: ${vehicleId}`);
    const stops: RouteStop[] = [];
    for (const stop of tour.stops) {
      const arrival = t(stop.time.arrival);
      for (const a of stop.activities) {
        const start = a.time ? t(a.time.start) : arrival;
        const end = a.time ? t(a.time.end) : t(stop.time.departure);
        if (a.type === 'departure') {
          const dep = t(stop.time.departure);
          stops.push({
            kind: 'start',
            locationId: home,
            shipmentIds: [],
            arrivalS: dep,
            startS: dep,
            endS: dep,
          });
        } else if (a.type === 'arrival') {
          stops.push({
            kind: 'end',
            locationId: home,
            shipmentIds: [],
            arrivalS: arrival,
            startS: arrival,
            endS: arrival,
          });
        } else if (a.type === 'break') {
          stops.push({
            kind: 'break',
            locationId: null,
            shipmentIds: [],
            arrivalS: start,
            startS: start,
            endS: end,
          });
        } else if (a.type === 'pickup' || a.type === 'delivery') {
          const s = shipmentById.get(a.jobId);
          if (!s) throw new Error(`Solución con trabajo inexistente: ${a.jobId}`);
          stops.push({
            kind: a.type,
            locationId: a.type === 'pickup' ? s.pickupLocationId : s.deliveryLocationId,
            shipmentIds: [s.id],
            arrivalS: arrival,
            startS: start,
            endS: end,
          });
        }
        // 'reload' never appears: this modelling uses no reloads.
      }
    }
    return { vehicleId, stops };
  });

  return {
    routes,
    unassigned: res.unassigned.map((u) => ({
      shipmentId: u.jobId,
      reasonCode: u.reasons[0]?.code ?? 'NO_REASON_FOUND',
    })),
    cost: res.statistic?.cost ?? null,
  };
}
