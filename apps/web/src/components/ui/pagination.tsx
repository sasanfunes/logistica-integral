import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import type * as React from 'react';
import { Icon } from '@/components/icon';
import { cn } from '@/lib/utils';

/** "Mostrando 21–40 de 54" + previous/next links that keep the other query params. */
export function Pagination({
  page,
  pageSize,
  total,
  hrefFor,
}: {
  page: number;
  pageSize: number;
  total: number;
  hrefFor: (page: number) => string;
}): React.JSX.Element | null {
  if (total === 0) return null;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const linkClass =
    'inline-flex min-h-11 items-center gap-1.5 px-3 text-[13px] font-bold text-li-blue hover:bg-li-fog lg:min-h-9';
  return (
    <nav
      aria-label="Paginación"
      className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[13px] text-li-muted"
    >
      <span>
        Mostrando {from}–{to} de {total}
      </span>
      {pages > 1 && (
        <span className="flex items-center gap-1">
          {page > 1 ? (
            <Link href={hrefFor(page - 1)} className={linkClass} rel="prev">
              <Icon icon={ChevronLeft} size={16} /> Anterior
            </Link>
          ) : (
            <span className={cn(linkClass, 'opacity-40')} aria-disabled>
              <Icon icon={ChevronLeft} size={16} /> Anterior
            </span>
          )}
          <span className="font-mono text-[11px]">
            {page} / {pages}
          </span>
          {page < pages ? (
            <Link href={hrefFor(page + 1)} className={linkClass} rel="next">
              Siguiente <Icon icon={ChevronRight} size={16} />
            </Link>
          ) : (
            <span className={cn(linkClass, 'opacity-40')} aria-disabled>
              Siguiente <Icon icon={ChevronRight} size={16} />
            </span>
          )}
        </span>
      )}
    </nav>
  );
}
