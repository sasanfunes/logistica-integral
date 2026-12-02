import { describe, expect, it } from 'vitest';
import { navForRoles, navItemForPath } from './navigation';

const ids = (roles: Parameters<typeof navForRoles>[0]) =>
  navForRoles(roles).flatMap((g) => g.items.map((i) => i.id));

describe('navigation by role', () => {
  it('admin sees everything, including users', () => {
    expect(ids(['admin'])).toContain('usuarios');
    expect(ids(['admin'])).toContain('costos');
  });

  it('planner sees catalogs but not costs nor users', () => {
    const planner = ids(['planner']);
    expect(planner).toContain('camiones');
    expect(planner).not.toContain('costos');
    expect(planner).not.toContain('usuarios');
  });

  it('company viewer sees only its sites, products and company', () => {
    expect(ids(['company_viewer'])).toEqual([
      'inicio',
      'sitios',
      'productos',
      'categorias',
      'empresas',
    ]);
  });

  it('driver sees only the home page; a user without roles sees nothing', () => {
    expect(ids(['driver'])).toEqual(['inicio']);
    expect(ids([])).toEqual([]);
  });

  it('combines roles', () => {
    expect(ids(['driver', 'logistics_manager'])).toContain('costos');
  });

  it('finds the active entry for nested pages', () => {
    expect(navItemForPath('/catalogos/camiones/nuevo')?.id).toBe('camiones');
    expect(navItemForPath('/inicio')?.id).toBe('inicio');
    expect(navItemForPath('/otra')).toBeUndefined();
  });
});
