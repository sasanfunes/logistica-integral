import type * as React from 'react';
import { cn } from '@/lib/utils';

export const fieldBase =
  'w-full rounded-[2px] border border-input bg-white px-3 text-sm text-li-deep placeholder:text-li-muted/80 outline-none transition-colors duration-200 focus-visible:border-2 focus-visible:border-li-blue focus-visible:outline-none aria-invalid:border-2 aria-invalid:border-li-danger disabled:cursor-not-allowed disabled:border-[#d9dee6] disabled:bg-[#eef1f5] disabled:text-[#7c8799]';

function Input({ className, ...props }: React.ComponentProps<'input'>): React.JSX.Element {
  return <input data-slot="input" className={cn(fieldBase, 'h-11 lg:h-9', className)} {...props} />;
}

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>): React.JSX.Element {
  return (
    <textarea
      data-slot="textarea"
      className={cn(fieldBase, 'min-h-22 resize-y py-3 leading-normal', className)}
      {...props}
    />
  );
}

/** Input with a unit suffix (kg, m, m³, %…). Field's id/aria props reach the input. */
function InputWithUnit({
  unit,
  className,
  ...props
}: React.ComponentProps<'input'> & { unit?: string | null | undefined }): React.JSX.Element {
  if (!unit) return <Input className={className} {...props} />;
  return (
    <div className="relative">
      <Input {...props} className={cn('pr-12', className)} />
      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 font-mono text-[12px] text-li-muted">
        {unit}
      </span>
    </div>
  );
}

export { Input, InputWithUnit, Textarea };
