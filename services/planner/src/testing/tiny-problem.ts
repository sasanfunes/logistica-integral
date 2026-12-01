// Test fixtures: a hand-made problem with exact numbers, plus a helper that schedules a
// stop sequence as early as possible so tests can build valid routes and then break them.
import type { PlanningProblem, RouteStop, VehicleRoute } from '../domain';

const H = (h: number, m = 0) => h * 3600 + m * 60;
export { H };

const ORDER = ['S1', 'S2', 'D1', 'D2', 'D3', 'DZ', 'DN'] as const;
const DIST: Record<string, number> = {
  'S1-S2': 15000,
  'S1-D1': 20000,
  'S1-D2': 21000,
  'S1-D3': 18000,
  'S1-DZ': 5000,
  'S1-DN': 9000,
  'S2-D1': 12000,
  'S2-D2': 13000,
  'S2-D3': 6000,
  'S2-DZ': 16000,
  'S2-DN': 7000,
  'D1-D2': 2000,
  'D1-D3': 14000,
  'D1-DZ': 22000,
  'D1-DN': 15000,
  'D2-D3': 15000,
  'D2-DZ': 23000,
  'D2-DN': 16000,
  'D3-DZ': 19000,
  'D3-DN': 8000,
  'DZ-DN': 10000,
};
const dist = (a: string, b: string) => (a === b ? 0 : (DIST[`${a}-${b}`] ?? DIST[`${b}-${a}`])!);
const distancesM = ORDER.map((a) => ORDER.map((b) => dist(a, b)));
const durationsS = distancesM.map((row) => row.map((d) => Math.round(d / 10)));

export function tinyProblem(): PlanningProblem {
  const window = [{ startS: H(8), endS: H(17) }];
  return {
    id: 'tiny',
    kind: 'daily',
    regionCode: 'TST',
    operatingDate: '2026-12-03',
    dayOfWeek: 4,
    timeZone: 'America/Tegucigalpa',
    timeOrigin: '2026-12-03T06:00:00.000Z',
    currency: 'HNL',
    locations: [
      { id: 'S1', name: 'Sitio 1', kind: 'site', point: { lat: 15.6, lng: -87.96 } },
      { id: 'S2', name: 'Sitio 2', kind: 'site', point: { lat: 15.53, lng: -87.98 } },
      { id: 'D1', name: 'Destino 1', kind: 'destination', point: { lat: 15.4, lng: -87.8 } },
      { id: 'D2', name: 'Destino 2', kind: 'destination', point: { lat: 15.39, lng: -87.79 } },
      { id: 'D3', name: 'Destino 3', kind: 'destination', point: { lat: 15.45, lng: -87.9 } },
      {
        id: 'DZ',
        name: 'Destino en zona',
        kind: 'destination',
        point: { lat: 15.61, lng: -87.95 },
      },
      {
        id: 'DN',
        name: 'Destino calle angosta',
        kind: 'destination',
        point: { lat: 15.49, lng: -87.97 },
      },
    ],
    sites: [
      {
        locationId: 'S1',
        hasForklift: true,
        loadingTimeS: 1200,
        loadingHours: [{ startS: H(7), endS: H(17) }],
      },
      {
        locationId: 'S2',
        hasForklift: false,
        loadingTimeS: 2700,
        loadingHours: [{ startS: H(7), endS: H(17) }],
      },
    ],
    destinations: ['D1', 'D2', 'D3', 'DZ', 'DN'].map((id) => ({
      locationId: id,
      hasForklift: id === 'D3',
      maxVehicleLengthM: id === 'DN' ? 7 : null,
      maxVehicleGrossWeightKg: null,
      allowedVehicleTypeIds: null,
    })),
    vehicleTypes: [
      {
        id: 'big',
        name: 'Plataforma 10 t',
        bodyType: 'flatbed',
        payloadKg: 10000,
        volumeM3: 35,
        overallLengthM: 9.3,
        widthM: 2.5,
        heightM: 3.1,
        grossWeightKg: 17000,
        axleCount: 2,
        isArticulated: false,
        matrixProfileId: 'mx_big',
      },
      {
        id: 'small',
        name: 'Plataforma 2.5 t',
        bodyType: 'flatbed',
        payloadKg: 2500,
        volumeM3: 14,
        overallLengthM: 6,
        widthM: 2.1,
        heightM: 2.6,
        grossWeightKg: 5000,
        axleCount: 2,
        isArticulated: false,
        matrixProfileId: 'mx_small',
      },
    ],
    vehicles: [
      {
        id: 'vBig',
        label: 'BIG-1',
        vehicleTypeId: 'big',
        homeLocationId: 'S1',
        shift: { startS: H(8), endS: H(17) },
        maxOvertimeS: 5400,
        lunchBreak: { durationS: 3600, earliestStartS: H(8), latestStartS: H(16) },
        costs: { fixedPerDay: 2640, perKm: 17, perHour: 0, overtimePerHour: 800 },
      },
      {
        id: 'vSmall',
        label: 'SMALL-1',
        vehicleTypeId: 'small',
        homeLocationId: 'S2',
        shift: { startS: H(8), endS: H(17) },
        maxOvertimeS: 5400,
        lunchBreak: { durationS: 3600, earliestStartS: H(8), latestStartS: H(16) },
        costs: { fixedPerDay: 1570, perKm: 9, perHour: 0, overtimePerHour: 450 },
      },
    ],
    shipments: [
      ship('A', 'S1', 'D1', 4000, 10, ['cat_mortero'], ['vBig'], window),
      ship('B', 'S1', 'D2', 3000, 8, ['cat_adhesivo'], ['vBig'], window),
      ship('C', 'S2', 'D3', 1000, 3, ['cat_pvc'], ['vSmall', 'vBig'], window),
      ship(
        'Z',
        'S1',
        'DZ',
        2000,
        5,
        ['cat_adhesivo'],
        ['vBig'],
        [
          { startS: H(8), endS: H(11) },
          { startS: H(14), endS: H(17) },
        ],
      ),
    ],
    categories: [
      { id: 'cat_mortero', name: 'Mortero' },
      { id: 'cat_adhesivo', name: 'Adhesivo' },
      { id: 'cat_pvc', name: 'PVC' },
    ],
    incompatibleCategoryPairs: [['cat_pvc', 'cat_mortero']],
    zones: [
      {
        id: 'Z',
        name: 'Zona de prueba',
        polygon: [
          { lat: 15.605, lng: -87.955 },
          { lat: 15.605, lng: -87.945 },
          { lat: 15.615, lng: -87.945 },
          { lat: 15.615, lng: -87.955 },
        ],
        rules: [
          {
            id: 'zr',
            description: 'Prohibido > 6 t de 11:00 a 14:00',
            maxGrossWeightKg: 6000,
            maxLengthM: null,
            forbiddenVehicleTypeIds: [],
            allowedVehicleTypeIds: null,
            activeWindows: [{ daysOfWeek: [1, 2, 3, 4, 5, 6], startS: H(11), endS: H(14) }],
          },
        ],
      },
    ],
    matrices: ['mx_big', 'mx_small'].map((profileId) => ({
      profileId,
      source: 'approximate_dev' as const,
      locationIds: [...ORDER],
      durationsS,
      distancesM,
    })),
    rules: {
      maxWeightUtilizationPct: 95,
      maxVolumeUtilizationPct: 90,
      maxDeliveryStopsPerTrip: 4,
      maxDetourPct: 25,
      maxDetourM: 15000,
      unloadingFixedS: 900,
      unloadingPerTonneManualS: 720,
      unloadingPerTonneForkliftS: 240,
    },
    solverTimeoutS: 10,
  };
}

