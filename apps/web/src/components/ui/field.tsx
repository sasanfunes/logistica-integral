import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Label + control + help/error, wired for screen readers. Labels stay visible (never only a
 * placeholder). Error text explains how to fix the value.
 */
export function Field({
  label,
  hint,
  error,
  optional = false,
  className,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  className?: string;
  children: React.ReactElement<{
    id?: string;
    'aria-describedby'?: string;
    'aria-invalid'?: boolean;
  }>;
}): React.JSX.Element {
  const autoId = React.useId();
  const id = children.props.id ?? autoId;
  const helpId = `${id}-help`;
  const control = React.cloneElement(children, {
    id,
    'aria-describedby': hint || error ? helpId : undefined,
    'aria-invalid': error ? true : undefined,
  });
  return (
    <div className={cn('grid content-start gap-2', className)}>
      <label
        htmlFor={id}
        className="flex items-baseline justify-between text-[13px] font-bold text-li-deep"
      >
        {label}
        {optional && (
          <span className="font-mono text-[10px] font-normal uppercase text-li-muted">
            Opcional
          </span>
        )}
      </label>
      {control}
      {(error || hint) && (
        <p id={helpId} className={cn('text-xs', error ? 'text-li-danger-fg' : 'text-li-muted')}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
