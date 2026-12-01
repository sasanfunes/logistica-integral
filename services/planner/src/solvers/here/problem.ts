// HERE Tour Planning API v3 — problem builder. Types never leave the here/ folder.
// Modelling notes (docs.here.com/tour-planning, verified via search extracts; see CLAUDE.md):
// - Goods are only available at their origin site, so every job is pickup + delivery.
//   Reloads restock ANY delivery job from ANY reload point, which would mix origins.
// - A custom matrix allows a single profile and no avoid areas, so HERE's own truck
//   routing is used, one profile per truck type with permanent zones as avoid areas.
// - No per-transition loading delay: pickup duration is a share of the site loading time.
// - No soft shift end: the shift ends at shift end + max overtime (overtime cost is
//   evaluated by our own cost function, not by HERE).
// - No unserved penalties: objectives are minimizeUnassigned then minimizeCost; urgency
//   goes in job priority (1 = due today or overdue, 2 = later).
import type { GeoPoint, PlanningProblem, Shipment, TimeWindow } from '../../domain';
import { ruleAlwaysActive, ruleRestricts } from '../../preprocess/access';
import { incompatibilityClasses, toRfc3339 } from '../common';

type HTimes = [string, string][];
interface HPlace {
  location: GeoPoint;
  duration: number;
  times: HTimes;
}

export interface HereProblem {
  fleet: {
    types: {
      id: string;
      profile: string;
      costs: { fixed: number; distance: number; time: number };
      shifts: {
        start: { time: string; location: GeoPoint };
        end: { time: string; location: GeoPoint };
        breaks?: { times: HTimes; duration: number }[];
      }[];
      capacity: number[];
      skills?: string[];
      amount: 1;
      mixingRestrictions?: { level: 'subTour'; restrictions: [string, string][] };
    }[];
    profiles: {
      name: string;
      type: 'truck';
      options: { grossWeight: number; height: number };
      avoid?: { areas: { type: 'polygon'; outer: GeoPoint[] }[] };
    }[];
  };
  plan: {
    jobs: {
      id: string;
      priority: 1 | 2;
      skills?: string[];
      category?: string;
      tasks: {
        pickups: { places: HPlace[]; demand: number[] }[];
        deliveries: { places: HPlace[]; demand: number[] }[];
      };
    }[];
  };
  objectives: { type: string }[];
  configuration: { termination: { maxTime: number; stagnationTime: number } };
}

export interface HereBuildOptions {
  /** HERE "mixingRestrictions" (exact schema pending verification against the OpenAPI spec). */
  useMixingRestrictions: boolean;
}

const MIN_PICKUP_SHARE = 0.25;

