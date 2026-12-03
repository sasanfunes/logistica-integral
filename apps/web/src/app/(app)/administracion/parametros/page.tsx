import type { Metadata } from 'next';
import type * as React from 'react';
import { firstParam, Notice, type SearchParams } from '@/components/catalog/notice';
import { ClickableRow, RowLink } from '@/components/catalog/clickable-row';
import { RowActions } from '@/components/catalog/row-actions';
import { Alert } from '@/components/ui/alert';
import { PageHeader } from '@/components/ui/page-header';
import { CellStack, Code, Table, TBody, TD, TH, THead } from '@/components/ui/table';
import { hasAnyRole } from '@/lib/auth/roles';
import { requireRoles } from '@/lib/auth/session';
import { navItem } from '@/lib/navigation';
import { CATEGORY_LABELS, formatSettingValue } from '@/lib/settings';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Parámetros' };

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<React.JSX.Element> {
  const user = await requireRoles(navItem('parametros').roles);
  // Only admins change parameters (RLS); everyone else opens them read-only.
  const editable = hasAnyRole(user.roles, ['admin']);
  const supabase = await createClient();
  const [defs, settings] = supabase
    ? await Promise.all([
        supabase
          .from('setting_definitions')
          .select('key, category, value_type, label_es, sort_order')
          .is('archived_at', null)
          .order('category')
          .order('sort_order'),
        supabase.from('settings').select('setting_key, scope, value'),
      ])
    : [null, null];
  if (!defs || defs.error || !settings || settings.error) {
    return <Alert tone="danger" title="No pudimos cargar los parámetros. Recarga la página." />;
  }

  const globals = new Map(
    settings.data.filter((s) => s.scope === 'global').map((s) => [s.setting_key, s.value]),
  );
  const overrides = new Map<string, number>();
  for (const s of settings.data)
    if (s.scope !== 'global') overrides.set(s.setting_key, (overrides.get(s.setting_key) ?? 0) + 1);
  const categories = [...new Set(defs.data.map((d) => d.category))].sort(
    (a, b) => Object.keys(CATEGORY_LABELS).indexOf(a) - Object.keys(CATEGORY_LABELS).indexOf(b),
  );

  return (
    <>
      <PageHeader
        eyebrow="Sistema"
        title="Parámetros"
        description="Valores que usa la planeación. Cada uno tiene un valor global y puede tener excepciones por país, región o empresa (gana la más específica: empresa › región › país › global)."
      />
      <Notice code={firstParam((await searchParams).aviso)} />
      {categories.map((category) => (
        <section key={category} className="mb-8 lg:mb-6" aria-labelledby={`cat-${category}`}>
          <h2
            id={`cat-${category}`}
            className="mb-3 font-mono text-[11px] tracking-[0.14em] text-li-muted uppercase"
          >
            {CATEGORY_LABELS[category] ?? category}
          </h2>
          <Table caption={CATEGORY_LABELS[category] ?? category}>
            <THead>
              <tr>
                <TH className="w-1/2">Parámetro</TH>
                <TH>Valor global</TH>
                <TH>Excepciones</TH>
                <TH className="w-px">
                  <span className="sr-only">Acciones</span>
                </TH>
              </tr>
            </THead>
            <TBody>
              {defs.data
                .filter((d) => d.category === category)
                .map((d) => {
                  const href = `/administracion/parametros/${encodeURIComponent(d.key)}`;
                  return (
                    <ClickableRow key={d.key} href={href}>
                      <TD>
                        <RowLink href={href}>
                          <CellStack primary={d.label_es} secondary={<Code>{d.key}</Code>} />
                        </RowLink>
                      </TD>
                      <TD className="whitespace-nowrap">
                        {globals.has(d.key)
                          ? formatSettingValue(d, globals.get(d.key) ?? null)
                          : '—'}
                      </TD>
                      <TD>{overrides.get(d.key) ?? 0}</TD>
                      <TD className="py-1 text-right whitespace-nowrap lg:py-1">
                        {/* The parameter's page is also where its values are edited. */}
                        <RowActions
                          id={d.key}
                          href={href}
                          editHref={editable ? href : null}
                          title={d.label_es}
                        />
                      </TD>
                    </ClickableRow>
                  );
                })}
            </TBody>
          </Table>
        </section>
      ))}
    </>
  );
}
