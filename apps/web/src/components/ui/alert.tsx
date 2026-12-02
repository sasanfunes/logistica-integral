import { CircleCheck, CircleX, Info, TriangleAlert, X } from 'lucide-react';
import type * as React from 'react';
import { Icon } from '@/components/icon';
import { cn } from '@/lib/utils';

export type AlertTone = 'info' | 'warning' | 'success' | 'danger';

const TONES: Record<AlertTone, { box: string; icon: typeof Info }> = {
  info: { box: 'border-l-li-blue bg-li-mist text-li-blue', icon: Info },
  warning: { box: 'border-l-li-warning bg-li-warning-bg text-li-warning-fg', icon: TriangleAlert },
  success: { box: 'border-l-li-success bg-li-success-bg text-li-success-fg', icon: CircleCheck },
  danger: { box: 'border-l-li-danger bg-li-danger-bg text-li-danger-fg', icon: CircleX },
};

/** Inline message: color + icon + text, never color alone. Errors say how to fix them. */
export function Alert({
  tone = 'info',
  title,
  children,
  onDismiss,
  className,
}: {
  tone?: AlertTone;
  title: string;
  children?: React.ReactNode;
  onDismiss?: () => void;
  className?: string;
}): React.JSX.Element {
  const t = TONES[tone];
  return (
    <div
      role={tone === 'danger' || tone === 'warning' ? 'alert' : 'status'}
      className={cn('grid grid-cols-[22px_1fr_auto] gap-2.5 border-l-4 p-4', t.box, className)}
    >
      <Icon icon={t.icon} size={20} />
      <div>
        <p className="text-sm font-bold">{title}</p>
        {children && <div className="mt-1 text-sm leading-snug">{children}</div>}
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          className="-m-2 grid size-11 place-items-center lg:size-9"
          aria-label="Cerrar aviso"
        >
          <Icon icon={X} size={16} />
        </button>
      ) : (
        <span />
      )}
    </div>
  );
}
