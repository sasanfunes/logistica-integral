// Google Route Optimization API v1 — response parser → neutral stops.
// proto3 JSON omits default values (index 0, false, empty lists), so every field defaults.
import { z } from '@li/shared';
import type { PlanningProblem, RouteStop } from '../../domain';
import { fromRfc3339, parseDurationS } from '../common';
import type { VehicleSlot } from './request';

const visitSchema = z.object({
  shipmentIndex: z.number().int().default(0),
  isPickup: z.boolean().default(false),
  startTime: z.string(),
  shipmentLabel: z.string().optional(),
});
const transitionSchema = z.object({
  startTime: z.string().optional(),
  travelDuration: z.string().optional(),
  delayDuration: z.string().optional(),
  waitDuration: z.string().optional(),
  breakDuration: z.string().optional(),
  totalDuration: z.string().optional(),
  travelDistanceMeters: z.number().optional(),
});
const routeSchema = z.object({
  vehicleIndex: z.number().int().default(0),
  vehicleLabel: z.string().optional(),
  vehicleStartTime: z.string().optional(),
  vehicleEndTime: z.string().optional(),
  visits: z.array(visitSchema).default([]),
  transitions: z.array(transitionSchema).default([]),
  breaks: z.array(z.object({ startTime: z.string(), duration: z.string() })).default([]),
  routeTotalCost: z.number().optional(),
});
export const googleResponseSchema = z.object({
  routes: z.array(routeSchema).default([]),
  skippedShipments: z
    .array(
      z.object({
        index: z.number().int().default(0),
        label: z.string().optional(),
        reasons: z.array(z.object({ code: z.string().default('UNKNOWN') })).default([]),
      }),
    )
    .default([]),
  metrics: z
    .object({ totalCost: z.number().optional(), usedVehicleCount: z.number().optional() })
    .optional(),
  validationErrors: z.array(z.unknown()).default([]),
});
export type GoogleResponse = z.infer<typeof googleResponseSchema>;

export interface ParsedSlotRoute {
  slotIndex: number;
  vehicleId: string;
  /** Stops including 'start' and 'end'. Empty when the slot was not used. */
  stops: RouteStop[];
}

export interface ParsedGoogleSolution {
  routes: ParsedSlotRoute[];
  skipped: { shipmentId: string; reasonCode: string }[];
  totalCost: number | null;
}

export function parseGoogleResponse(
  problem: PlanningProblem,
  raw: unknown,
  slots: VehicleSlot[],
  shipmentIds: string[],
): ParsedGoogleSolution {
  const res = googleResponseSchema.parse(raw);
  const t = (instant: string) => fromRfc3339(problem, instant);
  const shipmentById = new Map(problem.shipments.map((s) => [s.id, s]));
  const homeOf = new Map(problem.vehicles.map((v) => [v.id, v.homeLocationId]));

  const routes: ParsedSlotRoute[] = res.routes.map((r) => {
    const slot = slots[r.vehicleIndex];
    if (!slot) throw new Error(`Respuesta con vehículo inexistente: ${r.vehicleIndex}`);
    if (r.visits.length === 0 || !r.vehicleStartTime || !r.vehicleEndTime) {
      return { slotIndex: r.vehicleIndex, vehicleId: slot.vehicleId, stops: [] };
    }
    const home = homeOf.get(slot.vehicleId)!;
    const startS = t(r.vehicleStartTime);
    const endS = t(r.vehicleEndTime);
    const breaks = r.breaks
      .map((b) => ({ startS: t(b.startTime), endS: t(b.startTime) + parseDurationS(b.duration) }))
      .sort((a, b) => a.startS - b.startS);
    const breakStop = (b: { startS: number; endS: number }): RouteStop => ({
      kind: 'break',
      locationId: null,
      shipmentIds: [],
      arrivalS: b.startS,
      startS: b.startS,
      endS: b.endS,
    });

    const stops: RouteStop[] = [
      { kind: 'start', locationId: home, shipmentIds: [], arrivalS: startS, startS, endS: startS },
    ];
    // Breaks before departure (taken at the base) come right after 'start'.
    let b = 0;
    while (b < breaks.length && breaks[b]!.endS <= startS) stops.push(breakStop(breaks[b++]!));

    for (const [i, v] of r.visits.entries()) {
      const visitStart = t(v.startTime);
      // Breaks that happen before this visit starts.
      while (b < breaks.length && breaks[b]!.startS < visitStart)
        stops.push(breakStop(breaks[b++]!));
      const shipmentId = shipmentIds[v.shipmentIndex];
      const s = shipmentId ? shipmentById.get(shipmentId) : undefined;
      if (!s) throw new Error(`Respuesta con envío inexistente: ${v.shipmentIndex}`);
      const tr = r.transitions[i];
      const waitS = parseDurationS(tr?.waitDuration) + parseDurationS(tr?.delayDuration);
      const duration = v.isPickup ? 0 : s.deliveryDurationS;
      stops.push({
        kind: v.isPickup ? 'pickup' : 'delivery',
        locationId: v.isPickup ? s.pickupLocationId : s.deliveryLocationId,
        shipmentIds: [s.id],
        arrivalS: Math.max(0, visitStart - waitS),
        startS: visitStart,
        endS: visitStart + duration,
      });
    }
    while (b < breaks.length && breaks[b]!.startS < endS) stops.push(breakStop(breaks[b++]!));
    stops.push({
      kind: 'end',
      locationId: home,
      shipmentIds: [],
      arrivalS: endS,
      startS: endS,
      endS,
    });
    // Breaks after returning to the base come after 'end'.
    while (b < breaks.length) stops.push(breakStop(breaks[b++]!));
    return { slotIndex: r.vehicleIndex, vehicleId: slot.vehicleId, stops };
  });

  return {
    routes,
    skipped: res.skippedShipments.map((sk) => ({
      shipmentId: shipmentIds[sk.index] ?? sk.label ?? `#${sk.index}`,
      reasonCode: sk.reasons[0]?.code ?? 'NOT_WORTH_SERVING',
    })),
    totalCost: res.metrics?.totalCost ?? null,
  };
}
