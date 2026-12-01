// H0b benchmark CLI. Modes:
//   scenario  → docs/h0b/escenario.md (review document of the synthetic scenario)
//   dry-run   → builds every engine request offline (no network) and estimates billable units
//   record    → real calls (needs credentials); records exchanges and writes the comparison
//   replay    → recomputes the comparison offline from recorded exchanges
// Usage: pnpm --filter @li/planner h0b --mode record --matrix here --engines google_pd,google_vv,here_tp
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { z, zonedToUtc } from '@li/shared';
import type { ObjectiveProfile } from '../domain';
import {
  FetchTransport,
  type HttpTransport,
  type RecordedExchange,
  RecordingTransport,
  ReplayTransport,
} from '../http/transport';
import { approximateMatrixProvider, type MatrixProvider } from '../matrix/approximate';
import { hereMatrixProvider } from '../matrix/here-matrix';
import { buildProblemFromScenario } from '../preprocess/build-problem';
import { GoogleRouteOptimizationAdapter } from '../solvers/google/adapter';
import { adcTokenProvider, GoogleRouteOptimizationClient } from '../solvers/google/client';
import { buildGoogleRequest } from '../solvers/google/request';
import { HereTourPlanningAdapter } from '../solvers/here/adapter';
import { HereTourPlanningClient } from '../solvers/here/client';
import { buildHereProblem, hereBillableLocations } from '../solvers/here/problem';
import { DEFAULT_SCENARIO_PATH, loadScenario } from './load-scenario';
import { renderComparisonMarkdown, renderScenarioMarkdown } from './report';
import { type EngineRun, runBenchmark } from './run-benchmark';

const ENGINE_LABELS: Record<string, string> = {
  google_pd: 'Google · recolección-entrega (1 llamada)',
  google_vv: 'Google · vehículos virtuales (pasadas)',
  here_tp: 'HERE Tour Planning · recolección-entrega',
};

const envSchema = z.object({
  HERE_API_KEY: z.string().min(1).optional(),
  GOOGLE_CLOUD_PROJECT: z.string().min(1).optional(),
  H0B_PRICE_GOOGLE_PER_SHIPMENT_USD: z.coerce.number().positive().optional(),
  H0B_PRICE_HERE_PER_LOCATION_USD: z.coerce.number().positive().optional(),
});

const { values } = parseArgs({
  options: {
    mode: { type: 'string', default: 'dry-run' },
    matrix: { type: 'string', default: 'approximate' },
    engines: { type: 'string', default: 'google_pd,google_vv,here_tp' },
    scenario: { type: 'string' },
    recordings: { type: 'string', default: 'fixtures/h0b/latest' },
    out: { type: 'string', default: '../../docs/h0b' },
  },
});

const PROFILE: ObjectiveProfile = { name: 'min_cost', unservedPenaltyMultiplier: 1 };

