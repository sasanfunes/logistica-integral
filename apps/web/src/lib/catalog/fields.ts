import { localDateSchema, timeOfDaySchema, toLocalDateTime, z, zonedToUtc } from '@li/shared';
import type { SelectOption } from '@/components/ui/select';
import { asText, isBlank } from '@/lib/catalog/values';

/** Option lists loaded on the server (through RLS) for reference fields. */
export type OptionSource =
  | 'countries'
  | 'organizations'
  | 'group_companies'
  | 'regions'
  | 'sites'
  | 'vehicle_types'
  | 'vehicles'
  | 'cost_profiles'
  | 'drivers'
  | 'product_categories'
  | 'profiles'
  /** Grouped by department. */
  | 'municipalities';

/**
 * Form inputs. Everything here is serializable (sent to the client form), so patterns are
 * strings and messages are plain Spanish text.
 */
export type FieldInput =
  | {
      kind: 'text';
      maxLength?: number;
      pattern?: string;
      patternMessage?: string;
      uppercase?: boolean;
      lowercase?: boolean;
      placeholder?: string;
    }
  | { kind: 'textarea' }
  | {
      kind: 'decimal';
      unit?: string;
      min?: number;
      exclusiveMin?: boolean;
      max?: number;
      scale: number;
    }
  | { kind: 'integer'; unit?: string; min?: number; max?: number }
  /** Entered in minutes, stored in seconds. */
  | { kind: 'minutes'; min?: number }
  | { kind: 'boolean' }
  | { kind: 'enum'; options: readonly SelectOption[] }
  | { kind: 'reference'; source: OptionSource; emptyLabel?: string }
  | { kind: 'date' }
  | { kind: 'time' }
  /** Local date-time in the country's zone, stored as timestamptz. */
  | { kind: 'datetime' }
  /** ISO weekdays 1 (Monday) … 7 (Sunday), stored as smallint[]. */
  | { kind: 'weekdays' }
  /** Latitude/longitude inputs stored as geography(Point); the row exposes lat/lng. */
  | { kind: 'point' };

export interface FieldDef {
  /** Database column (for `point`: the geography column; inputs are `lat` and `lng`). */
  name: string;
  label: string;
  required?: boolean;
  hint?: string;
  input: FieldInput;
  /** Takes the whole row of the form grid. */
  wide?: boolean;
  /** Value used for new records. */
  defaultValue?: string | boolean | readonly string[];
}

export const WEEKDAYS: readonly SelectOption[] = [
  { value: '1', label: 'Lun' },
  { value: '2', label: 'Mar' },
  { value: '3', label: 'Mié' },
  { value: '4', label: 'Jue' },
  { value: '5', label: 'Vie' },
  { value: '6', label: 'Sáb' },
  { value: '7', label: 'Dom' },
];

/**
 * Short list of ISO weekdays for tables: runs of three or more collapse into a range
 * («Lun–Sáb»), the rest are listed («Lun, Mié, Vie»); all seven read «Todos los días».
 */
export function formatWeekdays(days: readonly (number | string)[]): string {
  const sorted = [...new Set(days.map(Number))]
    .filter((d) => Number.isInteger(d) && d >= 1 && d <= 7)
    .sort((a, b) => a - b);
  if (sorted.length === 0) return '—';
  if (sorted.length === 7) return 'Todos los días';
  const name = (d: number): string => WEEKDAYS[d - 1]?.label ?? '';
  const runs: number[][] = [];
  for (const d of sorted) {
    const run = runs.at(-1);
    if (run && run.at(-1) === d - 1) run.push(d);
    else runs.push([d]);
  }
  return runs
    .map((run) =>
      run.length >= 3
        ? `${name(run[0] ?? 0)}–${name(run.at(-1) ?? 0)}`
        : run.map((d) => name(d)).join(', '),
    )
    .join(', ');
}

export const REQUIRED_MESSAGE = 'Este dato es obligatorio.';

