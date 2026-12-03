import { ArchiveRestore, Settings, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type * as React from 'react';
import { removeRecord } from '@/app/(app)/administracion/actions';
import { ChildSection } from '@/components/catalog/child-section';
import { firstParam, Notice, type SearchParams } from '@/components/catalog/notice';
import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { PageHeader } from '@/components/ui/page-header';
import { RecordSheet, SheetSection, type SheetLine } from '@/components/ui/record-sheet';
import { hasAnyRole } from '@/lib/auth/roles';
import { requireRoles } from '@/lib/auth/session';
import { countryTimeZone, fetchOptionRows, getRow, toOptions } from '@/lib/catalog/data';
import { displayValue } from '@/lib/catalog/display';
import type { FieldDef } from '@/lib/catalog/fields';
import { REMOVAL_TEXTS, removalOp } from '@/lib/catalog/removal';
import {
  resourceBySlug,
  resourcePath,
  type DetailSection,
  type ResourceDef,
} from '@/lib/catalog/resources';
import { asText } from '@/lib/catalog/values';
import { areaOf, navItem } from '@/lib/navigation';
import { createClient } from '@/lib/supabase/server';

/** Header of the list column that shows the record's status badge. */
const STATUS_COLUMN = 'Estado';

/** Default layout: every field in one block (the status badge already says «activo»). */
function defaultSections(def: ResourceDef, hasStatus: boolean): DetailSection[] {
  return [
    {
      title: 'Datos',
      items: def.fields.filter((f) => !(hasStatus && f.name === 'is_active')).map((f) => f.name),
    },
  ];
}

/** Fields the sheet shows (only their reference lists are loaded). */
function shownFields(def: ResourceDef, sections: readonly DetailSection[]): FieldDef[] {
  const names = new Set(
    sections.flatMap((s) =>
      s.items.flatMap((item) =>
        typeof item === 'string' ? [item] : 'field' in item ? [item.field] : [],
      ),
    ),
  );
  return def.fields.filter((f) => names.has(f.name));
}

/**
 * Read-only record sheet («ficha»): what a list row opens. Shows the record grouped in
 * sections, its child records, and the actions the user may take (edit, remove or restore).
 */
export async function ResourceDetailPage({
  slug,
  id,
  searchParams,
}: {
  slug: string;
  id: string;
  searchParams: SearchParams;
}): Promise<React.JSX.Element> {
  const def = resourceBySlug(slug);
  if (!def || def.parent) notFound();
  const user = await requireRoles(navItem(def.navId).roles);

  const statusColumn = def.columns.find((c) => c.header === STATUS_COLUMN);
  const sections = def.sections ?? defaultSections(def, Boolean(statusColumn));
  const fields = shownFields(def, sections);

  const supabase = await createClient();
  if (!supabase) notFound();
  const [row, timeZone, optionRows] = await Promise.all([
    getRow(supabase, def, id),
    countryTimeZone(supabase),
    fetchOptionRows(supabase, fields),
  ]);
  if (!row) notFound();
  const ctx = { timeZone, options: toOptions(fields, optionRows, row) };
  const params = await searchParams;

  const archived = Boolean(row.archived_at);
  const base = resourcePath(def);
  const title = def.title(row);
  const canEdit = hasAnyRole(user.roles, def.writeRoles) && !archived;
  const removal = hasAnyRole(user.roles, def.deleteRoles) ? removalOp(def.removal, archived) : null;
  const texts = removal ? REMOVAL_TEXTS[removal] : null;

  const resolve = (section: DetailSection): SheetLine[] =>
    section.items.flatMap((item): SheetLine[] => {
      if (typeof item !== 'string' && !('field' in item)) {
        return [
          { label: item.label, value: item.value(row, { timeZone }), wide: Boolean(item.wide) },
        ];
      }
      const name = typeof item === 'string' ? item : item.field;
      const field = def.fields.find((f) => f.name === name);
      if (!field) return [];
      return [
        {
          label: typeof item === 'string' ? field.label : item.label,
          value: displayValue(field, row, ctx),
          wide: field.input.kind === 'textarea',
        },
      ];
    });

  return (
    <>
      <PageHeader
        eyebrow={`${areaOf(def.navId) ?? def.plural} · ${def.plural}${archived ? ' · archivado' : ''}`}
        title={def.heading?.(row) ?? title}
        meta={
          def.subtitle || statusColumn ? (
            <>
              {def.subtitle && <span>{def.subtitle(row)}</span>}
              {statusColumn?.cell(row, { timeZone })}
            </>
          ) : undefined
        }
        actions={
          canEdit || texts ? (
            <>
              {canEdit && (
                <Button asChild>
                  <Link href={`${base}/${id}/editar`}>
                    <Icon icon={Settings} size={20} />
                    Editar
                  </Link>
                </Button>
              )}
              {removal && texts && (
                <ConfirmDialog
                  triggerLabel={texts.label}
                  triggerIcon={
                    <Icon icon={removal === 'restore' ? ArchiveRestore : Trash2} size={20} />
                  }
                  title={`¿${texts.label} «${title}»?`}
                  description={texts.description}
                  confirmLabel={texts.confirm}
                  pendingLabel="Procesando…"
                  destructive={texts.destructive}
                  action={removeRecord}
                  fields={{ __resource: def.slug, __id: asText(row.id), __op: removal }}
                />
              )}
            </>
          ) : undefined
        }
      />
      <Notice code={firstParam(params.aviso)} />

      <RecordSheet>
        {sections.map((section) => (
          <SheetSection key={section.title} title={section.title} lines={resolve(section)} />
        ))}
      </RecordSheet>

      {def.children?.map((childSlug) => {
        const child = resourceBySlug(childSlug);
        return child ? (
          <ChildSection
            key={childSlug}
            supabase={supabase}
            def={child}
            parentId={asText(row.id)}
            canWrite={false}
            timeZone={timeZone}
          />
        ) : null;
      })}
    </>
  );
}
