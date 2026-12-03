import { UserPlus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type * as React from 'react';
import { firstParam, Notice, type SearchParams } from '@/components/catalog/notice';
import { ClickableRow, RowLink } from '@/components/catalog/clickable-row';
import { RowActions } from '@/components/catalog/row-actions';
import { Icon } from '@/components/icon';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { PageHeader } from '@/components/ui/page-header';
import { StatusBadge } from '@/components/ui/status-badge';
import { Table, TBody, TD, TH, THead } from '@/components/ui/table';
import { ROLE_LABELS, type AppRole } from '@/lib/auth/roles';
import { requireRoles } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Usuarios' };

export default async function UsersPage({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<React.JSX.Element> {
  await requireRoles(['admin']);
  const supabase = await createClient();
  const [profiles, roles, orgs] = supabase
    ? await Promise.all([
        supabase
          .from('profiles')
          .select('id, full_name, email, organization_id, is_active')
          .order('full_name'),
        supabase.from('user_roles').select('user_id, role'),
        supabase.from('organizations').select('id, legal_name, trade_name'),
      ])
    : [null, null, null];
  if (!profiles?.data || !roles?.data || !orgs?.data) {
    return <Alert tone="danger" title="No pudimos cargar los usuarios. Recarga la página." />;
  }
  const rolesBy = new Map<string, AppRole[]>();
  for (const r of roles.data) rolesBy.set(r.user_id, [...(rolesBy.get(r.user_id) ?? []), r.role]);
  const orgName = new Map(orgs.data.map((o) => [o.id, o.trade_name ?? o.legal_name]));

  return (
    <>
      <PageHeader
        eyebrow="Sistema"
        title="Usuarios"
        description="Acceso solo por invitación. Cada usuario puede tener varios roles."
        actions={
          <Button asChild>
            <Link href="/administracion/usuarios/invitar">
              <Icon icon={UserPlus} size={20} />
              Invitar usuario
            </Link>
          </Button>
        }
      />
      <Notice code={firstParam((await searchParams).aviso)} />
      <Table caption="Usuarios">
        <THead>
          <tr>
            <TH>Nombre</TH>
            <TH>Correo</TH>
            <TH>Empresa</TH>
            <TH>Roles</TH>
            <TH>Acceso</TH>
            <TH className="w-px">
              <span className="sr-only">Acciones</span>
            </TH>
          </tr>
        </THead>
        <TBody>
          {profiles.data.map((p) => (
            <ClickableRow key={p.id} href={`/administracion/usuarios/${p.id}`}>
              <TD>
                <RowLink href={`/administracion/usuarios/${p.id}`}>
                  <b>{p.full_name || '—'}</b>
                </RowLink>
              </TD>
              <TD className="font-mono text-[12px]">{p.email ?? '—'}</TD>
              <TD>{p.organization_id ? (orgName.get(p.organization_id) ?? '—') : '—'}</TD>
              <TD>
                <span className="flex flex-wrap gap-1">
                  {(rolesBy.get(p.id) ?? []).map((r) => (
                    <Chip key={r}>{ROLE_LABELS[r]}</Chip>
                  ))}
                  {(rolesBy.get(p.id) ?? []).length === 0 && (
                    <span className="text-li-muted">Sin rol</span>
                  )}
                </span>
              </TD>
              <TD>
                {p.is_active ? (
                  <StatusBadge tone="success">Activo</StatusBadge>
                ) : (
                  <StatusBadge tone="danger">Desactivado</StatusBadge>
                )}
              </TD>
              <TD className="py-1 text-right whitespace-nowrap lg:py-1">
                {/* The user's page is also where it is edited. */}
                <RowActions
                  id={p.id}
                  href={`/administracion/usuarios/${p.id}`}
                  editHref={`/administracion/usuarios/${p.id}`}
                  title={p.full_name || p.email || 'usuario'}
                />
              </TD>
            </ClickableRow>
          ))}
        </TBody>
      </Table>
    </>
  );
}
