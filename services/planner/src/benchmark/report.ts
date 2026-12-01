import { formatDuration, formatWeight, secondsToTimeOfDay } from '@li/shared';
import type { PlanningProblem } from '../domain';
import type { PreprocessIssue } from '../preprocess/build-problem';
import type { Scenario } from './scenario-schema';
import type { BenchmarkResult } from './run-benchmark';

const money = (n: number) =>
  `L ${n.toLocaleString('es-HN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pct = (n: number) => `${n.toFixed(1)} %`;
const hhmm = (s: number) => secondsToTimeOfDay(Math.min(86_399, Math.max(0, s)));
const esc = (s: string) => s.replace(/\|/g, '\\|');

export interface ReportContext {
  matrixSource: 'here_matrix_v8' | 'approximate_dev';
  generatedAt: string;
  unitPrices: Record<string, number | null>;
}

/** Comparison table (SPEC §13 H0b) plus per-engine detail, in Spanish. */
export function renderComparisonMarkdown(
  problem: PlanningProblem,
  results: BenchmarkResult[],
  ctx: ReportContext,
): string {
  const lines: string[] = [];
  const cols = results.map((r) => esc(r.label));
  const row = (label: string, f: (r: BenchmarkResult) => string) =>
    lines.push(
      `| ${label} | ${results.map((r) => (r.status === 'ok' ? f(r) : '—')).join(' | ')} |`,
    );

  lines.push('# H0b — Comparación de motores de optimización', '');
  lines.push(
    `> Escenario **${problem.id}** · día operativo ${problem.operatingDate} · región ${problem.regionCode} · generado ${ctx.generatedAt}`,
  );
  lines.push('> **Datos de prueba.** Costos, flota, zonas y pedidos son sintéticos.');
  if (ctx.matrixSource === 'approximate_dev') {
    lines.push(
      '> ⚠️ Matriz **aproximada (solo desarrollo)**: línea recta × factor, sin carreteras ni zonas. Estos números NO sirven para decidir el motor.',
    );
  } else {
    lines.push(
      '> Matriz de tiempos y distancias: HERE Matrix v8 (modo camión, zonas evitadas por tipo de camión).',
    );
  }
  lines.push(
    '',
    'Todos los planes se evalúan con el **validador y la función de costo propios** (no con el costo que reporta cada motor).',
    '',
  );
  lines.push(`| Indicador | ${cols.join(' | ')} |`, `|---|${results.map(() => '---').join('|')}|`);
  lines.push(
    `| Estado | ${results.map((r) => (r.status === 'ok' ? (r.report!.valid ? '✅ válido' : '❌ viola reglas') : `⚠️ falló: ${esc(r.error!.message)}`)).join(' | ')} |`,
  );
  row('Costo total', (r) => money(r.kpis!.totalCost));
  row('Costo por tonelada entregada', (r) =>
    r.kpis!.costPerTonne === null ? '—' : money(r.kpis!.costPerTonne),
  );
  row('Camiones usados', (r) => String(r.kpis!.vehiclesUsed));
  row(
    'Viajes (por camión usado / máx.)',
    (r) => `${r.kpis!.trips} (${r.kpis!.tripsPerUsedVehicle} / ${r.kpis!.maxTripsPerVehicle})`,
  );
  row(
    'Utilización promedio peso / volumen',
    (r) => `${pct(r.kpis!.avgWeightUtilizationPct)} / ${pct(r.kpis!.avgVolumeUtilizationPct)}`,
  );
  row(
    'Envíos sin asignar (vencidos o del día)',
    (r) => `${r.kpis!.unassignedShipments} (${r.kpis!.unassignedDueOrOverdue})`,
  );
  row('Toneladas entregadas', (r) => formatWeight(r.kpis!.deliveredKg));
  row('Km recorridos', (r) => `${r.kpis!.totalKm} km`);
  row('Horas extra', (r) => `${r.kpis!.overtimeMin} min`);
  row('Violaciones de reglas duras (validador)', (r) => String(r.kpis!.hardViolations));
  row('Advertencias', (r) => String(r.kpis!.warnings));
  row('Tiempo de respuesta', (r) => `${(r.wallMs / 1000).toFixed(1)} s`);
  row('Llamadas / unidades facturables', (r) => `${r.apiCalls} / ${r.billableUnits}`);
  row('Costo estimado de las llamadas', (r) => {
    const price = ctx.unitPrices[r.key];
    return price === null || price === undefined
      ? 'precio pendiente'
      : `US$ ${(price * r.billableUnits).toFixed(2)}`;
  });
  row('Costo según el motor (su objetivo)', (r) =>
    r.solution!.engineReportedCost === null ? '—' : r.solution!.engineReportedCost.toFixed(2),
  );
  lines.push(
    '',
    'Unidades facturables: Google cobra por envío incluido en cada solicitud; HERE Tour Planning cobra por ubicación del problema (inicio/fin de turno y lugares de los trabajos).',
    '',
  );

  const vehicleLabel = new Map(problem.vehicles.map((v) => [v.id, v.label]));
  const shipmentLabel = new Map(problem.shipments.map((s) => [s.id, s.requestId]));
  for (const r of results) {
    lines.push(`## ${r.label}`, '');
    if (r.status !== 'ok') {
      lines.push(`Falló con código \`${r.error!.code}\`: ${r.error!.message}`, '');
      continue;
    }
    lines.push(
      '| Camión | Viaje | Pedidos | Peso | Volumen | Km | Salida–regreso |',
      '|---|---|---|---|---|---|---|',
    );
    for (const route of r.report!.routes.filter((x) => x.used)) {
      for (const t of route.trips) {
        lines.push(
          `| ${vehicleLabel.get(route.vehicleId)} | ${t.index} | ${t.shipmentIds.map((id) => shipmentLabel.get(id)).join(', ')} | ${pct(t.weightUtilizationPct)} | ${pct(t.volumeUtilizationPct)} | ${(t.distanceM / 1000).toFixed(1)} | ${hhmm(t.startS)}–${hhmm(t.endS)} |`,
        );
      }
    }
    if (r.solution!.unassigned.length > 0) {
      lines.push('', '**Sin asignar:**', '');
      for (const u of r.solution!.unassigned)
        lines.push(`- ${shipmentLabel.get(u.shipmentId)}: ${u.reason}`);
    }
    if (r.report!.violations.length > 0) {
      lines.push('', '**Validador:**', '');
      for (const v of r.report!.violations) {
        const who = [
          v.vehicleId && vehicleLabel.get(v.vehicleId),
          v.shipmentId && shipmentLabel.get(v.shipmentId),
        ]
          .filter(Boolean)
          .join(' · ');
        lines.push(
          `- ${v.severity === 'hard' ? '❌' : '⚠️'} \`${v.code}\` ${who ? `(${who}) ` : ''}${v.message}`,
        );
      }
    }
    lines.push('');
  }
  return lines.join('\n');
}

