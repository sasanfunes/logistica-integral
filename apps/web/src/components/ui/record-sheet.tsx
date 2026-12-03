import type * as React from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/** One line of a record sheet: mono label above, value below. */
export interface SheetLine {
  label: string;
  value: React.ReactNode;
  /** Spans the whole width (addresses, notes). */
  wide?: boolean;
}

/** Read-only record («ficha»): sections stacked in one card, separated by hairlines. */
export function RecordSheet({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <Card accent className="gap-0 divide-y divide-li-line p-0 lg:gap-0 lg:p-0">
      {children}
    </Card>
  );
}

/** A titled group of label/value lines: one column on phones, two on tablets, three on desktop. */
export function SheetSection({
  title,
  lines,
}: {
  title: string;
  lines: readonly SheetLine[];
}): React.JSX.Element {
  return (
    <section className="px-5 py-5 sm:px-6 lg:px-5 lg:py-4">
      <h2 className="mb-3 text-[15px] font-bold text-li-deep">{title}</h2>
      <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
        {lines.map((line) => (
          <div key={line.label} className={cn('min-w-0', line.wide && 'sm:col-span-full')}>
            <dt className="li-label">{line.label}</dt>
            <dd className="mt-1 text-sm break-words whitespace-pre-line text-li-deep">
              {line.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