function ship(
  key: string,
  from: string,
  to: string,
  kg: number,
  m3: number,
  cats: string[],
  allowed: string[],
  deliveryTimeWindows: { startS: number; endS: number }[],
) {
  return {
    id: key,
    requestId: `REQ-${key}`,
    organizationId: 'org',
    label: `Envío ${key}`,
    pickupLocationId: from,
    pickupTimeWindows: [{ startS: H(7), endS: H(17) }],
    deliveryLocationId: to,
    deliveryTimeWindows,
    deliveryDurationS: 0,
    weightKg: kg,
    volumeM3: m3,
    categoryIds: cats,
    allowedVehicleIds: allowed,
    unservedPenalty: 10000,
    promisedDate: '2026-12-03',
  };
}

type Step = `P:${string}` | `D:${string}` | 'BREAK' | `WAIT:${number}`;

/** Builds a route whose reported times are exactly the earliest feasible ones. */
export function asapRoute(
  problem: PlanningProblem,
  vehicleId: string,
  steps: Step[],
  departS = H(8),
): VehicleRoute {
  const v = problem.vehicles.find((x) => x.id === vehicleId)!;
  const ship = new Map(problem.shipments.map((s) => [s.id, s]));
  const idx = new Map<string, number>(ORDER.map((id, i) => [id, i]));
  const legS = (a: string, b: string) => durationsS[idx.get(a)!]![idx.get(b)!]!;
  const stops: RouteStop[] = [
    {
      kind: 'start',
      locationId: v.homeLocationId,
      shipmentIds: [],
      arrivalS: departS,
      startS: departS,
      endS: departS,
    },
  ];
  let loc = v.homeLocationId;
  let t = departS;
  let lastPickupSite: string | null = null;
  for (const step of steps) {
    if (step === 'BREAK') {
      stops.push({
        kind: 'break',
        locationId: null,
        shipmentIds: [],
        arrivalS: t,
        startS: t,
        endS: t + 3600,
      });
      t += 3600;
      continue;
    }
    if (step.startsWith('WAIT:')) {
      t = Math.max(t, Number(step.slice(5)));
      continue;
    }
    const [kind, id] = step.split(':') as ['P' | 'D', string];
    const s = ship.get(id)!;
    const to = kind === 'P' ? s.pickupLocationId : s.deliveryLocationId;
    const arrive = t + legS(loc, to);
    let start = arrive;
    let service = 0;
    if (kind === 'P') {
      if (lastPickupSite !== to)
        start += problem.sites.find((x) => x.locationId === to)!.loadingTimeS;
      lastPickupSite = to;
    } else {
      lastPickupSite = null;
      const forklift = problem.destinations.find((d) => d.locationId === to)!.hasForklift;
      service = Math.round(900 + ((forklift ? 240 : 720) * s.weightKg) / 1000);
    }
    stops.push({
      kind: kind === 'P' ? 'pickup' : 'delivery',
      locationId: to,
      shipmentIds: [id],
      arrivalS: arrive,
      startS: start,
      endS: start + service,
    });
    t = start + service;
    loc = to;
  }
  const back = t + legS(loc, v.homeLocationId);
  stops.push({
    kind: 'end',
    locationId: v.homeLocationId,
    shipmentIds: [],
    arrivalS: back,
    startS: back,
    endS: back,
  });
  return { vehicleId, stops };
}
