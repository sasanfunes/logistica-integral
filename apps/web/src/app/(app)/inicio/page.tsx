import type { Metadata } from 'next';
import type * as React from 'react';
import { ModuleGrid } from '@/components/app-shell/module-grid';
import { Alert } from '@/components/ui/alert';
import { SegmentedTabs } from '@/components/ui/segmented-tabs';
import { hasAnyRole, STAFF_ROLES } from '@/lib/auth/roles';
import { requireUser } from '@/lib/auth/session';
import { navForRoles } from '@/lib/navigation';

export const metadata: Metadata = { title: 'Módulos' };

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<React.JSX.Element> {
  const user = await requireUser();
  const notice = firstParam((await searchParams).aviso);
  const groups = navForRoles(user.roles)
    .map((g) => ({ ...g, items: g.items.filter((i) => i.id !== 'inicio') }))
    .filter((g) => g.items.length > 0);

  return (
    <>
      <h1 className="sr-only">Módulos</h1>
      {/* KPIs and indicators join as tabs when there is data for them (H6, H10). */}
      <div className="mb-8">
        <SegmentedTabs
          label="Vistas de inicio"
          tabs={[{ label: 'Módulos', href: '/inicio', active: true }]}
        />
      </div>

      <div className="mb-8 grid gap-4 empty:hidden">
        {notice === 'sin-permiso' && (
          <Alert tone="warning" title="No tienes permiso para abrir esa sección.">
            Si la necesitas para tu trabajo, pídele acceso al administrador.
          </Alert>
        )}
        {notice === 'contrasena-actualizada' && (
          <Alert tone="success" title="Guardamos tu nueva contraseña." />
        )}
        {user.roles.length === 0 && (
          <Alert tone="warning" title="Tu cuenta aún no tiene un rol asignado.">
            Pídele al administrador que te asigne uno para ver la información.
          </Alert>
        )}
        {hasAnyRole(user.roles, ['driver', 'helper']) && !hasAnyRole(user.roles, STAFF_ROLES) && (
          <Alert tone="info" title="Tu trabajo diario se hace en la app del chofer.">
            La app Android llega en un hito próximo; aquí verás tus datos de acceso.
          </Alert>
        )}
      </div>

      {groups.length > 0 && <ModuleGrid groups={groups} />}
    </>
  );
}
