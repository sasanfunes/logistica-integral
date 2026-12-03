import type * as React from 'react';
import { removeRecord } from '@/app/(app)/administracion/actions';
import { ResourceForm } from '@/components/catalog/resource-form';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { rowRemoveTrigger, Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { childRows, loadOptions } from '@/lib/catalog/data';
import { rowToDefaults } from '@/lib/catalog/fields';
import type { ResourceDef, Row } from '@/lib/catalog/resources';
import { asText } from '@/lib/catalog/values';
import type { AppSupabaseClient } from '@/lib/supabase/server';
import { cn } from '@/lib/utils';

/**
 * Records that belong to a parent (a site's loading times, a truck's availability): a table
 * and, when `canWrite`, a trash icon per row and a form to add one. The record sheet shows it
 * read-only; the edit page lets users change it.
 */
export async function ChildSection({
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
    canWrite ? loadOptions(supabase, def.fields) : Promise.resolve({}),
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
