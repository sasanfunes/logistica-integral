'use client';

import { ArchiveRestore, Eye, Settings } from 'lucide-react';
import Link from 'next/link';
import type * as React from 'react';
import { removeRecord } from '@/app/(app)/administracion/actions';
import { Icon } from '@/components/icon';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { rowIconClass, rowRemoveTrigger } from '@/components/ui/table';
import { REMOVAL_TEXTS, type RemovalOp } from '@/lib/catalog/removal';

/** What the trash (or restore) icon of each row does; null when the user may not remove. */
export interface RowRemoval {
  resource: string;
  op: RemovalOp;
}

/**
 * Icons at the end of a table row: a gear to edit (`editHref`) or, for read-only rows, an eye
 * to open the record; for users who may remove records, a trash can (or restore) that asks
 * for confirmation.
 */
export function RowActions({
  id,
  href,
  editHref,
  title,
  removal,
}: {
  id: string;
  /** The record sheet (also where the row itself leads). */
  href: string;
  /** Edit page; without it the row is read-only and shows an eye. */
  editHref?: string | null;
  /** Row name for screen readers and the dialog («ODS-CHO · Fábrica Odessa»). */
  title: string;
  removal?: RowRemoval | null;
}): React.JSX.Element {
  const editLabel = editHref ? 'Editar' : 'Ver';
  const texts = removal ? REMOVAL_TEXTS[removal.op] : null;
  return (
    <span className="inline-flex items-center gap-1">
      <Link
        href={editHref ?? href}
        className={rowIconClass}
        aria-label={`${editLabel} ${title}`}
        title={editLabel}
      >
        <Icon icon={editHref ? Settings : Eye} size={20} />
      </Link>
      {removal && texts && (
        <ConfirmDialog
          triggerLabel={texts.label}
          trigger={
            removal.op === 'restore'
              ? {
                  content: <Icon icon={ArchiveRestore} size={20} />,
                  className: rowIconClass,
                  ariaLabel: `${texts.label} ${title}`,
                  title: texts.label,
                }
              : rowRemoveTrigger(texts.label, title)
          }
          title={`¿${texts.label} «${title}»?`}
          description={texts.description}
          confirmLabel={texts.confirm}
          pendingLabel="Procesando…"
          destructive={texts.destructive}
          action={removeRecord}
          fields={{ __resource: removal.resource, __id: id, __op: removal.op, __return: 'list' }}
        />
      )}
    </span>
  );
}
