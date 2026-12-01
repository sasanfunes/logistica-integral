import type {
  PlanningProblem,
  PlanningSolution,
  RouteStop,
  Shipment,
  Vehicle,
  VehicleType,
} from '../domain';
import { permanentAccessViolations, timeBans, zonesContaining } from '../preprocess/access';
import { MatrixLookup } from './matrix-lookup';
import {
  type SimulatedRoute,
  type SimulatedStop,
  type Trip,
  type ValidationReport,
  type Violation,
  type ViolationCode,
  WARNING_CODES,
} from './types';

/** Seconds of slack tolerated when comparing times (rounding in provider responses). */
const TIME_TOLERANCE_S = 60;
const EPS = 1e-6;

const fmt = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

/**
 * Independent plan validator (SPEC §6.5.2). It re-simulates every route with OUR matrix and
 * OUR service times, then checks every hard rule. A plan with any hard violation is invalid
 * and must never be shown as valid nor published, whatever the engine claims.
 */
export function validateSolution(
  problem: PlanningProblem,
  solution: PlanningSolution,
): ValidationReport {
  const violations: Violation[] = [];
  const add = (code: ViolationCode, message: string, extra: Partial<Violation> = {}) =>
    violations.push({
      code,
      severity: WARNING_CODES.has(code) ? 'warning' : 'hard',
      message,
      ...extra,
    });

  const matrix = new MatrixLookup(problem);
  const shipmentById = new Map(problem.shipments.map((s) => [s.id, s]));
  const vehicleById = new Map(problem.vehicles.map((v) => [v.id, v]));
  const typeById = new Map(problem.vehicleTypes.map((t) => [t.id, t]));
  const locationById = new Map(problem.locations.map((l) => [l.id, l]));
  const siteById = new Map(problem.sites.map((s) => [s.locationId, s]));
  const destinationById = new Map(problem.destinations.map((d) => [d.locationId, d]));
  const incompatible = new Set(
    problem.incompatibleCategoryPairs.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]),
  );

  // ---- coverage: every shipment exactly once (assigned or unassigned) ----
  const seen = new Map<string, number>();
  for (const r of solution.routes) {
    for (const st of r.stops) {
      if (st.kind !== 'delivery') continue;
      for (const id of st.shipmentIds) seen.set(id, (seen.get(id) ?? 0) + 1);
    }
  }
  for (const u of solution.unassigned) seen.set(u.shipmentId, (seen.get(u.shipmentId) ?? 0) + 1);
  for (const [id, count] of seen) {
    if (!shipmentById.has(id))
      add('unknown_reference', `Envío desconocido en la solución: ${id}.`, { shipmentId: id });
    else if (count > 1)
      add('shipment_duplicated', 'El envío aparece más de una vez.', { shipmentId: id });
  }
  for (const s of problem.shipments) {
    if (!seen.has(s.id))
      add('shipment_missing', 'El envío no aparece ni asignado ni como no asignado.', {
        shipmentId: s.id,
      });
  }

  const routes: SimulatedRoute[] = [];
  for (const route of solution.routes) {
    const vehicle = vehicleById.get(route.vehicleId);
    const type = vehicle ? typeById.get(vehicle.vehicleTypeId) : undefined;
    if (!vehicle || !type) {
      add('unknown_reference', `Vehículo desconocido: ${route.vehicleId}.`, {
        vehicleId: route.vehicleId,
      });
      continue;
    }
    if (route.stops.some((st) => st.locationId !== null && !locationById.has(st.locationId))) {
      add('unknown_reference', 'La ruta usa una ubicación desconocida.', { vehicleId: vehicle.id });
      continue;
    }
    routes.push(validateRoute(route.stops, vehicle, type));
  }

  return {
    valid: violations.every((v) => v.severity !== 'hard'),
    hardViolationCount: violations.filter((v) => v.severity === 'hard').length,
    warningCount: violations.filter((v) => v.severity === 'warning').length,
    violations,
    routes,
  };

  // ------------------------------------------------------------------------------------------
  function validateRoute(stops: RouteStop[], vehicle: Vehicle, type: VehicleType): SimulatedRoute {
    const vId = vehicle.id;
    const first = stops[0];
    // Breaks taken at the base after returning may follow the 'end' stop.
    const last = [...stops].reverse().find((s) => s.kind !== 'break');
    if (!first || !last || first.kind !== 'start' || last.kind !== 'end') {
      add('pickup_delivery_mismatch', 'La ruta debe iniciar y terminar en la base.', {
        vehicleId: vId,
      });
    }
    if (
      first?.locationId !== vehicle.homeLocationId ||
      last?.locationId !== vehicle.homeLocationId
    ) {
      add('wrong_depot', 'El camión debe salir de su base y regresar a ella.', { vehicleId: vId });
    }

    // ---- re-simulate times ----
    const sim: SimulatedStop[] = [];
    let currentLoc = first?.locationId ?? vehicle.homeLocationId;
    let depart = first ? first.endS : vehicle.shift.startS;
    let slipReported = false;
    let distanceM = 0;
    let prevPickupSite: string | null = null;

    for (const [i, st] of stops.entries()) {
      if (i === 0) {
        sim.push({ ...st, simArrivalS: st.arrivalS, simStartS: st.startS, simEndS: st.endS });
        continue;
      }
      if (st.kind === 'break') {
        // Lunch taken at the base before departing keeps its reported times.
        const beforeDeparture = stops[i - 1]?.kind === 'start' && st.endS <= depart;
        if (beforeDeparture) {
          sim.push({ ...st, simArrivalS: st.startS, simStartS: st.startS, simEndS: st.endS });
          continue;
        }
        const start = Math.max(depart, st.startS);
        const end = start + (st.endS - st.startS);
        sim.push({ ...st, simArrivalS: depart, simStartS: start, simEndS: end });
        depart = end;
        continue;
      }
      const loc = st.locationId!;
      const leg = matrix.leg(vId, currentLoc, loc);
      distanceM += leg.distanceM;
      const arrive = depart + leg.durationS;
      let ready = arrive;
      let serviceS = 0;
      if (st.kind === 'pickup') {
        const site = siteById.get(loc);
        if (prevPickupSite !== loc) ready += site?.loadingTimeS ?? 0; // one loading per stay at a site
        prevPickupSite = loc;
      } else {
        prevPickupSite = null;
      }
      if (st.kind === 'delivery')
        serviceS = st.shipmentIds.reduce(
          (sum, id) => sum + unloadingS(shipmentById.get(id), loc),
          0,
        );
      const start = Math.max(ready, st.startS);
      if (!slipReported && start > st.startS + TIME_TOLERANCE_S) {
        slipReported = true;
        add(
          'timeline_inconsistent',
          `Los tiempos del motor no alcanzan con nuestra matriz: la parada empieza ${fmt(start)} y no ${fmt(st.startS)}.`,
          { vehicleId: vId },
        );
      }
      const end = start + serviceS;
      sim.push({ ...st, simArrivalS: arrive, simStartS: start, simEndS: end });
      depart = end;
      currentLoc = loc;
    }

    const usedShipments = stops.flatMap((s) => (s.kind === 'delivery' ? s.shipmentIds : []));
    const used = usedShipments.length > 0;
    const startS = first?.endS ?? vehicle.shift.startS;
    const endStop = [...sim].reverse().find((s) => s.kind === 'end');
    const endS = endStop?.simArrivalS ?? startS;
    const overtimeS = Math.max(0, endS - vehicle.shift.endS);

    if (used) {
      if (startS < vehicle.shift.startS - TIME_TOLERANCE_S) {
        add('shift_violation', `Sale a las ${fmt(startS)}, antes del inicio de jornada.`, {
          vehicleId: vId,
        });
      }
      if (endS > vehicle.shift.endS + vehicle.maxOvertimeS + TIME_TOLERANCE_S) {
        add('shift_violation', `Regresa a las ${fmt(endS)}, después del máximo de horas extra.`, {
          vehicleId: vId,
        });
      } else if (overtimeS > TIME_TOLERANCE_S) {
        add('overtime_used', `Usa ${Math.round(overtimeS / 60)} min de horas extra.`, {
          vehicleId: vId,
        });
      }
      checkLunch(sim, vehicle, startS, endS);
    }

    const trips = buildTrips(sim, vehicle, type);
    for (const trip of trips) checkTrip(trip, vehicle, type);
    checkPairsAndWindows(sim, vehicle, type);

    return { vehicleId: vId, stops: sim, trips, used, distanceM, startS, endS, overtimeS };
  }

  function unloadingS(shipment: Shipment | undefined, locationId: string): number {
    if (!shipment) return 0;
    const forklift = destinationById.get(locationId)?.hasForklift ?? false;
    const perTonne = forklift
      ? problem.rules.unloadingPerTonneForkliftS
      : problem.rules.unloadingPerTonneManualS;
    return Math.round(problem.rules.unloadingFixedS + (perTonne * shipment.weightKg) / 1000);
  }

  function checkLunch(sim: SimulatedStop[], vehicle: Vehicle, startS: number, endS: number) {
    const rule = vehicle.lunchBreak;
    if (!rule) return;
    const ok = sim.find(
      (s) =>
        s.kind === 'break' &&
        s.simEndS - s.simStartS >= rule.durationS - TIME_TOLERANCE_S &&
        s.simStartS >= rule.earliestStartS - TIME_TOLERANCE_S &&
        s.simStartS <= rule.latestStartS + TIME_TOLERANCE_S,
    );
    if (!ok) {
      add('lunch_missing', 'No tiene la hora de comida dentro de la ventana permitida.', {
        vehicleId: vehicle.id,
      });
    } else if (ok.simStartS < startS || ok.simStartS > endS) {
      add(
        'lunch_outside_workday',
        'La comida quedó fuera del recorrido (antes de salir o después de volver).',
        {
          vehicleId: vehicle.id,
        },
      );
    }
  }

  /** Splits a route into trips: a trip starts with a pickup on an empty truck and ends when it is empty again. */
  function buildTrips(sim: SimulatedStop[], vehicle: Vehicle, type: VehicleType): Trip[] {
    const trips: Trip[] = [];
    const onboard = new Set<string>();
    let current: Trip | null = null;
    let prevLoc = sim[0]?.locationId ?? vehicle.homeLocationId;
    let weight = 0;
    let volume = 0;

    for (const st of sim.slice(1)) {
      const loc = st.locationId;
      if (loc !== null && current)
        current.distanceM += matrix.leg(vehicle.id, prevLoc, loc).distanceM;
      if (st.kind === 'pickup') {
        if (!current) {
          current = {
            index: trips.length + 1,
            shipmentIds: [],
            stops: [],
            deliveryStopCount: 0,
            maxWeightKg: 0,
            maxVolumeM3: 0,
            weightUtilizationPct: 0,
            volumeUtilizationPct: 0,
            distanceM: loc !== null ? matrix.leg(vehicle.id, prevLoc, loc).distanceM : 0,
            startS: st.simArrivalS,
            endS: st.simEndS,
          };
        }
        for (const id of st.shipmentIds) {
          const s = shipmentById.get(id);
          if (!s) continue;
          onboard.add(id);
          current.shipmentIds.push(id);
          weight += s.weightKg;
          volume += s.volumeM3;
        }
        current.maxWeightKg = Math.max(current.maxWeightKg, weight);
        current.maxVolumeM3 = Math.max(current.maxVolumeM3, volume);
      }
      if (current) current.stops.push(st);
      if (st.kind === 'delivery' && current) {
        const prevStop = current.stops.at(-2);
        if (!(prevStop?.kind === 'delivery' && prevStop.locationId === loc))
          current.deliveryStopCount += 1;
        for (const id of st.shipmentIds) {
          const s = shipmentById.get(id);
          if (!s || !onboard.delete(id)) continue;
          weight -= s.weightKg;
          volume -= s.volumeM3;
        }
        current.endS = st.simEndS;
        if (onboard.size === 0) {
          current.weightUtilizationPct = (100 * current.maxWeightKg) / type.payloadKg;
          current.volumeUtilizationPct = (100 * current.maxVolumeM3) / type.volumeM3;
          trips.push(current);
          current = null;
        }
      }
      if (loc !== null) prevLoc = loc;
    }
    // Return leg after the last delivery of each trip is attributed to that trip.
    for (const trip of trips) {
      const lastDelivery = [...trip.stops].reverse().find((s) => s.kind === 'delivery');
      const idx = lastDelivery ? sim.indexOf(lastDelivery) : -1;
      const next = sim.slice(idx + 1).find((s) => s.locationId !== null);
      if (lastDelivery?.locationId && next?.locationId) {
        trip.distanceM += matrix.leg(
          vehicle.id,
          lastDelivery.locationId,
          next.locationId,
        ).distanceM;
      }
    }
    return trips;
  }

  function checkTrip(trip: Trip, vehicle: Vehicle, type: VehicleType) {
    const vId = vehicle.id;
    const maxW = (type.payloadKg * problem.rules.maxWeightUtilizationPct) / 100;
    const maxV = (type.volumeM3 * problem.rules.maxVolumeUtilizationPct) / 100;
    if (trip.maxWeightKg > maxW + EPS) {
      add(
        'capacity_exceeded',
        `Viaje ${trip.index}: ${trip.maxWeightKg} kg supera el máximo de ${maxW} kg.`,
        {
          vehicleId: vId,
          tripIndex: trip.index,
        },
      );
    }
    if (trip.maxVolumeM3 > maxV + EPS) {
      add(
        'capacity_exceeded',
        `Viaje ${trip.index}: ${trip.maxVolumeM3.toFixed(2)} m³ supera el máximo de ${maxV.toFixed(2)} m³.`,
        {
          vehicleId: vId,
          tripIndex: trip.index,
        },
      );
    }
    if (trip.deliveryStopCount > problem.rules.maxDeliveryStopsPerTrip) {
      add(
        'too_many_deliveries',
        `Viaje ${trip.index}: ${trip.deliveryStopCount} entregas (máximo ${problem.rules.maxDeliveryStopsPerTrip}).`,
        { vehicleId: vId, tripIndex: trip.index },
      );
    }
    // Detour (H0b interpretation, pending confirmation): for each delivery of a consolidated trip,
    // distance travelled from the last pickup vs. the direct distance from that pickup.
    if (trip.deliveryStopCount >= 2) {
      const lastPickupIdx = trip.stops.map((s) => s.kind).lastIndexOf('pickup');
      const pickup = trip.stops[lastPickupIdx];
      let travelled = 0;
      let prev = pickup?.locationId ?? null;
      for (const st of trip.stops.slice(lastPickupIdx + 1)) {
        if (st.locationId === null || prev === null) continue;
        travelled += matrix.leg(vId, prev, st.locationId).distanceM;
        prev = st.locationId;
        if (st.kind !== 'delivery' || !pickup?.locationId) continue;
        const direct = matrix.leg(vId, pickup.locationId, st.locationId).distanceM;
        const limit = Math.min(
          (direct * problem.rules.maxDetourPct) / 100,
          problem.rules.maxDetourM,
        );
        if (travelled - direct > limit + 1) {
          add(
            'detour_exceeded',
            `Viaje ${trip.index}: desvío de ${((travelled - direct) / 1000).toFixed(1)} km para ${st.shipmentIds.join(', ')} (límite ${(limit / 1000).toFixed(1)} km).`,
            { vehicleId: vId, tripIndex: trip.index },
          );
        }
      }
    }
  }

  function checkPairsAndWindows(sim: SimulatedStop[], vehicle: Vehicle, type: VehicleType) {
    const vId = vehicle.id;
    const pickupAt = new Map<string, number>();
    const onboard = new Set<string>();
    for (const [i, st] of sim.entries()) {
      if (st.kind !== 'pickup' && st.kind !== 'delivery') continue;
      const loc = locationById.get(st.locationId!)!;
      const zones = zonesContaining(loc.point, problem.zones);
      for (const id of st.shipmentIds) {
        const s = shipmentById.get(id);
        if (!s) {
          add('unknown_reference', `Envío desconocido: ${id}.`, { vehicleId: vId });
          continue;
        }
        if (st.kind === 'pickup') {
          if (s.pickupLocationId !== st.locationId) {
            add('pickup_delivery_mismatch', 'Se recoge en un lugar distinto a su origen.', {
              vehicleId: vId,
              shipmentId: id,
            });
          }
          if (pickupAt.has(id))
            add('shipment_duplicated', 'Se recoge dos veces.', { vehicleId: vId, shipmentId: id });
          pickupAt.set(id, i);
          for (const other of onboard) {
            const o = shipmentById.get(other)!;
            const clash = s.categoryIds.some((a) =>
              o.categoryIds.some((b) => incompatible.has(`${a}|${b}`)),
            );
            if (clash) {
              add('incompatible_cargo', `Carga incompatible a bordo junto con ${other}.`, {
                vehicleId: vId,
                shipmentId: id,
              });
            }
          }
          onboard.add(id);
          if (!inWindows(st.simStartS, s.pickupTimeWindows)) {
            add(
              'time_window_violation',
              `Carga a las ${fmt(st.simStartS)}, fuera del horario del origen.`,
              {
                vehicleId: vId,
                shipmentId: id,
              },
            );
          }
        } else {
          if (s.deliveryLocationId !== st.locationId) {
            add('pickup_delivery_mismatch', 'Se entrega en un lugar distinto a su destino.', {
              vehicleId: vId,
              shipmentId: id,
            });
          }
          if (!pickupAt.has(id)) {
            add('pickup_delivery_mismatch', 'Se entrega sin haberse recogido antes.', {
              vehicleId: vId,
              shipmentId: id,
            });
          }
          onboard.delete(id);
          if (!inWindows(st.simStartS, s.deliveryTimeWindows)) {
            add(
              'time_window_violation',
              `Entrega a las ${fmt(st.simStartS)}, fuera de la ventana de recepción.`,
              { vehicleId: vId, shipmentId: id },
            );
          }
          if (!s.allowedVehicleIds.includes(vId)) {
            add(
              'vehicle_not_allowed',
              'El vehículo no está entre los permitidos para este envío.',
              {
                vehicleId: vId,
                shipmentId: id,
              },
            );
          }
        }
        const access = permanentAccessViolations(
          type,
          st.kind === 'delivery' ? destinationById.get(st.locationId!) : undefined,
          zones,
        );
        for (const reason of access)
          add('access_violation', `No puede llegar: ${reason}.`, {
            vehicleId: vId,
            shipmentId: id,
          });
      }
      for (const ban of timeBans(type, zones, problem.dayOfWeek)) {
        if (st.simStartS < ban.endS && st.simEndS > ban.startS) {
          add(
            'zone_time_ban',
            `Opera en zona restringida de ${fmt(ban.startS)} a ${fmt(ban.endS)} (de ${fmt(st.simStartS)} a ${fmt(st.simEndS)}).`,
            { vehicleId: vId },
          );
        }
      }
    }
    for (const id of onboard) {
      add('pickup_delivery_mismatch', 'Se recoge pero nunca se entrega.', {
        vehicleId: vId,
        shipmentId: id,
      });
    }
  }
}

function inWindows(t: number, windows: { startS: number; endS: number }[]): boolean {
  return windows.some((w) => t >= w.startS - TIME_TOLERANCE_S && t <= w.endS + TIME_TOLERANCE_S);
}
