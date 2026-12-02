'use client';

import { ArchiveRestore, Eye, Settings } from 'lucide-react';
import Link from 'next/link';
import type * as React from 'react';
import { removeRecord } from '@/app/(app)/administracion/actions';
import { Icon } from '@/components/icon';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { rowIconClass, rowRemoveTrigger } from '@/components/ui/table';

export type RemovalOp = 'archive' | 'restore' | 'delete';

/** What the trash (or restore) icon of each row does; null when the user may not remove. */
export interface RowRemoval {
  resource: string;
  op: RemovalOp;
}

const TEXTS: Record<
  RemovalOp,
  { label: string; description: string; confirm: string; destructive: boolean }
> = {
  // Catalogs are archived (soft delete): the user sees «Eliminar» and learns how to undo it.
  archive: {
    label: 'Eliminar',
    description:
      'Deja de aparecer en las listas y en la planeación. Si te equivocas, lo recuperas en «Ver archivados».',
    confirm: 'Eliminar',
    destructive: true,
  },
  restore: {
    label: 'Restaurar',
    description: 'Vuelve a aparecer en las listas y en la planeación.',
    confirm: 'Restaurar',
    destructive: false,
  },
  delete: {
    label: 'Eliminar',
    description: 'Se borra de forma definitiva.',
    confirm: 'Eliminar',
    destructive: true,
  },
};

/**
 * Icons at the end of a table row: a gear to edit (an eye when the row is read-only) and,
 * for users who may remove records, a trash can (or restore) that asks for confirmation.
 */
export function RowActions({
  id,
  href,
  title,
  editable,
  removal,
}: {
  id: string;
  href: string;
  /** Row name for screen readers and the dialog («ODS-CHO · Fábrica Odessa»). */
  title: string;
  editable: boolean;
  removal?: RowRemoval | null;
}): React.JSX.Element {
  const editLabel = editable ? 'Editar' : 'Ver';
  const texts = removal ? TEXTS[removal.op] : null;
  return (
    <span className="inline-flex items-center gap-1">
      <Link
        href={href}
        className={rowIconClass}
        aria-label={`${editLabel} ${title}`}
        title={editLabel}
      >
        <Icon icon={editable ? Settings : Eye} size={20} />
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