async function main(): Promise<void> {
  const env = envSchema.parse(
    Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== '')),
  );
  const mode = z.enum(['scenario', 'dry-run', 'record', 'replay']).parse(values.mode);
  const matrixKind = z.enum(['here', 'approximate']).parse(values.matrix);
  const engines = values.engines
    .split(',')
    .map((e) => z.enum(['google_pd', 'google_vv', 'here_tp']).parse(e.trim()));
  const scenarioPath = values.scenario
    ? resolve(values.scenario)
    : fileURLToPath(DEFAULT_SCENARIO_PATH);
  const scenario = loadScenario(scenarioPath);
  const outDir = resolve(values.out);
  const recDir = resolve(values.recordings);
  mkdirSync(outDir, { recursive: true });

  const write = (path: string, content: string) => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
    console.warn(`→ ${path}`);
  };
  const readRec = (name: string): { meta: Record<string, string>; exchanges: RecordedExchange[] } =>
    JSON.parse(readFileSync(resolve(recDir, `${name}.json`), 'utf8')) as {
      meta: Record<string, string>;
      exchanges: RecordedExchange[];
    };

  // ---- matrix ----
  let matrixProvider: MatrixProvider;
  let matrixRecorder: RecordingTransport | null = null;
  const departure = zonedToUtc(
    scenario.meta.operatingDate,
    '10:00',
    scenario.meta.timeZone,
  ).toISOString();
  if (matrixKind === 'approximate' || mode === 'scenario' || mode === 'dry-run') {
    matrixProvider = approximateMatrixProvider(scenario.benchmarkParameters.approximateMatrix);
  } else if (mode === 'replay') {
    matrixProvider = hereMatrixProvider({
      transport: new ReplayTransport(readRec('matrix').exchanges),
      apiKey: 'replay',
      departureTime: departure,
    });
  } else {
    if (!env.HERE_API_KEY) throw new Error('Falta HERE_API_KEY para la matriz HERE.');
    matrixRecorder = new RecordingTransport(new FetchTransport());
    matrixProvider = hereMatrixProvider({
      transport: matrixRecorder,
      apiKey: env.HERE_API_KEY,
      departureTime: departure,
    });
  }
  const { problem, issues } = await buildProblemFromScenario(scenario, matrixProvider);
  if (matrixRecorder)
    write(
      resolve(recDir, 'matrix.json'),
      JSON.stringify({ meta: {}, exchanges: matrixRecorder.exchanges }, null, 2),
    );
  const matrixSource = problem.matrices[0]!.source;

  if (mode === 'scenario') {
    write(resolve(outDir, 'escenario.md'), renderScenarioMarkdown(scenario, problem, issues));
    return;
  }

  if (mode === 'dry-run') {
    const slots = problem.vehicles.map((v) => ({
      vehicleId: v.id,
      label: v.id,
      earliestStartS: v.shift.startS,
      latestEndS: v.shift.endS + v.maxOvertimeS,
      softEndS: v.shift.endS,
      fixedCost: v.costs.fixedPerDay,
      lunch: v.lunchBreak,
    }));
    const ids = problem.shipments.map((s) => s.id);
    const google = buildGoogleRequest(problem, PROFILE, {
      slots,
      shipmentIds: ids,
      singleTripPerVehicle: false,
      label: 'dry-run',
    });
    const here = buildHereProblem(problem, { useMixingRestrictions: true });
    const dry = resolve(recDir, '..', 'dry-run');
    write(resolve(dry, 'google-request.json'), JSON.stringify(google, null, 2));
    write(resolve(dry, 'here-problem.json'), JSON.stringify(here, null, 2));
    console.warn(
      [
        `Simulacro sin red (matriz ${matrixSource}).`,
        `Envíos: ${ids.length} · camiones: ${problem.vehicles.length} · ubicaciones: ${problem.locations.length}`,
        `Google recolección-entrega: 1 llamada, ${ids.length} envíos facturables.`,
        `Google vehículos virtuales: hasta 4 pasadas, ≤ ${ids.length * 4} envíos facturables (cada pasada cobra los pendientes).`,
        `HERE Tour Planning: 1 llamada, ${hereBillableLocations(here)} ubicaciones facturables.`,
        `HERE Matrix: ${problem.vehicleTypes.length} matrices de ${problem.locations.length}×${problem.locations.length} = ${problem.vehicleTypes.length * problem.locations.length ** 2} pares.`,
      ].join('\n'),
    );
    return;
  }

  // ---- engines (record or replay) ----
  const recorders = new Map<string, RecordingTransport>();
  const transportFor = (key: string): HttpTransport => {
    if (mode === 'replay') return new ReplayTransport(readRec(key).exchanges);
    const rec = new RecordingTransport(new FetchTransport());
    recorders.set(key, rec);
    return rec;
  };
  const runs: EngineRun[] = engines.map((key) => {
    const transport = transportFor(key);
    if (key === 'here_tp') {
      const apiKey = mode === 'replay' ? 'replay' : env.HERE_API_KEY;
      if (!apiKey) throw new Error('Falta HERE_API_KEY para HERE Tour Planning.');
      return {
        key,
        label: ENGINE_LABELS[key]!,
        adapter: new HereTourPlanningAdapter(new HereTourPlanningClient(transport, apiKey)),
      };
    }
    const projectId = mode === 'replay' ? readRec(key).meta.projectId : env.GOOGLE_CLOUD_PROJECT;
    if (!projectId) throw new Error('Falta GOOGLE_CLOUD_PROJECT para Google Route Optimization.');
    const tokens =
      mode === 'replay' ? { getAccessToken: () => Promise.resolve('replay') } : adcTokenProvider();
    const client = new GoogleRouteOptimizationClient(transport, tokens, projectId);
    const modeling = key === 'google_pd' ? 'pickup_delivery' : 'virtual_vehicles_sequential';
    return {
      key,
      label: ENGINE_LABELS[key]!,
      adapter: new GoogleRouteOptimizationAdapter(client, { modeling, maxTripsPerVehicle: 4 }),
    };
  });

  const results = await runBenchmark(problem, PROFILE, runs);
  for (const r of results) {
    const recorded =
      mode === 'replay' ? readRec(r.key).exchanges : (recorders.get(r.key)?.exchanges ?? []);
    if (mode === 'replay') r.wallMs = recorded.reduce((s, e) => s + (e.durationMs ?? 0), 0);
    if (mode === 'record') {
      write(
        resolve(recDir, `${r.key}.json`),
        JSON.stringify(
          {
            meta: r.key.startsWith('google') ? { projectId: env.GOOGLE_CLOUD_PROJECT } : {},
            exchanges: recorded,
          },
          null,
          2,
        ),
      );
    }
  }
  const generatedAt = new Date().toISOString();
  write(
    resolve(outDir, 'resultados.md'),
    renderComparisonMarkdown(problem, results, {
      matrixSource,
      generatedAt,
      unitPrices: {
        google_pd: env.H0B_PRICE_GOOGLE_PER_SHIPMENT_USD ?? null,
        google_vv: env.H0B_PRICE_GOOGLE_PER_SHIPMENT_USD ?? null,
        here_tp: env.H0B_PRICE_HERE_PER_LOCATION_USD ?? null,
      },
    }),
  );
  write(
    resolve(outDir, 'resultados.json'),
    JSON.stringify(
      results.map(({ solution: _s, report, ...rest }) => ({
        ...rest,
        violations: report?.violations,
      })),
      null,
      2,
    ),
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
