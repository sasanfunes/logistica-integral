// Canonical units (SPEC §4): weight kg, volume m³, distance m, time s.
// Conversions only; formatting for UI lives in format helpers below.

export const KG_PER_TONNE = 1000;
export const METERS_PER_KM = 1000;
export const SECONDS_PER_MINUTE = 60;
export const SECONDS_PER_HOUR = 3600;
export const SECONDS_PER_DAY = 86_400;

export const tonnesToKg = (t: number): number => t * KG_PER_TONNE;
export const kgToTonnes = (kg: number): number => kg / KG_PER_TONNE;
export const kmToMeters = (km: number): number => km * METERS_PER_KM;
export const metersToKm = (m: number): number => m / METERS_PER_KM;
export const minutesToSeconds = (min: number): number => min * SECONDS_PER_MINUTE;
export const hoursToSeconds = (h: number): number => h * SECONDS_PER_HOUR;
export const secondsToHours = (s: number): number => s / SECONDS_PER_HOUR;

const DEFAULT_LOCALE = 'es-HN';

function formatNumber(value: number, maxFractionDigits: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: maxFractionDigits }).format(value);
}

/** 850 → "850 kg"; 12500 → "12.5 t". */
export function formatWeight(kg: number, locale = DEFAULT_LOCALE): string {
  return Math.abs(kg) >= KG_PER_TONNE
    ? `${formatNumber(kgToTonnes(kg), 2, locale)} t`
    : `${formatNumber(kg, 0, locale)} kg`;
}

/** 950 → "950 m"; 15000 → "15 km". */
export function formatDistance(meters: number, locale = DEFAULT_LOCALE): string {
  return Math.abs(meters) >= METERS_PER_KM
    ? `${formatNumber(metersToKm(meters), 1, locale)} km`
    : `${formatNumber(meters, 0, locale)} m`;
}

export function formatVolume(m3: number, locale = DEFAULT_LOCALE): string {
  return `${formatNumber(m3, 2, locale)} m³`;
}

/** 5400 → "1 h 30 min"; 900 → "15 min". */
export function formatDuration(seconds: number): string {
  const totalMinutes = Math.round(seconds / SECONDS_PER_MINUTE);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
