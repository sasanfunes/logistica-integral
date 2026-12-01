import type * as React from 'react';
import { cn } from '@/lib/utils';

export function SectionTitle({
  eyebrow,
  title,
  description,
  className,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  className?: string;
}): React.JSX.Element {
  return (
    <div className={cn('max-w-3xl', className)}>
      <span className="li-eyebrow text-li-blue">{eyebrow}</span>
      <h2 className="mt-4 font-display text-[clamp(28px,4vw,44px)] leading-none tracking-[-0.03em] text-li-deep">
        {title}
      </h2>
      {description && (
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">{description}</p>
      )}
    </div>
  );
}
