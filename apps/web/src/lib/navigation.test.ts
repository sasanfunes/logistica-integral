import { describe, expect, it } from 'vitest';
import { adminItemsForRoles, homeForRoles, moduleFrameForPath, navItemForPath } from './navigation';

const adminIds = (roles: Parameters<typeof adminItemsForRoles>[0]) =>
  adminItemsForRoles(roles).map((i) => i.id);

describe('administration panel by role', () => {
  it('admin sees everything, including users', () => {
    expect(adminIds(['admin'])).toContain('usuarios');
    expect(adminIds(['admin'])).toContain('costos');
  });

  it('planner sees catalogs but not costs nor users', () => {
    const planner = adminIds(['planner']);
    expect(planner).toContain('camiones');
    expect(planner).not.toContain('costos');
    expect(planner).not.toContain('usuarios');
  });

  it('company viewer sees only its sites, products, categories and company', () => {
    expect(adminIds(['company_viewer'])).toEqual(['sitios', 'productos', 'categorias', 'empresas']);
  });

  it('combines roles', () => {
    expect(adminIds(['driver', 'logistics_manager'])).toContain('costos');
  });
});

describe('home modules', () => {
  it('shows the administration panel to anyone with an administration screen', () => {
    const ids = (roles: Parameters<typeof homeForRoles>[0]) =>
      homeForRoles(roles).flatMap((g) => g.items.map((i) => i.id));
    expect(ids(['planner'])).toEqual(['administracion']);
    expect(ids(['company_viewer'])).toEqual(['administracion']);
    expect(ids(['driver'])).toEqual([]);
    expect(ids([])).toEqual([]);
  });
});

describe('paths', () => {
  it('finds the screen for nested pages', () => {
    expect(navItemForPath('/administracion/camiones/nuevo')?.id).toBe('camiones');
    expect(navItemForPath('/administracion')).toBeUndefined();
    expect(navItemForPath('/otra')).toBeUndefined();
  });

  it('module header goes one level up', () => {
    expect(moduleFrameForPath('/inicio')).toBeNull();
    expect(moduleFrameForPath('/administracion')?.backHref).toBe('/inicio');
    expect(moduleFrameForPath('/administracion/camiones')?.backHref).toBe('/administracion');
    expect(moduleFrameForPath('/administracion/camiones/abc')?.backHref).toBe(
      '/administracion/camiones',
    );
    expect(moduleFrameForPath('/administracionx')).toBeNull();
  });

  it('each arrow leads to the previous step: form → sheet → list → panel → home', () => {
    const steps = [
      '/administracion/sitios/0f7c2a3e-0000-4000-8000-000000000001/editar',
      '/administracion/sitios/0f7c2a3e-0000-4000-8000-000000000001',
      '/administracion/sitios',
      '/administracion',
      '/inicio',
    ];
    for (let i = 0; i < steps.length - 1; i++) {
      expect(moduleFrameForPath(steps[i] ?? '')?.backHref).toBe(steps[i + 1]);
    }
  });

  it('the bar names the module of the page', () => {
    expect(moduleFrameForPath('/administracion')?.title).toBe('Panel de administración');
    expect(moduleFrameForPath('/administracion/sitios')?.title).toBe('Sitios');
    expect(moduleFrameForPath('/administracion/sitios/abc/editar')?.title).toBe('Sitios');
  });
});
