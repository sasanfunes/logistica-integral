import { Check } from 'lucide-react';
import type * as React from 'react';
import { Icon } from '@/components/icon';
import { cn } from '@/lib/utils';

export interface TimelineItem {
  title: string;
  detail?: string;
  state: 'done' | 'current' | 'pending';
}

const STATE_LABEL: Record<TimelineItem['state'], string> = {
  done: 'Completado',
  current: 'En curso',
  pending: 'Pendiente',
};

/** Vertical progress list. State is conveyed by icon, color and an accessible label. */
export function Timeline({
  items,
  className,
}: {
  items: TimelineItem[];
  className?: string;
}): React.JSX.Element {
  return (
    <ol className={cn('grid', className)}>
      {items.map((item, i) => (
        <li key={item.title} className="relative grid grid-cols-[28px_1fr] gap-3 pb-5 last:pb-0">
          {i < items.length - 1 && (
            <span
              aria-hidden
              className={cn(
                'absolute top-7 bottom-0 left-[13px] w-0.5',
                item.state === 'done' ? 'bg-li-blue' : 'bg-li-line',
              )}
            />
          )}
          <span
            className={cn(
              'relative grid size-7 place-items-center border-2',
              item.state === 'done' && 'border-li-blue bg-li-blue text-white',
              item.state === 'current' && 'border-li-yellow bg-li-yellow text-li-deep',
              item.state === 'pending' && 'border-li-line bg-white',
            )}
          >
            {item.state === 'done' && <Icon icon={Check} size={16} />}
            <span className="sr-only">{STATE_LABEL[item.state]}</span>
          </span>
          <span className="pt-0.5">
            <span className="block font-bold text-li-deep">{item.title}</span>
            {item.detail && (
              <span className="block text-sm text-muted-foreground">{item.detail}</span>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}
