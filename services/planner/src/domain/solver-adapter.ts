import type { ObjectiveProfile } from './profile';
import type { PlanningProblem } from './problem';
import type { PlanningSolution, SolverName } from './solution';

/** Single entry point to any optimization engine (SPEC §6.1). */
export interface SolverAdapter {
  readonly name: SolverName;
  /** Modelling variant, e.g. "pickup_delivery" or "virtual_vehicles_sequential". */
  readonly modeling: string;
  solve(problem: PlanningProblem, profile: ObjectiveProfile): Promise<PlanningSolution>;
}

export type SolverErrorCode =
  | 'timeout'
  | 'auth'
  | 'invalid_request'
  | 'quota'
  | 'provider_error'
  | 'network'
  | 'invalid_response';

/** Provider failure normalised for the retry / fallback policy (SPEC §6.7). */
export class SolverError extends Error {
  constructor(
    readonly code: SolverErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'SolverError';
  }
}
