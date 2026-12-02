import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type * as React from 'react';
import { Icon } from '@/components/icon';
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
      <Link
        href="/configuracion/usuarios"
        className="mb-4 inline-flex min-h-11 items-center gap-2 text-[13px] font-bold text-li-blue underline-offset-4 hover:underline"
      >
        <Icon icon={ArrowLeft} size={16} />
        Usuarios
      </Link>
      <PageHeader
        eyebrow="Usuarios"
        title="Invitar usuario"
        description="Le enviaremos un correo para que cree su contraseña. No hay registro abierto: solo entran las personas invitadas."
      />
      <Card accent className="p-5 sm:p-6">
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
