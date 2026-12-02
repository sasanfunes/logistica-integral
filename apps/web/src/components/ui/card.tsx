import type * as React from 'react';
import { cn } from '@/lib/utils';

/** Straight block with a hairline border. `accent` adds the 3 px institutional top border. */
function Card({
  className,
  accent = false,
  ...props
}: React.ComponentProps<'div'> & { accent?: boolean }): React.JSX.Element {
  return (
    <div
      data-slot="card"
      className={cn(
        'flex flex-col gap-4 border border-border bg-card p-5 text-card-foreground lg:gap-3 lg:p-4',
        accent && 'border-t-[3px] border-t-li-blue',
        className,
      )}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<'div'>): React.JSX.Element {
  return <div data-slot="card-header" className={cn('grid gap-1.5', className)} {...props} />;
}

function CardTitle({ className, ...props }: React.ComponentProps<'h2'>): React.JSX.Element {
  return (
    <h2
      data-slot="card-title"
      className={cn('text-base font-bold leading-snug text-li-deep', className)}
      {...props}
    />
  );
}

function CardDescription({ className, ...props }: React.ComponentProps<'p'>): React.JSX.Element {
  return (
    <p
      data-slot="card-description"
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: React.ComponentProps<'div'>): React.JSX.Element {
  return <div data-slot="card-content" className={cn(className)} {...props} />;
}

export { Card, CardContent, CardDescription, CardHeader, CardTitle };
