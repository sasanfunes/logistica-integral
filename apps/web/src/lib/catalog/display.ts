import { formatDuration, formatLocalDate, formatLocalDateTime } from '@li/shared';
import type { SelectOption } from '@/components/ui/select';
import { formatWeekdays, type FieldDef } from '@/lib/catalog/fields';
import { asText, isBlank } from '@/lib/catalog/values';

export interface DisplayContext {
  /** IANA zone of the country (dates and times are shown in it). */
  timeZone: string;
  /** Options of enum/reference fields, as the form gets them. */
  options: Readonly<Record<string, readonly SelectOption[]>>;
}

const EMPTY = '—';

function number(value: unknown, maxFractionDigits: number): string {
  return Number(value).toLocaleString('es-HN', { maximumFractionDigits: maxFractionDigits });
}

/**
 * A field's value as read-only text for the record sheet («ficha»): option labels instead of
 * ids, local dates and times, units, «Sí»/«No». References with a group read «Choloma, Cortés».
 */
export function displayValue(
  field: FieldDef,
  row: Record<string, unknown>,
  ctx: DisplayContext,
): string {
  const value = row[field.name];
  const input = field.input;
  switch (input.kind) {
    case 'boolean':
      return value === true ? 'Sí' : 'No';
    case 'weekdays':
      return formatWeekdays(Array.isArray(value) ? (value as (number | string)[]) : []);
    case 'point':
      return isBlank(row.lat) || isBlank(row.lng)
        ? EMPTY
        : `${number(row.lat, 6)}, ${number(row.lng, 6)}`;
    case 'minutes':
      return typeof value === 'number' ? formatDuration(value) : EMPTY;
    case 'time':
      return typeof value === 'string' ? value.slice(0, 5) : EMPTY;
    case 'date':
      return typeof value === 'string' ? formatLocalDate(value) : EMPTY;
    case 'datetime':
      return typeof value === 'string' ? formatLocalDateTime(new Date(value), ctx.timeZone) : EMPTY;
    case 'enum': {
      const option = input.options.find((o) => o.value === asText(value));
      return option?.label ?? EMPTY;
    }
    case 'reference': {
      if (isBlank(value)) return input.emptyLabel ?? EMPTY;
      const option = ctx.options[field.name]?.find((o) => o.value === asText(value));
      if (!option) return EMPTY;
      return option.group ? `${option.label}, ${option.group}` : option.label;
    }
    case 'decimal':
    case 'integer': {
      if (isBlank(value)) return EMPTY;
      const shown = number(value, input.kind === 'decimal' ? input.scale : 0);
      return input.unit ? `${shown} ${input.unit}` : shown;
    }
    case 'text':
    case 'textarea':
      return isBlank(value) || value === '' ? EMPTY : asText(value);
  }
}
