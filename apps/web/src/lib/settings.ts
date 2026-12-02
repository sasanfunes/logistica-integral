import type { Enums, Json } from '@li/db-types';
import { formatDistance, timeOfDaySchema } from '@li/shared';

export type SettingValueType = Enums<'setting_value_type'>;
export type SettingScope = Enums<'setting_scope'>;

export interface SettingConstraints {
  min?: number;
  max?: number;
  options?: string[];
}

export interface SettingDefinition {
  key: string;
  category: string;
  value_type: SettingValueType;
  unit: string | null;
  label_es: string;
  description_es: string;
  allowed_scopes: SettingScope[];
  constraints: SettingConstraints;
}

export const SCOPE_LABELS: Record<SettingScope, string> = {
  global: 'Global',
  country: 'País',
  region: 'Región',
  organization: 'Empresa',
};

export const CATEGORY_LABELS: Record<string, string> = {
  planning: 'Planeación',
  capacity: 'Capacidad',
  service: 'Tiempos de servicio',
  shift: 'Jornada',
  solver: 'Motor de planeación',
  replan: 'Replaneación',
  routing: 'Rutas',
  execution: 'Ejecución',
  notifications: 'Notificaciones',
  costs: 'Costos',
  pricing: 'Precios',
  billing: 'Prefacturación',
  retention: 'Retención de datos',
};

/** Spanish labels for enum options (the stored value stays the code). */
export const OPTION_LABELS: Record<string, string> = {
  per_freight: 'Por flete',
  monthly: 'Mensual',
  google_route_optimization: 'Google Route Optimization',
  here_tour_planning: 'HERE Tour Planning',
  ortools: 'OR-Tools',
  none: 'Ninguno',
};

export function parseConstraints(value: Json): SettingConstraints {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: SettingConstraints = {};
  if (typeof value.min === 'number') out.min = value.min;
  if (typeof value.max === 'number') out.max = value.max;
  if (Array.isArray(value.options))
    out.options = value.options.filter((o): o is string => typeof o === 'string');
  return out;
}

// --------------------------------------------------------------------------------------
// Units for durations and distances (entered in a friendly unit, stored in s / m)
// --------------------------------------------------------------------------------------

export const DURATION_UNITS = [
  { value: 's', label: 'segundos', factor: 1 },
  { value: 'min', label: 'minutos', factor: 60 },
  { value: 'h', label: 'horas', factor: 3600 },
  { value: 'd', label: 'días', factor: 86_400 },
] as const;

export const DISTANCE_UNITS = [
  { value: 'm', label: 'metros', factor: 1 },
  { value: 'km', label: 'kilómetros', factor: 1000 },
] as const;

type UnitList = readonly { value: string; label: string; factor: number }[];

function unitsFor(type: SettingValueType): UnitList | null {
  if (type === 'duration_s') return DURATION_UNITS;
  if (type === 'distance_m') return DISTANCE_UNITS;
  return null;
}

/** Largest unit that represents the value exactly (90 days, not 7,776,000 s). */
export function splitAmount(
  type: SettingValueType,
  value: number,
): { amount: string; unit: string } {
  const units = unitsFor(type);
  if (!units) return { amount: String(value), unit: '' };
  const unit = [...units].reverse().find((u) => value !== 0 && value % u.factor === 0) ?? units[0];
  return { amount: String(value / (unit?.factor ?? 1)), unit: unit?.value ?? '' };
}

export function formatSettingValue(
  def: Pick<SettingDefinition, 'value_type'>,
  value: Json,
): string {
  switch (def.value_type) {
    case 'boolean':
      return value === true ? 'Sí' : 'No';
    case 'percent':
      return typeof value === 'number' ? `${value.toLocaleString('es-HN')} %` : '—';
    case 'duration_s': {
      if (typeof value !== 'number') return '—';
      const { amount, unit } = splitAmount('duration_s', value);
      const label = DURATION_UNITS.find((u) => u.value === unit)?.label ?? 's';
      return `${Number(amount).toLocaleString('es-HN')} ${Number(amount) === 1 ? label.replace(/s$/, '') : label}`;
    }
    case 'distance_m':
      return typeof value === 'number' ? formatDistance(value) : '—';
    case 'enum':
      return typeof value === 'string' ? (OPTION_LABELS[value] ?? value) : '—';
    case 'integer':
    case 'decimal':
      return typeof value === 'number' ? value.toLocaleString('es-HN') : '—';
    case 'time_of_day':
    case 'text':
      return typeof value === 'string' ? value : '—';
  }
}

/** Form input (strings) → jsonb value, or a Spanish message that says how to fix it. */
export function parseSettingInput(
  def: Pick<SettingDefinition, 'value_type' | 'constraints'>,
  input: { value?: string; amount?: string; unit?: string },
): { value: NonNullable<Json> } | { error: string } {
  const { min, max, options } = def.constraints;
  const value = (input.value ?? '').trim();
  switch (def.value_type) {
    case 'boolean':
      if (value !== 'true' && value !== 'false') return { error: 'Elige Sí o No.' };
      return { value: value === 'true' };
    case 'text':
      if (!value) return { error: 'Escribe un valor.' };
      return { value };
    case 'time_of_day':
      if (!timeOfDaySchema.safeParse(value).success)
        return { error: 'Escribe una hora válida (HH:MM).' };
      return { value };
    case 'enum':
      if (!options?.includes(value)) return { error: 'Elige una opción de la lista.' };
      return { value };
    case 'integer':
    case 'decimal':
    case 'percent':
    case 'duration_s':
    case 'distance_m': {
      const units = unitsFor(def.value_type);
      const raw = (units ? (input.amount ?? '') : value).replace(/[\s,]/g, '');
      if (!/^-?\d+(\.\d+)?$/.test(raw)) return { error: 'Escribe un número.' };
      const factor = units ? units.find((u) => u.value === input.unit)?.factor : 1;
      if (!factor) return { error: 'Elige la unidad.' };
      const n = Number(raw) * factor;
      const integer = def.value_type !== 'decimal' && def.value_type !== 'percent';
      if (integer && !Number.isInteger(n)) {
        return {
          error: units
            ? 'El valor debe dar un número entero de la unidad base (segundos o metros).'
            : 'Escribe un número entero.',
        };
      }
      if (n < 0 && (def.value_type === 'duration_s' || def.value_type === 'distance_m'))
        return { error: 'No puede ser negativo.' };
      if (min !== undefined && n < min)
        return { error: `Debe ser al menos ${formatBound(def.value_type, min)}.` };
      if (max !== undefined && n > max)
        return { error: `Debe ser como máximo ${formatBound(def.value_type, max)}.` };
      if (def.value_type === 'percent' && max === undefined && (n < 0 || n > 100))
        return { error: 'Debe estar entre 0 y 100.' };
      return { value: n };
    }
  }
}

function formatBound(type: SettingValueType, n: number): string {
  return formatSettingValue({ value_type: type }, n);
}
