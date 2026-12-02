import Link from 'next/link';
import type * as React from 'react';
import { PendingHint } from '@/components/app-shell/pending-hint';
import { Icon } from '@/components/icon';
import type { NavGroup } from '@/lib/navigation';

/**
 * Modules grouped by area: a labelled section per group and cards joined by hairlines
 * (4 columns on desktop, 2 on tablet, 1 on phones).
 */
export function ModuleGrid({ groups }: { groups: readonly NavGroup[] }): React.JSX.Element {
  return (
    <nav aria-label="Módulos" className="grid gap-8">
      {groups.map((group) => (
        <section key={group.label} aria-labelledby={`modulos-${group.label}`}>
          <h2
            id={`modulos-${group.label}`}
            className="mb-3 font-mono text-[12px] font-semibold tracking-[0.14em] text-li-muted uppercase"
          >
            {group.label}
          </h2>
          <div className="overflow-hidden border border-li-line bg-white">
            <ul className="-mr-px -mb-px grid sm:grid-cols-2 lg:grid-cols-4">
              {group.items.map((item) => (
                <li key={item.id} className="border-r border-b border-li-line">
                  <Link
                    href={item.href}
                    className="flex h-full min-h-24 gap-4 p-5 transition-colors lg:min-h-20 lg:gap-3 lg:p-4 duration-200 hover:bg-li-fog focus-visible:bg-li-fog"
                  >
                    <span className="grid size-10 shrink-0 place-items-center bg-li-mist text-li-blue lg:size-9">
                      <Icon icon={item.icon} size={20} />
                    </span>
                    <span className="grid content-start gap-1">
                      <h3 className="text-[15px] font-bold text-li-deep">{item.label}</h3>
                      <span className="text-sm leading-snug text-li-muted">{item.description}</span>
                    </span>
                    <PendingHint />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ))}
    </nav>
  );
}
