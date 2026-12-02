import type { Metadata } from 'next';
import Link from 'next/link';
import type * as React from 'react';
import { Icon } from '@/components/icon';
import { Alert } from '@/components/ui/alert';
import { PageHeader } from '@/components/ui/page-header';
import { hasAnyRole } from '@/lib/auth/roles';
import { requireUser } from '@/lib/auth/session';
import { navForRoles } from '@/lib/navigation';

export const metadata: Metadata = { title: 'Inicio' };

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
  const firstName = user.fullName.split(' ')[0] || user.email;

  return (
    <>
      <PageHeader
        eyebrow="Inicio"
        title={`Hola, ${firstName}`}
        description="Desde aquí entras a los catálogos y parámetros que usa la planeación."
      />
      <div className="grid gap-4">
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
        {hasAnyRole(user.roles, ['driver', 'helper']) &&
          !hasAnyRole(user.roles, ['admin', 'logistics_manager', 'planner']) && (
            <Alert tone="info" title="Tu trabajo diario se hace en la app del chofer.">
              La app Android llega en un hito próximo; aquí verás tus datos de acceso.
            </Alert>
          )}
      </div>

      {groups.map((group) => (
        <section key={group.label} className="mt-8" aria-labelledby={`grupo-${group.label}`}>
          <h2
            id={`grupo-${group.label}`}
            className="mb-3 font-mono text-[11px] tracking-[0.14em] text-li-muted uppercase"
          >
            {group.label}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {group.items.map((item) => (
              <li key={item.id}>
                <Link
                  href={item.href}
                  className="flex min-h-16 items-center gap-4 border border-li-line bg-white px-5 py-4 text-li-deep transition-colors duration-200 hover:border-li-blue hover:bg-li-mist"
                >
                  <span className="grid size-10 place-items-center bg-li-mist text-li-blue">
                    <Icon icon={item.icon} size={20} />
                  </span>
                  <span className="text-sm font-bold">{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
