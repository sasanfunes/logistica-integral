import { TZDate } from '@date-fns/tz';
import { z } from './zod';

const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/;
const LOCAL_DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Local wall-clock time "HH:MM" (24 h). Time zone comes from the country/region, never hard-coded. */
export const timeOfDaySchema = z
  .string()
  .regex(TIME_OF_DAY, { message: 'Hora inválida: use el formato HH:MM de 24 horas (ej. 16:00).' });

/** Local calendar date "YYYY-MM-DD". */
export const localDateSchema = z
  .string()
  .regex(LOCAL_DATE, { message: 'Fecha inválida: use el formato AAAA-MM-DD.' });

export const timeZoneSchema = z
  .string()
  .refine(isValidTimeZone, { message: 'Zona horaria IANA inválida.' });

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** "HH:MM" → seconds since local midnight. */
export function timeOfDayToSeconds(value: string): number {
  const [h, m] = timeOfDaySchema.parse(value).split(':').map(Number) as [number, number];
  return h * 3600 + m * 60;
}

/** Seconds since local midnight → "HH:MM". */
export function secondsToTimeOfDay(seconds: number): string {
  if (!Number.isInteger(seconds) || seconds < 0 || seconds >= 86_400) {
    throw new RangeError(`seconds out of range: ${seconds}`);
  }
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Local date + local time in an IANA zone → absolute instant. */
export function zonedToUtc(localDate: string, timeOfDay: string, timeZone: string): Date {
  const [y, mo, d] = localDateSchema.parse(localDate).split('-').map(Number) as [
    number,
    number,
    number,
  ];
  const seconds = timeOfDayToSeconds(timeOfDay);
  const zoned = new TZDate(
    y,
    mo - 1,
    d,
    Math.floor(seconds / 3600),
    (seconds % 3600) / 60,
    timeZone,
  );
  return new Date(zoned.getTime());
}

/** Absolute instant → local calendar date "YYYY-MM-DD" in an IANA zone. */
export function toLocalDate(instant: Date, timeZone: string): string {
  const zoned = new TZDate(instant.getTime(), timeZone);
  const y = zoned.getFullYear();
  const m = String(zoned.getMonth() + 1).padStart(2, '0');
  const d = String(zoned.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Adds whole days to a local calendar date (calendar arithmetic, zone-independent). */
export function addLocalDays(localDate: string, days: number): string {
  const [y, mo, d] = localDateSchema.parse(localDate).split('-').map(Number) as [
    number,
    number,
    number,
  ];
  const date = new Date(Date.UTC(y, mo - 1, d + days));
  return date.toISOString().slice(0, 10);
}

/** Absolute instant → local date and time ("YYYY-MM-DD", "HH:MM") in an IANA zone. */
export function toLocalDateTime(instant: Date, timeZone: string): { date: string; time: string } {
  const zoned = new TZDate(instant.getTime(), timeZone);
  const h = String(zoned.getHours()).padStart(2, '0');
  const m = String(zoned.getMinutes()).padStart(2, '0');
  return { date: toLocalDate(instant, timeZone), time: `${h}:${m}` };
}

const MONTHS_ES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

/** Design-system date format: "05 nov 2026" (local calendar date "YYYY-MM-DD"). */
export function formatLocalDate(localDate: string): string {
  const [y, m, d] = localDateSchema.parse(localDate).split('-') as [string, string, string];
  return `${d} ${MONTHS_ES[Number(m) - 1] ?? m} ${y}`;
}

/** Design-system date-time format: "05 nov 2026 · 14:30" in the given zone. */
export function formatLocalDateTime(instant: Date, timeZone: string): string {
  const { date, time } = toLocalDateTime(instant, timeZone);
  return `${formatLocalDate(date)} · ${time}`;
}
