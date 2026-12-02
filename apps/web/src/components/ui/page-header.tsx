import type * as React from 'react';
import { cn } from '@/lib/utils';

/** Top of every app page: section label, title (h1), short description and actions. */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}): React.JSX.Element {
  return (
    <div className={cn('mb-6 flex flex-wrap items-end justify-between gap-4', className)}>
      <div className="max-w-3xl">
        {eyebrow && <span className="li-eyebrow text-li-blue">{eyebrow}</span>}
        <h1 className="mt-3 font-display text-[clamp(26px,3.4vw,36px)] lg:mt-2 lg:text-[28px] leading-[1.05] tracking-[-0.03em] text-li-deep">
          {title}
        </h1>
        {description && <p className="mt-2 text-sm leading-relaxed text-li-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
