import type { RouteStop } from '../domain';

export type ViolationCode =
  | 'unknown_reference'
  | 'shipment_duplicated'
  | 'shipment_missing'
  | 'pickup_delivery_mismatch'
  | 'wrong_depot'
  | 'vehicle_not_allowed'
  | 'access_violation'
  | 'capacity_exceeded'
  | 'time_window_violation'
  | 'zone_time_ban'
  | 'shift_violation'
  | 'lunch_missing'
  | 'incompatible_cargo'
  | 'too_many_deliveries'
  // warnings (do not invalidate the plan)
  | 'detour_exceeded'
  | 'timeline_inconsistent'
  | 'lunch_outside_workday'
  | 'overtime_used';

export const WARNING_CODES: ReadonlySet<ViolationCode> = new Set([
  'detour_exceeded',
  'timeline_inconsistent',
  'lunch_outside_workday',
  'overtime_used',
]);

export interface Violation {
  code: ViolationCode;
  severity: 'hard' | 'warning';
  message: string;
  vehicleId?: string;
  shipmentId?: string;
  tripIndex?: number;
}

/** A stop with the times recomputed by the validator (never trusted from the engine). */
export interface SimulatedStop extends RouteStop {
  simArrivalS: number;
  simStartS: number;
  simEndS: number;
}

export interface Trip {
  index: number;
  shipmentIds: string[];
  stops: SimulatedStop[];
  deliveryStopCount: number;
  maxWeightKg: number;
  maxVolumeM3: number;
  weightUtilizationPct: number;
  volumeUtilizationPct: number;
  /** Distance from the previous location to the last delivery plus the leg that follows it. */
  distanceM: number;
  startS: number;
  endS: number;
}

export interface SimulatedRoute {
  vehicleId: string;
  stops: SimulatedStop[];
  trips: Trip[];
  used: boolean;
  distanceM: number;
  startS: number;
  endS: number;
  overtimeS: number;
}

export interface ValidationReport {
  valid: boolean;
  hardViolationCount: number;
  warningCount: number;
  violations: Violation[];
  routes: SimulatedRoute[];
}