export function buildHereProblem(problem: PlanningProblem, opts: HereBuildOptions): HereProblem {
  const ts = (s: number) => toRfc3339(problem, s);
  const times = (ws: TimeWindow[]): HTimes => ws.map((w) => [ts(w.startS), ts(w.endS)]);
  const point = new Map(problem.locations.map((l) => [l.id, l.point]));
  const typeById = new Map(problem.vehicleTypes.map((t) => [t.id, t]));
  const vehicleById = new Map(problem.vehicles.map((v) => [v.id, v]));
  const siteById = new Map(problem.sites.map((s) => [s.locationId, s]));
  const { classOf, conflictingPairs } = incompatibilityClasses(problem);

  // Allowed vehicles → a skill per distinct allowed set (a job's skills must ALL be on the vehicle).
  const skillOfSet = new Map<string, string>();
  const skillsByVehicle = new Map<string, string[]>();
  for (const s of problem.shipments) {
    if (s.allowedVehicleIds.length === problem.vehicles.length) continue;
    const key = [...s.allowedVehicleIds].sort().join(',');
    if (!skillOfSet.has(key)) {
      const skill = `acceso_${skillOfSet.size + 1}`;
      skillOfSet.set(key, skill);
      for (const v of s.allowedVehicleIds)
        skillsByVehicle.set(v, [...(skillsByVehicle.get(v) ?? []), skill]);
    }
  }
  const jobSkill = (s: Shipment) =>
    s.allowedVehicleIds.length === problem.vehicles.length
      ? undefined
      : skillOfSet.get([...s.allowedVehicleIds].sort().join(','));

  const capacityOf = (typeId: string) => {
    const t = typeById.get(typeId)!;
    return [
      Math.floor((t.payloadKg * problem.rules.maxWeightUtilizationPct) / 100),
      Math.floor((t.volumeM3 * 1000 * problem.rules.maxVolumeUtilizationPct) / 100),
      problem.rules.maxDeliveryStopsPerTrip,
    ];
  };

  const types = problem.vehicles.map((v) => {
    const home = point.get(v.homeLocationId)!;
    const lunch = v.lunchBreak;
    const skills = skillsByVehicle.get(v.id);
    return {
      id: v.id,
      profile: `p_${v.vehicleTypeId}`,
      costs: {
        fixed: v.costs.fixedPerDay,
        distance: v.costs.perKm / 1000,
        // HERE needs a non-zero time cost when distance cost is zero; ours is per hour.
        time: v.costs.perHour / 3600,
      },
      shifts: [
        {
          start: { time: ts(v.shift.startS), location: home },
          end: { time: ts(v.shift.endS + v.maxOvertimeS), location: home },
          ...(lunch
            ? {
                breaks: [
                  {
                    times: [
                      [ts(lunch.earliestStartS), ts(lunch.latestStartS + lunch.durationS)],
                    ] as HTimes,
                    duration: lunch.durationS,
                  },
                ],
              }
            : {}),
        },
      ],
      capacity: capacityOf(v.vehicleTypeId),
      ...(skills ? { skills } : {}),
      amount: 1 as const,
      ...(opts.useMixingRestrictions && conflictingPairs.length > 0
        ? { mixingRestrictions: { level: 'subTour' as const, restrictions: conflictingPairs } }
        : {}),
    };
  });

  const profiles = problem.vehicleTypes.map((t) => {
    const areas = problem.zones
      .filter((z) => z.rules.some((r) => ruleAlwaysActive(r) && ruleRestricts(r, t)))
      .map((z) => ({ type: 'polygon' as const, outer: z.polygon }));
    return {
      name: `p_${t.id}`,
      type: 'truck' as const,
      options: { grossWeight: Math.round(t.grossWeightKg), height: Math.round(t.heightM * 100) },
      ...(areas.length > 0 ? { avoid: { areas } } : {}),
    };
  });

  const jobs = problem.shipments.map((s) => {
    const allowedPayloads = s.allowedVehicleIds.map(
      (id) => typeById.get(vehicleById.get(id)!.vehicleTypeId)!.payloadKg,
    );
    const share = Math.min(
      1,
      Math.max(MIN_PICKUP_SHARE, s.weightKg / Math.max(...allowedPayloads)),
    );
    const loading = siteById.get(s.pickupLocationId)?.loadingTimeS ?? 0;
    const demand = [Math.ceil(s.weightKg), Math.ceil(s.volumeM3 * 1000), 1];
    const skill = jobSkill(s);
    const cls = classOf.get(s.id) ?? null;
    const priority: 1 | 2 = s.promisedDate <= problem.operatingDate ? 1 : 2;
    return {
      id: s.id,
      priority,
      ...(skill ? { skills: [skill] } : {}),
      ...(opts.useMixingRestrictions && cls ? { category: cls } : {}),
      tasks: {
        pickups: [
          {
            places: [
              {
                location: point.get(s.pickupLocationId)!,
                duration: Math.round(loading * share),
                times: times(s.pickupTimeWindows),
              },
            ],
            demand,
          },
        ],
        deliveries: [
          {
            places: [
              {
                location: point.get(s.deliveryLocationId)!,
                duration: s.deliveryDurationS,
                times: times(s.deliveryTimeWindows),
              },
            ],
            demand,
          },
        ],
      },
    };
  });

  return {
    fleet: { types, profiles },
    plan: { jobs },
    objectives: [{ type: 'minimizeUnassigned' }, { type: 'minimizeCost' }],
    configuration: {
      termination: {
        maxTime: Math.min(240, problem.solverTimeoutS),
        stagnationTime: Math.min(10, problem.solverTimeoutS),
      },
    },
  };
}

/** HERE bills one transaction per location in the problem (shift start/end, job places). */
export function hereBillableLocations(here: HereProblem): number {
  const shiftPoints = here.fleet.types.reduce((n, t) => n + t.shifts.length * 2, 0);
  const jobPlaces = here.plan.jobs.reduce(
    (n, j) =>
      n +
      j.tasks.pickups.reduce((a, p) => a + p.places.length, 0) +
      j.tasks.deliveries.reduce((a, d) => a + d.places.length, 0),
    0,
  );
  return shiftPoints + jobPlaces;
}
