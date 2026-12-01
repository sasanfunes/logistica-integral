import type { LucideIcon } from 'lucide-react';
import type * as React from 'react';

/** Design system sizes: 16 compact UI · 20 standard · 24 emphasis. */
export type IconSize = 16 | 20 | 24;

/**
 * Outline icons with the design-system stroke (1.7 px, square caps, miter joins).
 * Never mix filled and outline icons. Decorative by default; pass `label` when the icon
 * is the only content of a control.
 */
export function Icon({
  icon: Glyph,
  size = 20,
  label,
  className,
}: {
  icon: LucideIcon;
  size?: IconSize;
  label?: string;
  className?: string;
}): React.JSX.Element {
  return (
    <Glyph
      size={size}
      strokeWidth={1.7}
      strokeLinecap="square"
      strokeLinejoin="miter"
      className={className}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
      focusable={false}
    />
  );
}