/** Human review document of the synthetic scenario (what goes into H0b). */
export function renderScenarioMarkdown(
  scenario: Scenario,
  problem: PlanningProblem,
  issues: PreprocessIssue[],
): string {
  const L: string[] = [];
  const typeName = new Map(scenario.vehicleTypes.map((t) => [t.id, t.name]));
  const vehicleById = new Map(problem.vehicles.map((v) => [v.id, v]));
  const destName = new Map(scenario.destinations.map((d) => [d.id, d.name]));
  const catName = new Map(scenario.categories.map((c) => [c.id, c.name]));
  const orgName = new Map(scenario.organizations.map((o) => [o.id, o.name]));
  const w = (ws: { startS: number; endS: number }[]) =>
    ws.map((x) => `${hhmm(x.startS)}–${hhmm(x.endS)}`).join(', ');

  L.push(`# Escenario sintético H0b — ${scenario.meta.title}`, '');
  L.push(`> ${scenario.meta.syntheticDataNotice}`, '');
  L.push(
    `Día operativo **${scenario.meta.operatingDate}** (${scenario.meta.timeZone}), región ${scenario.meta.regionCode}, moneda ${scenario.meta.currency}. Archivo fuente: \`services/planner/src/benchmark/scenarios/cortes-h0b.json\` (este documento se genera con \`pnpm --filter @li/planner h0b:escenario\`).`,
    '',
  );

  L.push('## Flota (8 camiones)', '');
  L.push(
    '| Tipo | Carga útil | Volumen útil | Plataforma | Largo total | Peso bruto | Ejes | Costo fijo/día | Costo/km | Hora extra |',
    '|---|---|---|---|---|---|---|---|---|---|',
  );
  for (const t of scenario.vehicleTypes) {
    L.push(
      `| ${t.name} | ${formatWeight(t.payloadKg)} | ${t.volumeM3} m³ | ${t.bedLengthM} × ${t.bedWidthM} m (alto de carga ${t.maxLoadHeightM} m) | ${t.overallLengthM} m | ${formatWeight(t.grossWeightKg)} | ${t.axleCount} | ${money(t.costProfile.fixedPerDay)} | ${money(t.costProfile.perKm)} | ${money(t.costProfile.overtimePerHour)}/h |`,
    );
  }
  L.push(
    '',
    'Supuestos de costo: ' +
      scenario.vehicleTypes.map((t) => `${t.name}: ${t.costProfile.notes}`).join(' '),
    '',
  );
  L.push('| Camión | Tipo | Base |', '|---|---|---|');
  for (const v of scenario.vehicles)
    L.push(
      `| ${v.plate} | ${typeName.get(v.vehicleTypeId)} | ${scenario.sites.find((s) => s.id === v.homeSiteId)?.name} |`,
    );

  L.push(
    '',
    '## Orígenes',
    '',
    '| Sitio | Montacargas | Tiempo de carga | Horario | Activo |',
    '|---|---|---|---|---|',
  );
  for (const s of scenario.sites) {
    const site = problem.sites.find((x) => x.locationId === s.id);
    L.push(
      `| ${s.name} | ${s.hasForklift ? 'sí' : 'no'} | ${site ? formatDuration(site.loadingTimeS) : '—'} | ${s.loadingHours.map((h) => `${h.start}–${h.end}`).join(', ')} | ${s.isActive ? 'sí' : 'no'} |`,
    );
  }

  L.push('', '## Zonas restringidas', '');
  for (const z of scenario.zones) {
    L.push(`- **${z.name}**`);
    for (const r of z.rules) L.push(`  - ${r.description}`);
  }

  L.push('', '## Compatibilidad de carga', '');
  for (const p of scenario.incompatibleCategoryPairs) {
    L.push(`- **${catName.get(p.categories[0])} × ${catName.get(p.categories[1])}**: ${p.reason}`);
  }

  L.push(
    '',
    '## Parámetros usados (copia de `settings`)',
    '',
    '| Parámetro | Valor |',
    '|---|---|',
  );
  for (const [k, v] of Object.entries(scenario.settings)) L.push(`| \`${k}\` | ${String(v)} |`);
  const bp = scenario.benchmarkParameters;
  L.push(
    '',
    '**Parámetros propios de H0b (no están en el spec; si se adoptan pasan a `settings`):**',
    '',
  );
  L.push(
    `- Penalización por no atender = costo de un viaje dedicado del camión permitido más barato × ${bp.penaltyMultiplierOverdueOrToday} si vence hoy o está vencido (+${bp.penaltyExtraPerOverdueDay} por día de atraso), × ${bp.penaltyMultiplierTomorrow} si vence mañana, × ${bp.penaltyMultiplierLater} después.`,
  );
  L.push(
    `- Matriz aproximada (solo desarrollo): distancia en línea recta × ${bp.approximateMatrix.circuityFactor}; ${bp.approximateMatrix.shortLegSpeedKmh} km/h hasta ${bp.approximateMatrix.shortLegKm} km, ${bp.approximateMatrix.longLegSpeedKmh} km/h en tramos largos.`,
  );

  const totalKg = problem.shipments.reduce((s, x) => s + x.weightKg, 0);
  const dueKg = problem.shipments
    .filter((x) => x.promisedDate <= problem.operatingDate)
    .reduce((s, x) => s + x.weightKg, 0);
  L.push(
    '',
    `## Solicitudes (${problem.shipments.length}; ${formatWeight(totalKg)} en total, ${formatWeight(dueKg)} vencen hoy o están vencidas)`,
    '',
  );
  L.push(
    '| Pedido | Empresa | Destino | Peso | Volumen | Categorías | Fecha prometida | Ventana de entrega | Camiones permitidos | Penalización |',
    '|---|---|---|---|---|---|---|---|---|---|',
  );
  for (const s of problem.shipments) {
    const types = [
      ...new Set(s.allowedVehicleIds.map((id) => typeName.get(vehicleById.get(id)!.vehicleTypeId))),
    ].join(', ');
    L.push(
      `| ${s.requestId} | ${orgName.get(s.organizationId)} | ${destName.get(s.deliveryLocationId)} | ${formatWeight(s.weightKg)} | ${s.volumeM3.toFixed(2)} m³ | ${s.categoryIds.map((c) => catName.get(c)).join(', ')} | ${s.promisedDate} | ${w(s.deliveryTimeWindows)} | ${types} | ${money(s.unservedPenalty)} |`,
    );
  }
  if (issues.length > 0) {
    L.push('', '## Solicitudes que el preproceso no pudo planear', '');
    for (const i of issues) L.push(`- ${i.requestId}: ${i.message}`);
  }
  L.push(
    '',
    '## Destinos',
    '',
    '| Destino | Tipo | Montacargas | Largo máx. | Peso bruto máx. | Recepción | Coordenadas (aprox.) |',
    '|---|---|---|---|---|---|---|',
  );
  for (const d of scenario.destinations) {
    L.push(
      `| ${d.name} | ${d.kind} | ${d.hasForklift ? 'sí' : 'no'} | ${d.maxVehicleLengthM ?? '—'} | ${d.maxVehicleGrossWeightKg ? formatWeight(d.maxVehicleGrossWeightKg) : '—'} | ${d.receptionWindows.map((x) => `${x.start}–${x.end}`).join(', ')} | ${d.point.lat}, ${d.point.lng} |`,
    );
  }
  return L.join('\n') + '\n';
}
