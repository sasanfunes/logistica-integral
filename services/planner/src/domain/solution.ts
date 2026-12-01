import { z } from '@li/shared';
import { secondsSchema } from './problem';

export const SOLVER_NAMES = ['google_route_optimization', 'here_tour_planning', 'ortools'] as const;
export const solverNameSchema = z.enum(SOLVER_NAMES);
export type SolverName = z.infer<typeof solverNameSchema>;

const id = z.string().min(1);

export const routeStopSchema = z.object({
  kind: z.enum(['start', 'pickup', 'delivery', 'break', 'end']),
  /** null only for breaks. */
  locationId: id.nullable(),
  shipmentIds: z.array(id),
  arrivalS: secondsSchema,
  /** Service (or break) start; ≥ arrival when the vehicle waits. */
  startS: secondsSchema,
  /** Departure. */
  endS: secondsSchema,
});
export type RouteStop = z.infer<typeof routeStopSchema>;

/** Full working day of one physical truck (virtual vehicles are already merged). */
export const vehicleRouteSchema = z.object({
  vehicleId: id,
  stops: z.array(routeStopSchema),
});
export type VehicleRoute = z.infer<typeof vehicleRouteSchema>;

export const unassignedShipmentSchema = z.object({
  shipmentId: id,
  reasonCode: z.string().min(1),
  reason: z.string(),
});
export type UnassignedShipment = z.infer<typeof unassignedShipmentSchema>;

/** Raw provider exchange kept only for audit/debug (plan_runs). Opaque on purpose. */
export const solverCallSchema = z.object({
  label: z.string(),
  durationMs: z.number().min(0),
  billableUnits: z.number().int().min(0),
  request: z.unknown(),
  response: z.unknown(),
});
export type SolverCall = z.infer<typeof solverCallSchema>;

export const planningSolutionSchema = z.object({
  engine: solverNameSchema,
  modeling: z.string().min(1),
  profile: z.string().min(1),
  routes: z.array(vehicleRouteSchema),
  unassigned: z.array(unassignedShipmentSchema),
  computeMs: z.number().min(0),
  engineReportedCost: z.number().nullable(),
  calls: z.array(solverCallSchema),
});
export type PlanningSolution = z.infer<typeof planningSolutionSchema>;

// Route stop order: 'start', then pickups/deliveries/breaks in time order, then 'end'.
// A break taken at the base before departing may come right after 'start' with earlier
// times; a break taken at the base after returning may come after 'end'.
