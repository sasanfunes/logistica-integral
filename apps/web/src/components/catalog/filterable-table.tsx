'use client';

import { Search } from 'lucide-react';
import * as React from 'react';
import { ClickableRow, RowLink } from '@/components/catalog/clickable-row';
import { RowActions, type RowRemoval } from '@/components/catalog/row-actions';
import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TBody, TD, TH, THead } from '@/components/ui/table';
import { matchesQuery } from '@/lib/catalog/search';
import { cn } from '@/lib/utils';

export interface FilterableColumn {
  header: string;
  className?: string | undefined;
  /** Numbers and amounts align right (header and cells). */
  align?: 'right' | undefined;
}

export interface FilterableRow {
  id: string;
  /** Cells rendered on the server, one per column. */
  cells: React.ReactNode[];
  /** Lowercase, accent-free text the query is matched against (what the row shows and more). */
  search: string;
  /** Record sheet: where a click on the row leads (its edit page is `${href}/editar`). */
  href: string;
  /** Row name for screen readers on the action icons ("Editar Fábrica Odessa"). */
  title: string;
}

/** Rows shown at first and added by «Ver más». */
const STEP = 50;
/** URL update after typing stops (browsers throttle frequent history writes). */
const URL_SYNC_MS = 300;

/**
 * Updates the address without telling the router. Next.js turns a plain `replaceState` into a
 * router restore that asks the server for this (dynamic) page again; passing the router's own
 * entry state (it marks it `__NA`) skips that round trip. Back/forward still work: the entry
 * keeps the router state and the server renders the list again from `?q=`.
 */
function replaceUrlQuietly(url: string): void {
  const state: unknown = window.history.state;
  window.history.replaceState(state && typeof state === 'object' ? { ...state } : state, '', url);
}

/**
 * Table of a complete list that filters in the browser on every keystroke: each word of the
 * query must appear somewhere in the row, ignoring accents and case. `?q=` mirrors the query
 * (no navigation) so returning to the list keeps the filter; without JavaScript the box is a
 * GET form and the server applies the same filter when rendering.
 */
export function FilterableTable({
  caption,
  columns,
  rows,
  initialQuery,
  placeholder,
  editable,
  removal,
  basePath,
  archived,
  toolbarEnd,
  noMatches,
}: {
  caption: string;
  columns: readonly FilterableColumn[];
  rows: readonly FilterableRow[];
  initialQuery: string;
  placeholder: string;
  /** Gear (edit page) on each row; otherwise an eye (record sheet). */
  editable: boolean;
  /** Trash or restore icon on each row; null when the user may not remove records. */
  removal: RowRemoval | null;
  basePath: string;
  archived: boolean;
  toolbarEnd?: React.ReactNode;
  /** Shown when the query matches nothing. */
  noMatches: React.ReactNode;
}): React.JSX.Element {
  const [query, setQuery] = React.useState(initialQuery);
  const [limit, setLimit] = React.useState(STEP);
  // Typing never waits for the table: React renders the filtered rows right after the input.
  const deferredQuery = React.useDeferredValue(query);

  const filtered = React.useMemo(
    () => rows.filter((r) => matchesQuery(r.search, deferredQuery)),
    [rows, deferredQuery],
  );
  const visible = filtered.slice(0, limit);
  const term = deferredQuery.trim();

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const q = query.trim();
      if (q) params.set('q', q);
      else params.delete('q');
      params.delete('pagina');
      const qs = params.toString();
      const next = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
      if (next !== `${window.location.pathname}${window.location.search}`) replaceUrlQuietly(next);
    }, URL_SYNC_MS);
    return () => window.clearTimeout(timer);
  }, [query]);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <form
          role="search"
          action={basePath}
          className="relative min-w-0 flex-1 sm:max-w-md"
          onSubmit={(e) => e.preventDefault()}
        >
          {archived && <input type="hidden" name="archivados" value="1" />}
          <label htmlFor="buscar" className="sr-only">
            Buscar
          </label>
          <Icon
            icon={Search}
            size={20}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-li-muted"
          />
          <Input
            id="buscar"
            name="q"
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(STEP);
            }}
            placeholder={placeholder}
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 pl-10"
          />
        </form>
        {toolbarEnd}
      </div>

      <p className="sr-only" aria-live="polite">
        {term
          ? `${filtered.length} resultado${filtered.length === 1 ? '' : 's'} para «${term}»`
          : ''}
      </p>

      {filtered.length === 0 ? (
        noMatches
      ) : (
        <>
          <Table caption={caption}>
            <THead>
              <tr>
                {columns.map((c) => (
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
              {visible.map((row) => (
                <ClickableRow key={row.id} href={row.href}>
                  {row.cells.map((cell, i) => (
                    <TD
                      key={columns[i]?.header ?? i}
                      className={cn(
                        columns[i]?.align === 'right' && 'text-right',
                        columns[i]?.className,
                      )}
                    >
                      {i === 0 ? <RowLink href={row.href}>{cell}</RowLink> : cell}
                    </TD>
                  ))}
                  <TD className="py-1 text-right whitespace-nowrap lg:py-1">
                    <RowActions
                      id={row.id}
                      href={row.href}
                      editHref={editable ? `${row.href}/editar` : null}
                      title={row.title}
                      removal={removal}
                    />
                  </TD>
                </ClickableRow>
              ))}
            </TBody>
          </Table>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-[12px] text-li-muted">
              {term
                ? `${filtered.length} de ${rows.length}`
                : `${rows.length} ${rows.length === 1 ? 'registro' : 'registros'}`}
              {visible.length < filtered.length ? ` · mostrando ${visible.length}` : ''}
            </p>
            {visible.length < filtered.length && (
              <Button variant="secondary" onClick={() => setLimit((l) => l + STEP)}>
                Ver más
              </Button>
            )}
          </div>
        </>
      )}
    </>
  );
}
