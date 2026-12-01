import type * as React from 'react';
import { cn } from '@/lib/utils';

export type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

const TONES: Record<StatusTone, string> = {
  neutral: 'border-l-li-neutral bg-li-fog text-li-deep',
  info: 'border-l-li-blue bg-li-mist text-li-deep',
  success: 'border-l-li-success bg-li-success-bg text-li-success-fg',
  warning: 'border-l-li-warning bg-li-warning-bg text-li-warning-fg',
  danger: 'border-l-li-danger bg-li-danger-bg text-li-danger-fg',
};

/** Operational status: 3 px left border + tinted background + uppercase mono text. */
export function StatusBadge({
  tone = 'neutral',
  className,
  ...props
}: React.ComponentProps<'span'> & { tone?: StatusTone }): React.JSX.Element {
  return (
    <span
      data-slot="status-badge"
      data-tone={tone}
      className={cn(
        'inline-flex items-center border-l-[3px] px-2.5 py-1.5 font-mono text-[11px] uppercase leading-none tracking-[0.04em]',
        TONES[tone],
        className,
      )}
      {...props}
    />
  );
}
