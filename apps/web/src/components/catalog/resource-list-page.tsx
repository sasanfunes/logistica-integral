import { Archive, Plus } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type * as React from 'react';
import { FilterableTable, type FilterableRow } from '@/components/catalog/filterable-table';
import { LiveSearch } from '@/components/catalog/live-search';
import { firstParam, Notice, type SearchParams } from '@/components/catalog/notice';
import { ClickableRow, RowLink } from '@/components/catalog/clickable-row';
import { RowActions, type RowRemoval } from '@/components/catalog/row-actions';
import { Icon } from '@/components/icon';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { Table, TBody, TD, TH, THead } from '@/components/ui/table';
import { hasAnyRole } from '@/lib/auth/roles';
import { requireRoles } from '@/lib/auth/session';
import { countryTimeZone, listAllRows, listRows, PAGE_SIZE } from '@/lib/catalog/data';
import { nodeText } from '@/lib/catalog/node-text';
import { resourceBySlug, resourcePath, type ResourceDef, type Row } from '@/lib/catalog/resources';
import { removalOp } from '@/lib/catalog/removal';
import { normalizeText } from '@/lib/catalog/search';
import { areaOf, navItem } from '@/lib/navigation';
import { createClient } from '@/lib/supabase/server';
import { asText } from '@/lib/catalog/values';
import { cn } from '@/lib/utils';

/** Row prepared for the browser: cells rendered here, search text = what it shows and more. */
function filterableRow(def: ResourceDef, row: Row, base: string, timeZone: string): FilterableRow {
  const cells = def.columns.map((c) => c.cell(row, { timeZone }));
  const title = def.title(row);
  const hidden = def.searchColumns.map((column) => asText(row[column]));
  return {
    id: asText(row.id),
    cells,
    search: normalizeText([nodeText(cells), title, ...hidden].join(' ')),
    href: `${base}/${asText(row.id)}`,
    title,
  };
}

