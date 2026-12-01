import {
  type ObjectiveProfile,
  type PlanningProblem,
  type PlanningSolution,
  type SolverAdapter,
  SolverError,
} from '../../domain';
import { reasonEs, selfIncompatible } from '../common';
import type { HereTourPlanningApi } from './client';
import { buildHereProblem, hereBillableLocations } from './problem';
import { parseHereSolution } from './solution';

export interface HereAdapterOptions {
  useMixingRestrictions?: boolean;
}

/** HERE Tour Planning adapter: pickup-and-delivery jobs; capacity forces reload trips. */
export class HereTourPlanningAdapter implements SolverAdapter {
  readonly name = 'here_tour_planning' as const;
  readonly modeling = 'pickup_delivery';

  constructor(
    private readonly api: HereTourPlanningApi,
    private readonly options: HereAdapterOptions = {},
  ) {}

  async solve(problem: PlanningProblem, profile: ObjectiveProfile): Promise<PlanningSolution> {
    const bad = problem.shipments.filter((s) => selfIncompatible(problem, s));
    if (bad.length > 0) {
      throw new SolverError(
        'invalid_request',
        `Envíos con carga incompatible consigo misma: ${bad.map((s) => s.id).join(', ')}.`,
      );
    }
    const started = Date.now();
    const request = buildHereProblem(problem, {
      useMixingRestrictions: this.options.useMixingRestrictions ?? true,
    });
    const response = await this.api.solve(request);
    const durationMs = Date.now() - started;
    const parsed = parseHereSolution(problem, response);
    const delivered = new Set(
      parsed.routes.flatMap((r) =>
        r.stops.filter((s) => s.kind === 'delivery').flatMap((s) => s.shipmentIds),
      ),
    );
    const reasonById = new Map(parsed.unassigned.map((u) => [u.shipmentId, u.reasonCode]));
    return {
      engine: this.name,
      modeling: this.modeling,
      profile: profile.name,
      routes: parsed.routes,
      unassigned: problem.shipments
        .filter((s) => !delivered.has(s.id))
        .map((s) => {
          const code = reasonById.get(s.id) ?? 'NO_REASON_FOUND';
          return { shipmentId: s.id, reasonCode: code, reason: reasonEs(code) };
        }),
      computeMs: durationMs,
      engineReportedCost: parsed.cost,
      calls: [
        {
          label: `${problem.id}:here`,
          durationMs,
          billableUnits: hereBillableLocations(request),
          request,
          response,
        },
      ],
    };
  }
}
