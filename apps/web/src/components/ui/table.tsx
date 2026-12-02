import type * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Data table: surface header with mono labels, hairline rows. Scrolls horizontally inside
 * its own box on phones (the page itself never scrolls sideways).
 */
export function Table({
  className,
  caption,
  children,
  ...props
}: React.ComponentProps<'table'> & { caption?: string }): React.JSX.Element {
  return (
    <div className="relative w-full overflow-x-auto border border-li-line bg-white">
      <table className={cn('w-full border-collapse text-sm', className)} {...props}>
        {caption && <caption className="sr-only">{caption}</caption>}
        {children}
      </table>
    </div>
  );
}

export function THead(props: React.ComponentProps<'thead'>): React.JSX.Element {
  return <thead className="bg-li-fog" {...props} />;
}

export function TBody(props: React.ComponentProps<'tbody'>): React.JSX.Element {
  return <tbody {...props} />;
}

export function TR({ className, ...props }: React.ComponentProps<'tr'>): React.JSX.Element {
  return (
    <tr
      className={cn('border-b border-li-line last:border-b-0 hover:bg-li-fog/60', className)}
      {...props}
    />
  );
}

export function TH({ className, ...props }: React.ComponentProps<'th'>): React.JSX.Element {
  return (
    <th
      scope="col"
      className={cn(
        'h-10 border-b border-li-line px-4 text-left lg:h-9 lg:px-3 font-mono text-[11px] font-medium tracking-[0.08em] whitespace-nowrap text-li-muted uppercase',
        className,
      )}
      {...props}
    />
  );
}

export function TD({ className, ...props }: React.ComponentProps<'td'>): React.JSX.Element {
  return (
    <td
      className={cn('px-4 py-3 align-middle text-li-deep lg:px-3 lg:py-2', className)}
      {...props}
    />
  );
}

/** «Editar» / «Ver» link at the end of a row (44 px touch target; 28 px on desktop). */
export const rowActionClass =
  'inline-flex min-h-11 items-center px-2 text-[13px] font-bold text-li-blue underline-offset-4 hover:underline lg:min-h-7';
