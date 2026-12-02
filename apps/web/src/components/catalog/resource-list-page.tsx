import { Archive, Plus, Search } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type * as React from 'react';
import { firstParam, Notice, type SearchParams } from '@/components/catalog/notice';
import { Icon } from '@/components/icon';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { hasAnyRole } from '@/lib/auth/roles';
import { requireRoles } from '@/lib/auth/session';
import { countryTimeZone, listRows, PAGE_SIZE } from '@/lib/catalog/data';
import { resourceBySlug, resourcePath } from '@/lib/catalog/resources';
import { areaOf, navItem } from '@/lib/navigation';
import { createClient } from '@/lib/supabase/server';
import { asText } from '@/lib/catalog/values';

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
  const [{ rows, total, error }, timeZone] = await Promise.all([
    listRows(supabase, def, { q, archived, page }),
    countryTimeZone(supabase),
  ]);

  const base = resourcePath(def);
  const href = (extra: Record<string, string | undefined>): string => {
    const sp = new URLSearchParams();
    const merged = { q: q || undefined, archivados: archived ? '1' : undefined, ...extra };
    for (const [k, v] of Object.entries(merged)) if (v) sp.set(k, v);
    const qs = sp.toString();
    return qs ? `${base}?${qs}` : base;
  };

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

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {def.searchColumns.length > 0 && (
          <form role="search" action={base} className="flex min-w-0 flex-1 gap-2 sm:max-w-md">
            {archived && <input type="hidden" name="archivados" value="1" />}
            <label htmlFor="buscar" className="sr-only">
              Buscar
            </label>
            <Input
              id="buscar"
              name="q"
              type="search"
              defaultValue={q}
              placeholder={def.searchPlaceholder ?? 'Buscar'}
              className="min-w-0"
            />
            <Button type="submit" variant="secondary" size="icon" aria-label="Buscar">
              <Icon icon={Search} size={20} />
            </Button>
          </form>
        )}
        {def.removal === 'archive' && (
          <Button asChild variant="text" className="ml-auto">
            <Link href={archived ? base : `${base}?archivados=1`}>
              <Icon icon={Archive} size={20} />
              {archived ? 'Ver activos' : 'Ver archivados'}
            </Link>
          </Button>
        )}
      </div>

      {error ? (
        <Alert tone="danger" title="No pudimos cargar la lista. Recarga la página." />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={nav.icon}
          title={
            q
              ? 'Sin resultados para esa búsqueda'
              : archived
                ? 'Aún no hay registros archivados'
                : `Aún no hay ${def.plural.toLowerCase()}`
          }
          description={
            q
              ? 'Prueba con otra palabra o revisa la ortografía.'
              : canWrite && !archived
                ? `Agrega el primero con «${def.newLabel}».`
                : 'Cuando se registren aparecerán aquí.'
          }
        />
      ) : (
        <>
          <Table caption={def.plural}>
            <THead>
              <tr>
                {def.columns.map((c) => (
                  <TH key={c.header}>{c.header}</TH>
                ))}
                <TH>
                  <span className="sr-only">Acciones</span>
                </TH>
              </tr>
            </THead>
            <TBody>
              {rows.map((row) => (
                <TR key={asText(row.id)}>
                  {def.columns.map((c) => (
                    <TD key={c.header} className={c.className}>
                      {c.cell(row, { timeZone })}
                    </TD>
                  ))}
                  <TD className="text-right whitespace-nowrap">
                    <Link
                      href={`${base}/${asText(row.id)}`}
                      className="inline-flex min-h-11 items-center px-2 text-[13px] font-bold text-li-blue underline-offset-4 hover:underline"
                    >
                      {canWrite ? 'Editar' : 'Ver'}
                      <span className="sr-only"> {def.title(row)}</span>
                    </Link>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            hrefFor={(p) => href({ pagina: String(p) })}
          />
        </>
      )}
    </>
  );
}
