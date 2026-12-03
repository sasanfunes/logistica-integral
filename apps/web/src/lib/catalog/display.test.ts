import { describe, expect, it } from 'vitest';
import { displayValue } from './display';
import type { FieldDef } from './fields';
import { RESOURCES } from './resources';

// Fixture zone; the app reads countries.time_zone.
const ctx = {
  timeZone: 'America/Tegucigalpa',
  options: {
    organization_id: [{ value: 'org-1', label: 'Odessa (dato de prueba)' }],
    municipality_id: [{ value: 'mun-1', label: 'Choloma', group: 'Cortés' }],
  },
};

function field(name: string, input: FieldDef['input']): FieldDef {
  return { name, label: name, input };
}

describe('displayValue', () => {
  it('reads booleans, weekdays and times', () => {
    expect(displayValue(field('f', { kind: 'boolean' }), { f: true }, ctx)).toBe('Sí');
    expect(displayValue(field('f', { kind: 'boolean' }), { f: false }, ctx)).toBe('No');
    expect(displayValue(field('d', { kind: 'weekdays' }), { d: [1, 2, 3, 4, 5, 6] }, ctx)).toBe(
      'Lun–Sáb',
    );
    expect(displayValue(field('t', { kind: 'time' }), { t: '07:00:00' }, ctx)).toBe('07:00');
  });

  it('shows option labels, with the group for grouped references', () => {
    const kind = field('kind', {
      kind: 'enum',
      options: [{ value: 'factory', label: 'Fábrica' }],
    });
    expect(displayValue(kind, { kind: 'factory' }, ctx)).toBe('Fábrica');
    const municipality = field('municipality_id', { kind: 'reference', source: 'municipalities' });
    expect(displayValue(municipality, { municipality_id: 'mun-1' }, ctx)).toBe('Choloma, Cortés');
    const org = field('organization_id', {
      kind: 'reference',
      source: 'organizations',
      emptyLabel: 'Sin empresa (operador)',
    });
    expect(displayValue(org, { organization_id: null }, ctx)).toBe('Sin empresa (operador)');
    expect(displayValue(org, { organization_id: 'org-1' }, ctx)).toBe('Odessa (dato de prueba)');
  });

  it('formats numbers with their unit and points as coordinates', () => {
    const payload = field('payload_kg', { kind: 'decimal', unit: 'kg', scale: 2 });
    expect(displayValue(payload, { payload_kg: '2500.5' }, ctx)).toBe('2,500.5 kg');
    const point = field('point', { kind: 'point' });
    expect(displayValue(point, { lat: 15.504, lng: -88.025 }, ctx)).toBe('15.504, -88.025');
    expect(displayValue(point, { lat: null, lng: null }, ctx)).toBe('—');
  });

  it('uses a dash for empty values and keeps line breaks of long text', () => {
    expect(displayValue(field('n', { kind: 'textarea' }), { n: null }, ctx)).toBe('—');
    expect(displayValue(field('n', { kind: 'textarea' }), { n: 'a\nb' }, ctx)).toBe('a\nb');
    expect(displayValue(field('x', { kind: 'integer' }), { x: null }, ctx)).toBe('—');
  });

  it('every record sheet item names a real field', () => {
    for (const def of RESOURCES) {
      for (const section of def.sections ?? []) {
        for (const item of section.items) {
          const name = typeof item === 'string' ? item : 'field' in item ? item.field : null;
          if (name)
            expect(
              def.fields.map((f) => f.name),
              `${def.slug}.${name}`,
            ).toContain(name);
        }
      }
    }
  });
});
