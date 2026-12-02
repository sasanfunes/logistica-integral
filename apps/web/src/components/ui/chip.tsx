import type * as React from 'react';
import { cn } from '@/lib/utils';

/** Small label for categories, roles and filters (not a status: use StatusBadge). */
export function Chip({ className, ...props }: React.ComponentProps<'span'>): React.JSX.Element {
  return (
    <span
      data-slot="chip"
      className={cn(
        'inline-flex items-center border border-li-line bg-li-mist px-2 py-1 text-[12px] leading-none font-semibold text-li-blue',
        className,
      )}
      {...props}
    />
  );
}
