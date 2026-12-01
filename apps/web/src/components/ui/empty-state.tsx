import type { LucideIcon } from 'lucide-react';
import type * as React from 'react';
import { Icon } from '@/components/icon';
import { cn } from '@/lib/utils';

/** Empty state: what is missing and the next action ("Aún no hay…", never "No hay datos"). */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}): React.JSX.Element {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 border border-dashed border-border px-6 py-10 text-center',
        className,
      )}
    >
      <span className="grid size-14 place-items-center bg-li-mist text-li-blue">
        <Icon icon={icon} size={24} />
      </span>
      <p className="font-bold text-li-deep">{title}</p>
      <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      {action}
    </div>
  );
}
