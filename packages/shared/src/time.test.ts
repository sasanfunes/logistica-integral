import { describe, expect, it } from 'vitest';
import {
  addLocalDays,
  isValidTimeZone,
  secondsToTimeOfDay,
  timeOfDaySchema,
  timeOfDayToSeconds,
  toLocalDate,
  zonedToUtc,
} from './time';

const TZ = 'America/Tegucigalpa'; // UTC−6, no DST

describe('time of day', () => {
  it('converts HH:MM to seconds and back', () => {
    expect(timeOfDayToSeconds('16:00')).toBe(57_600);
    expect(timeOfDayToSeconds('08:30')).toBe(30_600);
    expect(secondsToTimeOfDay(57_600)).toBe('16:00');
  });

  it('rejects invalid times with a Spanish message', () => {
    const result = timeOfDaySchema.safeParse('24:00');
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toMatch(/Hora inválida/);
  });
});

describe('time zones', () => {
  it('validates IANA zones', () => {
    expect(isValidTimeZone(TZ)).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
  });

  it('converts the 16:00 Honduras cutoff to UTC', () => {
    expect(zonedToUtc('2026-12-02', '16:00', TZ).toISOString()).toBe('2026-12-02T22:00:00.000Z');
  });

  it('derives the local date of an instant', () => {
    // 2026-12-03T03:00Z is still Dec 2 in Honduras (21:00).
    expect(toLocalDate(new Date('2026-12-03T03:00:00Z'), TZ)).toBe('2026-12-02');
  });

  it('adds calendar days across month boundaries', () => {
    expect(addLocalDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});
