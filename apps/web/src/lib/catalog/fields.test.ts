import { describe, expect, it } from 'vitest';
import { buildSchema, formatWeekdays, rawValues, rowToDefaults, type FieldDef } from './fields';
import { RESOURCES } from './resources';

const ctx = { timeZone: 'America/Tegucigalpa' }; // fixture; the app reads countries.time_zone

const FIELDS: FieldDef[] = [
  {
    name: 'code',
    label: 'Código',
    required: true,
    input: {
      kind: 'text',
      uppercase: true,
      pattern: '^[A-Z0-9_-]{2,20}$',
      patternMessage: 'Formato de código.',
    },
  },
  {
    name: 'payload_kg',
    label: 'Carga',
    required: true,
    input: { kind: 'decimal', unit: 'kg', min: 0, exclusiveMin: true, scale: 2 },
  },
  { name: 'axles', label: 'Ejes', input: { kind: 'integer', min: 1, max: 12 } },
  { name: 'loading_time_s', label: 'Tiempo', required: true, input: { kind: 'minutes' } },
  { name: 'has_forklift', label: 'Montacargas', input: { kind: 'boolean' } },
  { name: 'days', label: 'Días', required: true, input: { kind: 'weekdays' } },
  { name: 'point', label: 'Ubicación', required: true, input: { kind: 'point' } },
  { name: 'starts_at', label: 'Desde', input: { kind: 'datetime' } },
  { name: 'region_id', label: 'Región', input: { kind: 'reference', source: 'regions' } },
];

describe('buildSchema', () => {
  it('turns form input into a database payload', () => {
    const result = buildSchema(FIELDS, ctx).safeParse({
      code: ' ods-cho ',
      payload_kg: '12,500.50',
      axles: '',
      loading_time_s: '45',
      has_forklift: 'on',
      days: ['3', '1', '1'],
      lat: '15.5040',
      lng: '-88.0250',
      starts_at: '2026-12-05T14:30',
      region_id: '',
    });
    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      code: 'ODS-CHO',
      payload_kg: '12500.50',
      axles: null,
      loading_time_s: 2700,
      has_forklift: true,
      days: [1, 3],
      point: 'SRID=4326;POINT(-88.025 15.504)',
      starts_at: '2026-12-05T20:30:00.000Z',
      region_id: null,
    });
  });

  it('explains every invalid field in Spanish', () => {
    const result = buildSchema(FIELDS, ctx).safeParse({
      code: 'x',
      payload_kg: '0',
      axles: '2.5',
      loading_time_s: '',
      days: [],
      lat: '95',
      lng: '-88',
      region_id: 'no-es-uuid',
    });
    expect(result.success).toBe(false);
    const messages = Object.fromEntries(
      (result.error?.issues ?? []).map((i) => [String(i.path[0]), i.message]),
    );
    expect(messages).toEqual({
      code: 'Formato de código.',
      payload_kg: 'Debe ser mayor que 0.',
      axles: 'Escribe un número entero.',
      loading_time_s: 'Este dato es obligatorio.',
      days: 'Marca al menos un día.',
      lat: 'La latitud debe estar entre -90 y 90.',
      region_id: 'Elige una opción de la lista.',
    });
  });

  it('rejects too many decimals (money keeps 2)', () => {
    const money: FieldDef[] = [
      {
        name: 'per_km',
        label: 'Por km',
        required: true,
        input: { kind: 'decimal', min: 0, scale: 2 },
      },
    ];
    expect(buildSchema(money, ctx).safeParse({ per_km: '12.345' }).success).toBe(false);
    expect(buildSchema(money, ctx).safeParse({ per_km: '12.34' }).data).toEqual({
      per_km: '12.34',
    });
  });
});

describe('rawValues and rowToDefaults', () => {
  it('keeps every checked weekday', () => {
    const fd = new FormData();
    fd.append('days', '1');
    fd.append('days', '5');
    fd.set('code', 'A1');
    expect(rawValues(FIELDS, fd)).toMatchObject({ days: ['1', '5'], code: 'A1' });
  });

  it('shows stored values in the form (local time, minutes, lat/lng)', () => {
    const defaults = rowToDefaults(
      FIELDS,
      {
        code: 'ODS',
        payload_kg: 12500.5,
        axles: null,
        loading_time_s: 2700,
        has_forklift: false,
        days: [1, 3],
        lat: 15.504,
        lng: -88.025,
        starts_at: '2026-12-05T20:30:00+00:00',
        region_id: null,
      },
      ctx,
    );
    expect(defaults).toEqual({
      code: 'ODS',
      payload_kg: '12500.5',
      axles: '',
      loading_time_s: '45',
      has_forklift: false,
      days: ['1', '3'],
      lat: '15.504',
      lng: '-88.025',
      starts_at: '2026-12-05T14:30',
      region_id: '',
    });
  });
});

describe('resource registry', () => {
  it('has unique slugs and valid parents/children', () => {
    const slugs = RESOURCES.map((r) => r.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const r of RESOURCES) {
      if (r.parent) expect(slugs).toContain(r.parent.slug);
      for (const c of r.children ?? [])
        expect(RESOURCES.find((x) => x.slug === c)?.parent?.slug).toBe(r.slug);
    }
  });

  it('every select includes the columns its form edits', () => {
    for (const r of RESOURCES) {
      for (const f of r.fields) {
        const column = f.input.kind === 'point' ? 'lat' : f.name;
        expect(r.select, `${r.slug}.${f.name}`).toMatch(new RegExp(`\\b${column}\\b`));
      }
    }
  });
});

describe('formatWeekdays', () => {
  it('collapses runs of three or more days into a range', () => {
    expect(formatWeekdays([1, 2, 3, 4, 5, 6])).toBe('Lun–Sáb');
    expect(formatWeekdays([1, 2, 3, 4, 5])).toBe('Lun–Vie');
  });
  it('lists short runs and loose days', () => {
    expect(formatWeekdays([1, 3, 5])).toBe('Lun, Mié, Vie');
    expect(formatWeekdays([6, 7])).toBe('Sáb, Dom');
    expect(formatWeekdays([1, 2, 3, 6])).toBe('Lun–Mié, Sáb');
  });
  it('reads every day and no day plainly, ignoring order, repeats and bad values', () => {
    expect(formatWeekdays([7, 6, 5, 4, 3, 2, 1])).toBe('Todos los días');
    expect(formatWeekdays([])).toBe('—');
    expect(formatWeekdays(['2', '1', '1', 9, '3'])).toBe('Lun–Mié');
  });
});
