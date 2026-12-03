'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type * as React from 'react';
import { TR } from '@/components/ui/table';

/** Controls inside a row that keep their own click (icons, dialogs, form fields). */
const INTERACTIVE = 'a, button, input, select, textarea, label, summary, dialog';

/**
 * Table row that opens `href` when clicked anywhere. The first cell should also hold a real
 * link to `href`, so keyboards, screen readers and «open in new tab» work as usual; this only
 * widens the target for the mouse. Selecting text in the row does not navigate.
 */
export function ClickableRow({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}): React.JSX.Element {
  const router = useRouter();
  return (
    <TR
      data-href={href}
      className={className}
      onClick={(event) => {
        if (event.defaultPrevented || event.button !== 0) return;
        if ((event.target as Element).closest(INTERACTIVE)) return;
        if (window.getSelection()?.toString()) return;
        if (event.metaKey || event.ctrlKey) window.open(href, '_blank', 'noopener');
        else router.push(href);
      }}
    >
      {children}
    </TR>
  );
}

/**
 * Link around the content of a row's first cell: the keyboard and screen-reader way into the
 * row (the row's own click is only a wider mouse target).
 */
export function RowLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <Link href={href} className="block rounded-[2px] text-inherit no-underline">
      {children}
    </Link>
  );
}