/** Raw form input: one string per field (string[] for weekdays). */
export type RawValues = Record<string, string | string[] | undefined>;

export interface SchemaContext {
  /** IANA zone of the country (from countries.time_zone, never hard-coded). */
  timeZone: string;
}

function str(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

function numberText(value: string): string {
  // Accept "12,500.50" (thousands separators) and spaces.
  return value.replace(/[\s,]/g, '');
}

type Issue = (message: string) => never;

/** Parses one field from raw form input to its database value; throws via `fail`. */
function parseField(field: FieldDef, raw: RawValues, ctx: SchemaContext, fail: Issue): unknown {
  const input = field.input;
  const value = str(raw[field.name]);
  const empty = value === '';

  if (input.kind === 'boolean') return value === 'on' || value === 'true';
  if (input.kind === 'weekdays') {
    const list = (
      Array.isArray(raw[field.name]) ? raw[field.name] : value ? [value] : []
    ) as string[];
    const days = [...new Set(list.map(Number))].sort((a, b) => a - b);
    if (days.some((d) => !Number.isInteger(d) || d < 1 || d > 7))
      fail('Día de la semana inválido.');
    if (field.required && days.length === 0) fail('Marca al menos un día.');
    return days;
  }
  if (input.kind === 'point') {
    const lat = numberText(str(raw.lat));
    const lng = numberText(str(raw.lng));
    if (!lat || !lng) {
      if (field.required) fail('Escribe la latitud y la longitud.');
      return null;
    }
    const la = Number(lat);
    const lo = Number(lng);
    if (!Number.isFinite(la) || la < -90 || la > 90) fail('La latitud debe estar entre -90 y 90.');
    if (!Number.isFinite(lo) || lo < -180 || lo > 180)
      fail('La longitud debe estar entre -180 y 180.');
    return `SRID=4326;POINT(${lo} ${la})`;
  }

  if (empty) {
    if (field.required) fail(REQUIRED_MESSAGE);
    return null;
  }

  switch (input.kind) {
    case 'text': {
      let v = value;
      if (input.uppercase) v = v.toUpperCase();
      if (input.lowercase) v = v.toLowerCase();
      if (input.maxLength && v.length > input.maxLength)
        fail(`Usa como máximo ${input.maxLength} caracteres.`);
      if (input.pattern && !new RegExp(input.pattern).test(v))
        fail(input.patternMessage ?? 'Formato no válido.');
      return v;
    }
    case 'textarea':
      return value;
    case 'decimal': {
      const v = numberText(value);
      if (!/^-?\d+(\.\d+)?$/.test(v)) fail('Escribe un número, por ejemplo 1250.50.');
      const decimals = v.split('.')[1]?.length ?? 0;
      if (decimals > input.scale) fail(`Usa como máximo ${input.scale} decimales.`);
      const n = Number(v);
      if (input.min !== undefined && (input.exclusiveMin ? n <= input.min : n < input.min)) {
        fail(
          input.exclusiveMin
            ? `Debe ser mayor que ${input.min}.`
            : `Debe ser al menos ${input.min}.`,
        );
      }
      if (input.max !== undefined && n > input.max) fail(`Debe ser como máximo ${input.max}.`);
      return v; // numeric stays a decimal string (never float arithmetic)
    }
    case 'integer': {
      const v = numberText(value);
      if (!/^-?\d+$/.test(v)) fail('Escribe un número entero.');
      const n = Number(v);
      if (input.min !== undefined && n < input.min) fail(`Debe ser al menos ${input.min}.`);
      if (input.max !== undefined && n > input.max) fail(`Debe ser como máximo ${input.max}.`);
      return n;
    }
    case 'minutes': {
      const v = numberText(value);
      if (!/^\d+(\.\d+)?$/.test(v)) fail('Escribe los minutos, por ejemplo 45.');
      const seconds = Math.round(Number(v) * 60);
      if (seconds < (input.min ?? 1) * 60) fail(`Debe ser al menos ${input.min ?? 1} minuto(s).`);
      return seconds;
    }
    case 'enum':
      if (!input.options.some((o) => o.value === value)) fail('Elige una opción de la lista.');
      return value;
    case 'reference':
      if (!z.uuid().safeParse(value).success) fail('Elige una opción de la lista.');
      return value;
    case 'date':
      if (!localDateSchema.safeParse(value).success) fail('Escribe una fecha válida.');
      return value;
    case 'time':
      if (!timeOfDaySchema.safeParse(value.slice(0, 5)).success)
        fail('Escribe una hora válida (HH:MM).');
      return value.slice(0, 5);
    case 'datetime': {
      const [date, time] = value.split('T');
      if (
        !date ||
        !time ||
        !localDateSchema.safeParse(date).success ||
        !timeOfDaySchema.safeParse(time.slice(0, 5)).success
      ) {
        fail('Escribe una fecha y hora válidas.');
      }
      return zonedToUtc(date ?? '', (time ?? '').slice(0, 5), ctx.timeZone).toISOString();
    }
  }
}

/** Zod schema that turns raw form input into a database payload (Spanish messages). */
export function buildSchema(
  fields: readonly FieldDef[],
  ctx: SchemaContext,
): z.ZodType<Record<string, unknown>, RawValues> {
  return z.custom<RawValues>().transform((raw, zctx) => {
    const out: Record<string, unknown> = {};
    for (const field of fields) {
      try {
        out[field.name] = parseField(field, raw, ctx, (message) => {
          throw new FieldError(message);
        });
      } catch (e) {
        if (!(e instanceof FieldError)) throw e;
        zctx.addIssue({
          code: 'custom',
          message: e.message,
          path: [field.input.kind === 'point' ? 'lat' : field.name],
        });
      }
    }
    return out;
  });
}

class FieldError extends Error {}

/** Raw form input from FormData (weekdays keep every checked value). */
export function rawValues(fields: readonly FieldDef[], formData: FormData): RawValues {
  const out: RawValues = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === 'string' && !key.startsWith('$ACTION')) out[key] = value;
  }
  for (const f of fields) {
    if (f.input.kind === 'weekdays') out[f.name] = formData.getAll(f.name).map(String);
  }
  return out;
}