export async function ResourceListPage({
  slug,
  searchParams,
}: {
  slug: string;
  searchParams: SearchParams;
}): Promise<React.JSX.Element> {
  const def = resourceBySlug(slug);
  if (!def || def.parent) notFound();
  const nav = navItem(def.navId);
  const user = await requireRoles(nav.roles);
  const canWrite = hasAnyRole(user.roles, def.writeRoles);

  const params = await searchParams;
  const q = firstParam(params.q) ?? '';
  const archived = firstParam(params.archivados) === '1' && def.removal === 'archive';
  const page = Math.max(1, Number.parseInt(firstParam(params.pagina) ?? '1', 10) || 1);

  const supabase = await createClient();
  if (!supabase) notFound();
  const [all, timeZone] = await Promise.all([
    listAllRows(supabase, def, archived),
    countryTimeZone(supabase),
  ]);
  // Lists that fit are filtered in the browser on every keystroke; larger ones page and
  // search on the server.
  const server = all.complete ? null : await listRows(supabase, def, { q, archived, page });

  const base = resourcePath(def);
  const href = (extra: Record<string, string | undefined>): string => {
    const sp = new URLSearchParams();
    const merged = { q: q || undefined, archivados: archived ? '1' : undefined, ...extra };
    for (const [k, v] of Object.entries(merged)) if (v) sp.set(k, v);
    const qs = sp.toString();
    return qs ? `${base}?${qs}` : base;
  };
  const placeholder = def.searchPlaceholder ?? 'Buscar';
  // Archived records are read-only until restored.
  const editable = canWrite && !archived;
  const removal: RowRemoval | null = hasAnyRole(user.roles, def.deleteRoles)
    ? { resource: def.slug, op: removalOp(def.removal, archived) }
    : null;

  const archiveToggle =
    def.removal === 'archive' ? (
      <Button asChild variant="text" className="ml-auto">
        <Link href={archived ? base : `${base}?archivados=1`}>
          <Icon icon={Archive} size={20} />
          {archived ? 'Ver activos' : 'Ver archivados'}
        </Link>
      </Button>
    ) : null;

  const noRecords = (
    <EmptyState
      icon={nav.icon}
      title={
        archived ? 'Aún no hay registros archivados' : `Aún no hay ${def.plural.toLowerCase()}`
      }
      description={
        canWrite && !archived
          ? `Agrega el primero con «${def.newLabel}».`
          : 'Cuando se registren aparecerán aquí.'
      }
    />
  );
  const noMatches = (
    <EmptyState
      icon={nav.icon}
      title="Sin resultados para esa búsqueda"
      description="Prueba con otra palabra o revisa la ortografía."
    />
  );

  return (
    <>
      <PageHeader
        eyebrow={
          archived
            ? `${areaOf(def.navId) ?? def.plural} · archivados`
            : (areaOf(def.navId) ?? def.plural)
        }
        title={def.plural}
        description={def.description}
        actions={
          canWrite && !archived ? (
            <Button asChild>
              <Link href={`${base}/nuevo`}>
                <Icon icon={Plus} size={20} />
                {def.newLabel}
              </Link>
            </Button>
          ) : undefined
        }
      />
      <Notice code={firstParam(params.aviso)} />

      {all.error || server?.error ? (
        <Alert tone="danger" title="No pudimos cargar la lista. Recarga la página." />
      ) : server ? (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {def.searchColumns.length > 0 && (
              <LiveSearch
                basePath={base}
                initialQuery={q}
                archived={archived}
                placeholder={placeholder}
              />
            )}
            {archiveToggle}
          </div>
          <p className="sr-only" aria-live="polite">
            {q ? `${server.total} resultado${server.total === 1 ? '' : 's'} para «${q}»` : ''}
          </p>
          {server.rows.length === 0 ? (
            q ? (
              noMatches
            ) : (
              noRecords
            )
          ) : (
            <>
              <Table caption={def.plural}>
                <THead>
                  <tr>
                    {def.columns.map((c) => (
                      <TH key={c.header} className={cn(c.align === 'right' && 'text-right')}>
                        {c.header}
                      </TH>
                    ))}
                    <TH className="w-px">
                      <span className="sr-only">Acciones</span>
                    </TH>
                  </tr>
                </THead>
                <TBody>
                  {server.rows.map((row) => {
                    const rowHref = `${base}/${asText(row.id)}`;
                    return (
                      <ClickableRow key={asText(row.id)} href={rowHref}>
                        {def.columns.map((c, i) => (
                          <TD
                            key={c.header}
                            className={cn(c.align === 'right' && 'text-right', c.className)}
                          >
                            {i === 0 ? (
                              <RowLink href={rowHref}>{c.cell(row, { timeZone })}</RowLink>
                            ) : (
                              c.cell(row, { timeZone })
                            )}
                          </TD>
                        ))}
                        <TD className="py-1 text-right whitespace-nowrap lg:py-1">
                          <RowActions
                            id={asText(row.id)}
                            href={rowHref}
                            editHref={editable ? `${rowHref}/editar` : null}
                            title={def.title(row)}
                            removal={removal}
                          />
                        </TD>
                      </ClickableRow>
                    );
                  })}
                </TBody>
              </Table>
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={server.total}
                hrefFor={(p) => href({ pagina: String(p) })}
              />
            </>
          )}
        </>
      ) : all.rows.length === 0 ? (
        <>
          {archiveToggle && <div className="mb-4 flex">{archiveToggle}</div>}
          {noRecords}
        </>
      ) : (
        <FilterableTable
          caption={def.plural}
          columns={def.columns.map((c) => ({
            header: c.header,
            className: c.className,
            align: c.align,
          }))}
          rows={all.rows.map((row) => filterableRow(def, row, base, timeZone))}
          initialQuery={q}
          placeholder={placeholder}
          editable={editable}
          removal={removal}
          basePath={base}
          archived={archived}
          toolbarEnd={archiveToggle}
          noMatches={noMatches}
        />
      )}
    </>
  );
}
