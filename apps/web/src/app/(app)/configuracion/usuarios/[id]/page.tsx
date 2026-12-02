import { z } from '@li/shared';
import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type * as React from 'react';
import { setUserActive } from '@/app/(app)/configuracion/usuarios/actions';
import { firstParam, Notice, type SearchParams } from '@/components/catalog/notice';
import { Icon } from '@/components/icon';
import { UserProfileForm, UserRolesForm } from '@/components/users/user-forms';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { ASSIGNABLE_ROLES, ROLE_HINTS, ROLE_LABELS } from '@/lib/auth/roles';
import { requireRoles } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Editar usuario' };

export default async function UserPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}): Promise<React.JSX.Element> {
  const admin = await requireRoles(['admin']);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  if (!supabase) notFound();
  const [{ data: profile }, { data: roles }, { data: orgs }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, email, phone, organization_id, is_active')
      .eq('id', id)
      .maybeSingle(),
    supabase.from('user_roles').select('role').eq('user_id', id),
    supabase
      .from('organizations')
      .select('id, legal_name, trade_name')
      .in('type', ['operator', 'group_company'])
      .is('archived_at', null)
      .order('legal_name'),
  ]);
  if (!profile) notFound();
  const self = profile.id === admin.id;

  return (
    <>
      <Link
        href="/configuracion/usuarios"
        className="mb-4 inline-flex min-h-11 items-center gap-2 text-[13px] font-bold text-li-blue underline-offset-4 hover:underline"
      >
        <Icon icon={ArrowLeft} size={16} />
        Usuarios
      </Link>
      <PageHeader
        eyebrow={profile.email ?? 'Usuario'}
        title={profile.full_name || profile.email || 'Usuario'}
        actions={
          self ? undefined : (
            <ConfirmDialog
              triggerLabel={profile.is_active ? 'Desactivar acceso' : 'Reactivar acceso'}
              title={profile.is_active ? '¿Desactivar el acceso?' : '¿Reactivar el acceso?'}
              description={
                profile.is_active
                  ? 'No podrá iniciar sesión ni ver información. Su historial se conserva.'
                  : 'Podrá volver a iniciar sesión con su contraseña.'
              }
              confirmLabel={profile.is_active ? 'Desactivar' : 'Reactivar'}
              pendingLabel="Procesando…"
              destructive={profile.is_active}
              action={setUserActive}
              fields={{ id: profile.id, active: profile.is_active ? 'false' : 'true' }}
            />
          )
        }
      />
      <div className="-mt-3 mb-6">
        {profile.is_active ? (
          <StatusBadge tone="success">Acceso activo</StatusBadge>
        ) : (
          <StatusBadge tone="danger">Acceso desactivado</StatusBadge>
        )}
      </div>
      <Notice code={firstParam((await searchParams).aviso)} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card accent className="p-5 sm:p-6">
          <h2 className="text-base font-bold text-li-deep">Datos</h2>
          <UserProfileForm
            id={profile.id}
            defaults={{
              full_name: profile.full_name,
              phone: profile.phone ?? '',
              organization_id: profile.organization_id ?? '',
            }}
            organizations={(orgs ?? []).map((o) => ({
              value: o.id,
              label: o.trade_name ?? o.legal_name,
            }))}
          />
        </Card>
        <Card accent className="p-5 sm:p-6">
          <h2 className="text-base font-bold text-li-deep">Roles</h2>
          <UserRolesForm
            id={profile.id}
            roles={(roles ?? []).map((r) => r.role)}
            roleChoices={ASSIGNABLE_ROLES.map((r) => ({
              value: r,
              label: ROLE_LABELS[r],
              hint: ROLE_HINTS[r],
            }))}
          />
        </Card>
      </div>
    </>
  );
}