/** Form value(s) as the client form expects them. */
export type FormDefaults = Record<string, string | string[] | boolean>;

/** Database row → initial form values. */
export function rowToDefaults(
  fields: readonly FieldDef[],
  row: Record<string, unknown> | null,
  ctx: SchemaContext,
): FormDefaults {
  const out: FormDefaults = {};
  for (const f of fields) {
    if (!row) {
      if (f.defaultValue !== undefined) {
        out[f.name] =
          typeof f.defaultValue === 'string' || typeof f.defaultValue === 'boolean'
            ? f.defaultValue
            : [...f.defaultValue];
      }
      continue;
    }
    const v = row[f.name];
    switch (f.input.kind) {
      case 'boolean':
        out[f.name] = v === true;
        break;
      case 'weekdays':
        out[f.name] = Array.isArray(v) ? v.map(String) : [];
        break;
      case 'point':
        out.lat = isBlank(row.lat) ? '' : asText(row.lat);
        out.lng = isBlank(row.lng) ? '' : asText(row.lng);
        break;
      case 'minutes':
        out[f.name] = typeof v === 'number' ? String(v / 60) : '';
        break;
      case 'time':
        out[f.name] = typeof v === 'string' ? v.slice(0, 5) : '';
        break;
      case 'datetime': {
        if (typeof v === 'string') {
          const { date, time } = toLocalDateTime(new Date(v), ctx.timeZone);
          out[f.name] = `${date}T${time}`;
        } else out[f.name] = '';
        break;
      }
      case 'text':
      case 'textarea':
      case 'decimal':
      case 'integer':
      case 'enum':
      case 'reference':
      case 'date':
        out[f.name] = isBlank(v) ? '' : asText(v);
        break;
    }
  }
  return out;
}
