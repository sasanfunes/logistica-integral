import type { ObjectiveProfile, PlanningProblem, PlanningSolution, SolverAdapter } from '../domain';
import { SolverError } from '../domain';
import { evaluateCost, type CostEvaluation } from '../validation/cost';
import { computeKpis, type PlanKpis } from '../validation/kpis';
import type { ValidationReport } from '../validation/types';
import { validateSolution } from '../validation/validator';

export interface EngineRun {
  key: string;
  label: string;
  adapter: SolverAdapter;
}

export interface BenchmarkResult {
  key: string;
  label: string;
  engine: string;
  modeling: string;
  status: 'ok' | 'failed';
  error?: { code: string; message: string; details?: unknown };
  solution?: PlanningSolution;
  report?: ValidationReport;
  cost?: CostEvaluation;
  kpis?: PlanKpis;
  apiCalls: number;
  billableUnits: number;
  wallMs: number;
}

/** Runs each engine on the same problem and scores it with OUR validator and cost function. */
export async function runBenchmark(
  problem: PlanningProblem,
  profile: ObjectiveProfile,
  engines: EngineRun[],
): Promise<BenchmarkResult[]> {
  const results: BenchmarkResult[] = [];
  for (const e of engines) {
    const t0 = Date.now();
    const base = {
      key: e.key,
      label: e.label,
      engine: e.adapter.name,
      modeling: e.adapter.modeling,
    };
    try {
      const solution = await e.adapter.solve(problem, profile);
      const report = validateSolution(problem, solution);
      const cost = evaluateCost(problem, report);
      results.push({
        ...base,
        status: 'ok',
        solution,
        report,
        cost,
        kpis: computeKpis(problem, solution, report, cost),
        apiCalls: solution.calls.length,
        billableUnits: solution.calls.reduce((s, c) => s + c.billableUnits, 0),
        wallMs: Date.now() - t0,
      });
    } catch (err) {
      const error =
        err instanceof SolverError
          ? { code: err.code, message: err.message, details: err.details }
          : { code: 'unexpected', message: err instanceof Error ? err.message : String(err) };
      results.push({
        ...base,
        status: 'failed',
        error,
        apiCalls: 0,
        billableUnits: 0,
        wallMs: Date.now() - t0,
      });
    }
  }
  return results;
}
