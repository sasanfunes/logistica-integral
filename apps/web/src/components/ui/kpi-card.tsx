import type { LucideIcon } from 'lucide-react';
import type * as React from 'react';
import { Icon } from '@/components/icon';
import { cn } from '@/lib/utils';

/** Key figure: mono label, display number, trend note. The critical figure comes first. */
export function KpiCard({
  label,
  value,
  unit,
  note,
  icon,
  className,
}: {
  label: string;
  value: string;
  unit?: string;
  note?: React.ReactNode;
  icon?: LucideIcon;
  className?: string;
}): React.JSX.Element {
  return (
    <article
      className={cn(
        'relative min-h-32 border border-border border-t-[3px] border-t-li-blue bg-white p-[18px]',
        className,
      )}
    >
      <p className="li-label">{label}</p>
      <p className="mt-2 font-display text-[32px] leading-none text-li-deep">
        {value}
        {unit && <small className="ml-1 text-base">{unit}</small>}
      </p>
      {note && <p className="mt-2 text-xs text-muted-foreground">{note}</p>}
      {icon && (
        <span className="absolute top-[18px] right-[17px] text-li-blue">
          <Icon icon={icon} size={20} />
        </span>
      )}
    </article>
  );
}
