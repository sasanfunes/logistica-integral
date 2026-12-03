/** Removal from a list row or a record sheet: archive (catalogs), restore, or delete. */
export type RemovalOp = 'archive' | 'restore' | 'delete';

export const REMOVAL_TEXTS: Record<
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

/** What removing does for a resource and record state. */
export function removalOp(removal: 'archive' | 'delete', archived: boolean): RemovalOp {
  if (removal === 'delete') return 'delete';
  return archived ? 'restore' : 'archive';
}
