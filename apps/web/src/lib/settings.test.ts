import { describe, expect, it } from 'vitest';
import { formatSettingValue, parseSettingInput, splitAmount } from './settings';

describe('settings values', () => {
  it('formats durations, distances, percents and options in Spanish', () => {
    expect(formatSettingValue({ value_type: 'duration_s' }, 7_776_000)).toBe('90 días');
    expect(formatSettingValue({ value_type: 'duration_s' }, 3600)).toBe('1 hora');
    expect(formatSettingValue({ value_type: 'duration_s' }, 2700)).toBe('45 minutos');
    expect(formatSettingValue({ value_type: 'distance_m' }, 15_000)).toBe('15 km');
    expect(formatSettingValue({ value_type: 'percent' }, 95)).toBe('95 %');
    expect(formatSettingValue({ value_type: 'enum' }, 'monthly')).toBe('Mensual');
    expect(formatSettingValue({ value_type: 'boolean' }, false)).toBe('No');
  });

  it('splits stored values into the largest exact unit', () => {
    expect(splitAmount('duration_s', 172_800)).toEqual({ amount: '2', unit: 'd' });
    expect(splitAmount('duration_s', 5400)).toEqual({ amount: '90', unit: 'min' });
    expect(splitAmount('distance_m', 15_000)).toEqual({ amount: '15', unit: 'km' });
  });

  it('parses input with units and enforces bounds', () => {
    expect(
      parseSettingInput(
        { value_type: 'duration_s', constraints: {} },
        { amount: '45', unit: 'min' },
      ),
    ).toEqual({ value: 2700 });
    expect(
      parseSettingInput(
        { value_type: 'distance_m', constraints: {} },
        { amount: '15', unit: 'km' },
      ),
    ).toEqual({ value: 15_000 });
    expect(
      parseSettingInput(
        { value_type: 'percent', constraints: { min: 1, max: 100 } },
        { value: '0' },
      ),
    ).toEqual({
      error: 'Debe ser al menos 1 %.',
    });
    expect(
      parseSettingInput({ value_type: 'integer', constraints: { min: 3 } }, { value: '2' }),
    ).toEqual({ error: 'Debe ser al menos 3.' });
    expect(
      parseSettingInput({ value_type: 'time_of_day', constraints: {} }, { value: '25:00' }),
    ).toHaveProperty('error');
    expect(
      parseSettingInput({ value_type: 'enum', constraints: { options: ['a'] } }, { value: 'a' }),
    ).toEqual({ value: 'a' });
    expect(
      parseSettingInput({ value_type: 'boolean', constraints: {} }, { value: 'true' }),
    ).toEqual({ value: true });
  });
});
