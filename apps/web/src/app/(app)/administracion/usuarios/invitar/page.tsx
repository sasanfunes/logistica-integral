import type { Metadata } from 'next';
import type * as React from 'react';
import { InviteUserForm } from '@/components/users/user-forms';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { ASSIGNABLE_ROLES, ROLE_HINTS, ROLE_LABELS } from '@/lib/auth/roles';
import { requireRoles } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Invitar usuario' };

export default async function InvitePage(): Promise<React.JSX.Element> {
  await requireRoles(['admin']);
  const supabase = await createClient();
  const { data: orgs } = supabase
    ? await supabase
        .from('organizations')
        .select('id, legal_name, trade_name')
        .in('type', ['operator', 'group_company'])
        .is('archived_at', null)
        .order('legal_name')
    : { data: [] };
  return (
    <>
      <PageHeader
        eyebrow="Sistema · Usuarios y permisos"
        title="Invitar usuario"
        description="Le enviaremos un correo para que cree su contraseña. No hay registro abierto: solo entran las personas invitadas."
      />
      <Card accent className="p-5 sm:p-6 lg:p-5">
        <InviteUserForm
          organizations={(orgs ?? []).map((o) => ({
            value: o.id,
            label: o.trade_name ?? o.legal_name,
          }))}
          roleChoices={ASSIGNABLE_ROLES.map((r) => ({
            value: r,
            label: ROLE_LABELS[r],
            hint: ROLE_HINTS[r],
          }))}
        />
      </Card>
    </>
  );
}
