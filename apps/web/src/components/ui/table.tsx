import { Trash2 } from 'lucide-react';
import type * as React from 'react';
import { Icon } from '@/components/icon';
import { cn } from '@/lib/utils';

/**
 * Data table: white header with small mono labels, hairline rows. Scrolls horizontally
 * inside its own box on phones (the page itself never scrolls sideways).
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
  return <thead className="bg-white" {...props} />;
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
        'h-11 border-b border-li-line px-4 text-left font-mono text-[11px] font-medium tracking-[0.08em] whitespace-nowrap text-li-muted uppercase lg:h-10',
        className,
      )}
      {...props}
    />
  );
}

export function TD({ className, ...props }: React.ComponentProps<'td'>): React.JSX.Element {
  return (
    <td className={cn('px-4 py-3 align-middle text-li-deep lg:py-2.5', className)} {...props} />
  );
}

/**
 * Two-line cell: the main value on top (bold) and its details below in small muted text,
 * e.g. a site's name with «ODS-CHO · Fábrica» (codes go in `<Code>` inside the details).
 */
export function CellStack({
  primary,
  secondary,
  strong = true,
}: {
  primary: React.ReactNode;
  secondary?: React.ReactNode;
  /** Bold main line (the row's name); false for ordinary values. */
  strong?: boolean;
}): React.JSX.Element {
  return (
    <span className="grid gap-0.5">
      <span className={strong ? 'font-bold' : undefined}>{primary}</span>
      {secondary !== undefined && secondary !== null && secondary !== '' && (
        <span className="text-[12px] text-li-muted">{secondary}</span>
      )}
    </span>
  );
}

/** Code or key inside a cell (mono), e.g. «ODS-CHO» in «ODS-CHO · Fábrica». */
export function Code({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <span className="font-mono">{children}</span>;
}

/** Icon-only row action (edit, delete…): 44 px touch target, 32 px on desktop. */
export const rowIconClass =
  'inline-flex size-11 items-center justify-center rounded-[2px] text-li-muted transition-colors duration-200 hover:bg-li-fog hover:text-li-blue lg:size-8';

/** Hover tone for a destructive row action. */
export const rowIconDangerClass = 'hover:bg-li-danger-bg hover:text-li-danger';

/** Trash icon that opens a ConfirmDialog (`trigger` prop) for a row: «Quitar Lun 07:00». */
export function rowRemoveTrigger(
  label: string,
  name: string,
): { content: React.ReactNode; className: string; ariaLabel: string; title: string } {
  return {
    content: <Icon icon={Trash2} size={20} />,
    className: cn(rowIconClass, rowIconDangerClass),
    ariaLabel: `${label} ${name}`,
    title: label,
  };
}
