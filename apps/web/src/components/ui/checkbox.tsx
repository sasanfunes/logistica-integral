import type * as React from 'react';
import { cn } from '@/lib/utils';

/** Checkbox with its label as part of the 44 px touch target. */
export function Checkbox({
  label,
  hint,
  className,
  ...props
}: Omit<React.ComponentProps<'input'>, 'type'> & {
  label: string;
  hint?: string;
}): React.JSX.Element {
  return (
    <label
      className={cn(
        'flex min-h-11 cursor-pointer items-start gap-3 py-2.5 text-sm lg:min-h-9 lg:py-2 text-li-deep has-disabled:cursor-not-allowed has-disabled:opacity-60',
        className,
      )}
    >
      <input
        type="checkbox"
        className="mt-0.5 size-[18px] shrink-0 cursor-pointer appearance-none rounded-[2px] border-2 border-li-blue bg-white bg-center bg-no-repeat checked:border-li-blue checked:bg-li-blue checked:bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22><path d=%22M3.5 8.5l3 3 6-7%22 fill=%22none%22 stroke=%22white%22 stroke-width=%222%22 stroke-linecap=%22square%22/></svg>')] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-li-blue disabled:cursor-not-allowed"
        {...props}
      />
      <span className="grid gap-0.5">
        <span className="font-semibold">{label}</span>
        {hint && <span className="text-xs text-li-muted">{hint}</span>}
      </span>
    </label>
  );
}
