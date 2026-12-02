import { notFound } from 'next/navigation';
import type * as React from 'react';
import { removeRecord } from '@/app/(app)/administracion/actions';
import { firstParam, Notice, type SearchParams } from '@/components/catalog/notice';
import { ResourceForm } from '@/components/catalog/resource-form';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { PageHeader } from '@/components/ui/page-header';
import { rowRemoveTrigger, Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { hasAnyRole } from '@/lib/auth/roles';
import { requireRoles } from '@/lib/auth/session';
import {
  childRows,
  countryTimeZone,
  fetchOptionRows,
  getRow,
  loadOptions,
  toOptions,
} from '@/lib/catalog/data';
import { rowToDefaults } from '@/lib/catalog/fields';
import { resourceBySlug, resourcePath, type ResourceDef, type Row } from '@/lib/catalog/resources';
import { areaOf, navItem } from '@/lib/navigation';
import { createClient, type AppSupabaseClient } from '@/lib/supabase/server';
import { asText } from '@/lib/catalog/values';
import { cn } from '@/lib/utils';

export async function ResourceEditPage({
  slug,
  id,
  searchParams,
}: {
  slug: string;
  /** Undefined: new record. */
  id?: string;
  searchParams: SearchParams;
}): Promise<React.JSX.Element> {
  const def = resourceBySlug(slug);
  if (!def || def.parent) notFound();
  const user = await requireRoles(navItem(def.navId).roles);
  const canWrite = hasAnyRole(user.roles, def.writeRoles);
  if (!id && !canWrite) notFound();

  const supabase = await createClient();
  if (!supabase) notFound();
  // One round trip: the record, the country's zone and the option lists load together.
  const [row, timeZone, optionRows] = await Promise.all([
    id ? getRow(supabase, def, id) : Promise.resolve(null),
    countryTimeZone(supabase),
    fetchOptionRows(supabase, def.fields),
  ]);
  if (id && !row) notFound();
  const options = toOptions(def.fields, optionRows, row);
  const base = resourcePath(def);
  const params = await searchParams;
  const archived = Boolean(row?.archived_at);
  const title = row ? def.title(row) : def.newLabel;

  return (
    <>
      <PageHeader
        eyebrow={`${areaOf(def.navId) ?? def.plural} · ${def.plural}${archived ? ' · archivado' : ''}`}
        title={title}
        description={row ? undefined : def.description}
        actions={
          row && hasAnyRole(user.roles, def.deleteRoles) ? (
            <ConfirmDialog
              triggerLabel={
                def.removal === 'delete' ? 'Eliminar' : archived ? 'Restaurar' : 'Archivar'
              }
              title={
                def.removal === 'delete'
                  ? `¿Eliminar ${def.singular}?`
                  : archived
                    ? `¿Restaurar ${title}?`
                    : `¿Archivar ${title}?`
              }
              description={
                def.removal === 'delete'
                  ? 'Se borra de forma definitiva.'
                  : archived
                    ? 'Vuelve a aparecer en las listas y en la planeación.'
                    : 'Deja de aparecer en las listas y en la planeación. Puedes restaurarlo después.'
              }
              confirmLabel={
                def.removal === 'delete' ? 'Eliminar' : archived ? 'Restaurar' : 'Archivar'
              }
              pendingLabel="Procesando…"
              destructive={def.removal === 'delete' || !archived}
              action={removeRecord}
              fields={{
                __resource: def.slug,
                __id: asText(row.id),
                __op: def.removal === 'delete' ? 'delete' : archived ? 'restore' : 'archive',
              }}
            />
          ) : undefined
        }
      />
      <Notice code={firstParam(params.aviso)} />
      <Card accent className="p-5 sm:p-6 lg:p-5">
        <ResourceForm
          resource={def.slug}
          id={id}
          fields={def.fields}
          defaults={rowToDefaults(def.fields, row, { timeZone })}
          options={options}
          readOnly={!canWrite || archived}
          submitLabel={row ? 'Guardar cambios' : `Crear ${def.singular}`}
          cancelHref={base}
        />
      </Card>

      {row &&
        def.children?.map((childSlug) => {
          const child = resourceBySlug(childSlug);
          return child ? (
            <ChildSection
              key={childSlug}
              supabase={supabase}
              def={child}
              parentId={asText(row.id)}
              canWrite={hasAnyRole(user.roles, child.writeRoles) && !archived}
              timeZone={timeZone}
            />
          ) : null;
        })}
    </>
  );
}

async function ChildSection({
  supabase,
  def,
  parentId,
  canWrite,
  timeZone,
}: {
  supabase: AppSupabaseClient;
  def: ResourceDef;
  parentId: string;
  canWrite: boolean;
  timeZone: string;
}): Promise<React.JSX.Element> {
  const [rows, options] = await Promise.all([
    childRows(supabase, def, parentId),
    loadOptions(supabase, def.fields),
  ]);
  return (
    <section id={def.slug} className="mt-10 scroll-mt-20" aria-labelledby={`${def.slug}-titulo`}>
      <h2 id={`${def.slug}-titulo`} className="text-lg font-bold text-li-deep">
        {def.plural}
      </h2>
      <p className="mt-1 mb-4 max-w-3xl text-sm text-li-muted">{def.description}</p>
      {rows.length > 0 ? (
        <Table caption={def.plural}>
          <THead>
            <tr>
              {def.columns.map((c) => (
                <TH key={c.header} className={cn(c.align === 'right' && 'text-right')}>
                  {c.header}
                </TH>
              ))}
              {canWrite && (
                <TH className="w-px">
                  <span className="sr-only">Acciones</span>
                </TH>
              )}
            </tr>
          </THead>
          <TBody>
            {rows.map((r: Row) => (
              <TR key={asText(r.id)}>
                {def.columns.map((c) => (
                  <TD
                    key={c.header}
                    className={cn(c.align === 'right' && 'text-right', c.className)}
                  >
                    {c.cell(r, { timeZone })}
                  </TD>
                ))}
                {canWrite && (
                  <TD className="py-1 text-right whitespace-nowrap lg:py-1">
                    <ConfirmDialog
                      triggerLabel="Quitar"
                      trigger={rowRemoveTrigger('Quitar', def.title(r))}
                      title={`¿Quitar este ${def.singular}?`}
                      description="Se borra de forma definitiva."
                      confirmLabel="Quitar"
                      pendingLabel="Quitando…"
                      destructive
                      action={removeRecord}
                      fields={{
                        __resource: def.slug,
                        __id: asText(r.id),
                        __parent: parentId,
                        __op: 'delete',
                      }}
                    />
                  </TD>
                )}
              </TR>
            ))}
          </TBody>
        </Table>
      ) : (
        <p className="border border-dashed border-li-line px-4 py-5 text-sm text-li-muted">
          Aún no hay registros. {canWrite ? 'Agrega uno abajo.' : ''}
        </p>
      )}
      {canWrite && (
        <div className="mt-4 border border-li-line bg-white p-5">
          <h3 className="mb-4 text-sm font-bold text-li-deep">{def.newLabel}</h3>
          <ResourceForm
            resource={def.slug}
            parentId={parentId}
            fields={def.fields}
            defaults={rowToDefaults(def.fields, null, { timeZone })}
            options={options}
            readOnly={false}
            submitLabel="Agregar"
            compact
          />
        </div>
      )}
    </section>
  );
}
