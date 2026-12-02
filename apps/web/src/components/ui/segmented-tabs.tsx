import Link from 'next/link';
import type * as React from 'react';
import { cn } from '@/lib/utils';

export interface SegmentedTab {
  label: string;
  href: string;
  active?: boolean;
}

/** Page-level views as a segmented control; the active one uses the action color. */
export function SegmentedTabs({
  tabs,
  label,
  className,
}: {
  tabs: readonly SegmentedTab[];
  label: string;
  className?: string;
}): React.JSX.Element {
  return (
    <nav
      aria-label={label}
      className={cn('inline-flex gap-1 border border-li-line bg-li-fog p-1', className)}
    >
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.active ? 'page' : undefined}
          className={cn(
            'inline-flex min-h-10 items-center rounded-[2px] px-4 lg:min-h-9 text-[13px] font-bold transition-colors duration-200',
            tab.active ? 'bg-li-yellow text-li-deep' : 'text-li-blue hover:bg-white',
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
