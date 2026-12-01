import type * as React from 'react';
import { cn } from '@/lib/utils';

/** Logo geometry (31 × 31): an "L" (base / infrastructure) and a yellow triangle (progress). */
export function BrandSymbol({
  size = 31,
  className,
}: {
  size?: number;
  className?: string;
}): React.JSX.Element {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 31 31"
      className={cn('shrink-0', className)}
      aria-hidden
      focusable={false}
    >
      <rect x="0" y="0" width="14" height="31" fill="currentColor" />
      <rect x="0" y="21" width="27" height="10" fill="currentColor" />
      <polygon points="5,0 31,0 31,26" fill="var(--li-yellow, #ffb81c)" />
    </svg>
  );
}

/**
 * Brand mark. `tone="light"` for light surfaces (blue), `tone="dark"` for deep-blue surfaces
 * (white). `compact` shows the symbol only.
 */
export function BrandMark({
  tone = 'light',
  compact = false,
  className,
}: {
  tone?: 'light' | 'dark';
  compact?: boolean;
  className?: string;
}): React.JSX.Element {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2.5',
        tone === 'dark' ? 'text-white' : 'text-li-blue',
        className,
      )}
      role="img"
      aria-label="Logística Integral"
    >
      <BrandSymbol size={compact ? 22 : 31} />
      {!compact && (
        <span className="font-display text-[13px] leading-[1.03] tracking-[-0.03em]" aria-hidden>
          LOGÍSTICA
          <br />
          INTEGRAL
        </span>
      )}
    </span>
  );
}
