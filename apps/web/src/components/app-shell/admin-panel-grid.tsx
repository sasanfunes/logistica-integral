import Link from 'next/link';
import type * as React from 'react';
import { PendingHint } from '@/components/app-shell/pending-hint';
import { Icon } from '@/components/icon';
import type { NavItem } from '@/lib/navigation';

/** Administration screens as separate cards (4 columns on desktop, 2 on tablet, 1 on phones). */
export function AdminPanelGrid({ items }: { items: readonly NavItem[] }): React.JSX.Element {
  return (
    <nav aria-label="Administración">
      <ul className="grid gap-4 sm:grid-cols-2 lg:gap-3 xl:grid-cols-4">
        {items.map((item) => (
          <li key={item.id}>
            <Link
              href={item.href}
              className="flex h-full min-h-28 gap-4 border border-li-line bg-white p-5 lg:min-h-22 lg:gap-3 lg:p-4 transition-colors duration-200 hover:border-li-blue hover:bg-li-fog focus-visible:border-li-blue"
            >
              <span className="grid size-11 shrink-0 place-items-center bg-li-mist text-li-blue lg:size-9">
                <Icon icon={item.icon} size={20} />
              </span>
              <span className="grid content-start gap-1">
                <h2 className="text-[15px] font-bold text-li-deep">{item.label}</h2>
                <span className="text-sm leading-snug text-li-muted">{item.description}</span>
              </span>
              <PendingHint />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
