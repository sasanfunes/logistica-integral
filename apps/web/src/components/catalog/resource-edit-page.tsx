import { notFound, redirect } from 'next/navigation';
import type * as React from 'react';
import { ChildSection } from '@/components/catalog/child-section';
import { firstParam, Notice, type SearchParams } from '@/components/catalog/notice';
import { ResourceForm } from '@/components/catalog/resource-form';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { hasAnyRole } from '@/lib/auth/roles';
import { requireRoles } from '@/lib/auth/session';
import { countryTimeZone, fetchOptionRows, getRow, toOptions } from '@/lib/catalog/data';
import { rowToDefaults } from '@/lib/catalog/fields';
import { resourceBySlug, resourcePath } from '@/lib/catalog/resources';
import { areaOf, navItem } from '@/lib/navigation';
import { createClient } from '@/lib/supabase/server';
import { asText } from '@/lib/catalog/values';

/**
 * Form to create a record (no `id`) or edit one, with its child records below. Read-only
 * users and archived records go to the record sheet instead: removal lives there and on the
 * list.
 */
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
  const base = resourcePath(def);
  if (!canWrite) {
    if (id) redirect(`${base}/${id}`);
    notFound();
  }

  const supabase = await createClient();
  if (!supabase) notFound();
  // One round trip: the record, the country's zone and the option lists load together.
  const [row, timeZone, optionRows] = await Promise.all([
    id ? getRow(supabase, def, id) : Promise.resolve(null),
    countryTimeZone(supabase),
    fetchOptionRows(supabase, def.fields),
  ]);
  if (id && !row) notFound();
  // Archived records are read-only until restored (from the sheet or the archived list).
  if (id && row?.archived_at) redirect(`${base}/${id}`);
  const options = toOptions(def.fields, optionRows, row);
  const params = await searchParams;

  return (
    <>
      <PageHeader
        eyebrow={`${areaOf(def.navId) ?? def.plural} · ${def.plural}`}
        title={row ? def.title(row) : def.newLabel}
        description={row ? undefined : def.description}
      />
      <Notice code={firstParam(params.aviso)} />
      <Card accent className="p-5 sm:p-6 lg:p-5">
        <ResourceForm
          resource={def.slug}
          id={id}
          fields={def.fields}
          defaults={rowToDefaults(def.fields, row, { timeZone })}
          options={options}
          readOnly={false}
          submitLabel={row ? 'Guardar cambios' : `Crear ${def.singular}`}
          cancelHref={id ? `${base}/${id}` : base}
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
              canWrite={hasAnyRole(user.roles, child.writeRoles)}
              timeZone={timeZone}
            />
          ) : null;
        })}
    </>
  );
}
