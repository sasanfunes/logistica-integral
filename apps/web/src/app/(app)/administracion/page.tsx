import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import type * as React from 'react';
import { AdminPanelGrid } from '@/components/app-shell/admin-panel-grid';
import { PageHeader } from '@/components/ui/page-header';
import { requireUser } from '@/lib/auth/session';
import { ADMIN_TITLE, adminItemsForRoles, HOME_PATH } from '@/lib/navigation';

export const metadata: Metadata = { title: ADMIN_TITLE };

export default async function AdminPanelPage(): Promise<React.JSX.Element> {
  const user = await requireUser();
  const items = adminItemsForRoles(user.roles);
  if (items.length === 0) redirect(`${HOME_PATH}?aviso=sin-permiso`);
  return (
    <>
      <PageHeader
        title={ADMIN_TITLE}
        description="Configuración del sistema: red, flota, personal, productos, empresas, parámetros y usuarios."
      />
      <AdminPanelGrid items={items} />
    </>
  );
}
