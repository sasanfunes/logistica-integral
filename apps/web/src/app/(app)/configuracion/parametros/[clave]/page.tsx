import { formatLocalDateTime } from '@li/shared';
import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type * as React from 'react';
import { deleteSettingOverride } from '@/app/(app)/configuracion/parametros/actions';
import { firstParam, Notice, type SearchParams } from '@/components/catalog/notice';
import { Icon } from '@/components/icon';
import { SettingValueForm } from '@/components/settings/setting-value-form';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { PageHeader } from '@/components/ui/page-header';
import type { SelectGroup } from '@/components/ui/select';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { hasAnyRole } from '@/lib/auth/roles';
import { requireRoles } from '@/lib/auth/session';
import { countryTimeZone } from '@/lib/catalog/data';
import { navItem } from '@/lib/navigation';
import {
  CATEGORY_LABELS,
  formatSettingValue,
  OPTION_LABELS,
  parseConstraints,
  SCOPE_LABELS,
  splitAmount,
  type SettingScope,
} from '@/lib/settings';
import { createClient } from '@/lib/supabase/server';

type Params = Promise<{ clave: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: `Parámetro ${decodeURIComponent((await params).clave)}` };
}

const mono = 'font-mono text-[12px]';

export default async function SettingPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}): Promise<React.JSX.Element> {
  const user = await requireRoles(navItem('parametros').roles);
  const isAdmin = hasAnyRole(user.roles, ['admin']);
  const key = decodeURIComponent((await params).clave);
  const supabase = await createClient();
  if (!supabase) notFound();

  const { data: def } = await supabase
    .from('setting_definitions')
    .select(
      'key, category, value_type, unit, label_es, description_es, allowed_scopes, constraints',
    )
    .eq('key', key)
    .maybeSingle();
  if (!def) notFound();
  const constraints = parseConstraints(def.constraints);

  const [settings, countries, regions, orgs, history, timeZone] = await Promise.all([
    supabase
      .from('settings')
      .select('id, scope, country_id, region_id, organization_id, value, notes')
      .eq('setting_key', key),
    supabase.from('countries').select('id, name').order('name'),
    supabase.from('regions').select('id, name').is('archived_at', null).order('name'),
    supabase
      .from('organizations')
      .select('id, legal_name, trade_name')
      .in('type', ['operator', 'group_company'])
      .is('archived_at', null)
      .order('legal_name'),
    hasAnyRole(user.roles, ['admin', 'logistics_manager'])
      ? supabase
          .from('audit_log')
          .select('id, created_at, created_by, action, old_data, new_data')
          .eq('table_name', 'settings')
          .or(`new_data->>setting_key.eq.${key},old_data->>setting_key.eq.${key}`)
          .order('created_at', { ascending: false })
          .limit(20)
      : Promise.resolve({ data: [] as never[] }),
    countryTimeZone(supabase),
  ]);

  const names = new Map<string, string>([
    ...(countries.data ?? []).map((c) => [c.id, c.name] as const),
    ...(regions.data ?? []).map((r) => [r.id, r.name] as const),
    ...(orgs.data ?? []).map((o) => [o.id, o.trade_name ?? o.legal_name] as const),
  ]);
  const all = settings.data ?? [];
  const global = all.find((s) => s.scope === 'global');
  const overrides = all.filter((s) => s.scope !== 'global');
  const targetOf = (s: (typeof all)[number]): string =>
    names.get(s.country_id ?? s.region_id ?? s.organization_id ?? '') ?? '—';

  const actorIds = [
    ...new Set(
      (history.data ?? []).map((h) => h.created_by).filter((v): v is string => Boolean(v)),
    ),
  ];
  const { data: actors } = actorIds.length
    ? await supabase.from('profiles').select('id, full_name').in('id', actorIds)
    : { data: [] };
  const actorName = new Map((actors ?? []).map((a) => [a.id, a.full_name]));

  const scopes = def.allowed_scopes.filter(
    (s): s is Exclude<SettingScope, 'global'> => s !== 'global',
  );
  const targets: SelectGroup[] = scopes.map((scope) => ({
    label: SCOPE_LABELS[scope],
    options:
      (scope === 'country'
        ? countries.data
        : scope === 'region'
          ? regions.data
          : (orgs.data ?? [])
      )?.map((t) => ({
        value: `${scope}:${t.id}`,
        label: 'name' in t ? t.name : (t.trade_name ?? t.legal_name),
      })) ?? [],
  }));
  const options = (constraints.options ?? []).map((o) => ({
    value: o,
    label: OPTION_LABELS[o] ?? o,
  }));
  const globalValue = global?.value ?? null;
  const split =
    typeof globalValue === 'number'
      ? splitAmount(def.value_type, globalValue)
      : { amount: '', unit: '' };

  return (
    <>
      <Link
        href="/configuracion/parametros"
        className="mb-4 inline-flex min-h-11 items-center gap-2 text-[13px] font-bold text-li-blue underline-offset-4 hover:underline"
      >
        <Icon icon={ArrowLeft} size={16} />
        Parámetros
      </Link>
      <PageHeader
        eyebrow={CATEGORY_LABELS[def.category] ?? def.category}
        title={def.label_es}
        description={def.description_es}
      />
      <div className="-mt-3 mb-6 flex flex-wrap items-center gap-2">
        <span className={`${mono} text-li-muted`}>{def.key}</span>
        {def.allowed_scopes.map((s) => (
          <Chip key={s}>{SCOPE_LABELS[s]}</Chip>
        ))}
      </div>
      <Notice code={firstParam((await searchParams).aviso)} />

      <Card accent className="mb-8 p-5 sm:p-6">
        <h2 className="text-base font-bold text-li-deep">Valor global</h2>
        <p className="text-3xl font-display tracking-[-0.02em] text-li-deep">
          {global ? formatSettingValue(def, global.value) : '—'}
        </p>
        {isAdmin && (
          <SettingValueForm
            settingKey={def.key}
            valueType={def.value_type}
            unit={def.unit}
            options={options}
            targets={[]}
            defaults={{
              value:
                typeof globalValue === 'string'
                  ? globalValue
                  : typeof globalValue === 'boolean'
                    ? String(globalValue)
                    : typeof globalValue === 'number'
                      ? String(globalValue)
                      : '',
              amount: split.amount,
              unit: split.unit,
              target: 'global',
              notes: global?.notes ?? '',
            }}
            submitLabel="Guardar valor global"
          />
        )}
      </Card>

      <section className="mb-8" aria-labelledby="excepciones">
        <h2 id="excepciones" className="text-lg font-bold text-li-deep">
          Excepciones
        </h2>
        <p className="mt-1 mb-4 text-sm text-li-muted">
          {scopes.length > 0
            ? `Se permiten por ${scopes.map((s) => SCOPE_LABELS[s].toLowerCase()).join(', ')}.`
            : 'Este parámetro solo tiene valor global.'}
        </p>
        {overrides.length > 0 ? (
          <Table caption="Excepciones">
            <THead>
              <tr>
                <TH>Ámbito</TH>
                <TH>Aplica a</TH>
                <TH>Valor</TH>
                <TH>Notas</TH>
                {isAdmin && (
                  <TH>
                    <span className="sr-only">Acciones</span>
                  </TH>
                )}
              </tr>
            </THead>
            <TBody>
              {overrides.map((s) => (
                <TR key={s.id}>
                  <TD>{SCOPE_LABELS[s.scope]}</TD>
                  <TD>
                    <b>{targetOf(s)}</b>
                  </TD>
                  <TD>{formatSettingValue(def, s.value)}</TD>
                  <TD>{s.notes ?? '—'}</TD>
                  {isAdmin && (
                    <TD className="text-right">
                      <ConfirmDialog
                        triggerLabel="Quitar"
                        title="¿Quitar esta excepción?"
                        description={`${targetOf(s)} volverá a usar el valor heredado.`}
                        confirmLabel="Quitar"
                        pendingLabel="Quitando…"
                        destructive
                        action={deleteSettingOverride}
                        fields={{ key: def.key, id: s.id }}
                      />
                    </TD>
                  )}
                </TR>
              ))}
            </TBody>
          </Table>
        ) : (
          scopes.length > 0 && (
            <p className="border border-dashed border-li-line px-4 py-5 text-sm text-li-muted">
              Aún no hay excepciones.
            </p>
          )
        )}
        {isAdmin && scopes.length > 0 && (
          <div className="mt-4 border border-li-line bg-white p-5">
            <h3 className="mb-4 text-sm font-bold text-li-deep">Agregar o cambiar una excepción</h3>
            <SettingValueForm
              settingKey={def.key}
              valueType={def.value_type}
              unit={def.unit}
              options={options}
              targets={targets}
              defaults={{ value: '', amount: '', unit: split.unit, target: '', notes: '' }}
              submitLabel="Guardar excepción"
            />
          </div>
        )}
      </section>

      {(history.data ?? []).length > 0 && (
        <section aria-labelledby="historial">
          <h2 id="historial" className="mb-4 text-lg font-bold text-li-deep">
            Historial de cambios
          </h2>
          <Table caption="Historial de cambios">
            <THead>
              <tr>
                <TH>Fecha</TH>
                <TH>Quién</TH>
                <TH>Cambio</TH>
              </tr>
            </THead>
            <TBody>
              {(history.data ?? []).map((h) => {
                const before = (h.old_data ?? null) as {
                  value?: unknown;
                  scope?: SettingScope;
                } | null;
                const after = (h.new_data ?? null) as {
                  value?: unknown;
                  scope?: SettingScope;
                } | null;
                const scope = after?.scope ?? before?.scope ?? 'global';
                const fmt = (v: unknown): string =>
                  v === undefined ? '—' : formatSettingValue(def, v as never);
                return (
                  <TR key={h.id}>
                    <TD className={`${mono} whitespace-nowrap`}>
                      {formatLocalDateTime(new Date(h.created_at), timeZone)}
                    </TD>
                    <TD>{h.created_by ? (actorName.get(h.created_by) ?? 'Usuario') : 'Sistema'}</TD>
                    <TD>
                      {SCOPE_LABELS[scope]}:{' '}
                      {h.action === 'insert'
                        ? `nuevo valor ${fmt(after?.value)}`
                        : h.action === 'delete'
                          ? `quitado (era ${fmt(before?.value)})`
                          : `${fmt(before?.value)} → ${fmt(after?.value)}`}
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </section>
      )}
    </>
  );
}
