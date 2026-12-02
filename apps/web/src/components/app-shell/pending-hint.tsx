'use client';

import { LoaderCircle } from 'lucide-react';
import { useLinkStatus } from 'next/link';
import type * as React from 'react';
import { Icon } from '@/components/icon';

/**
 * Shown inside a link while its page is on the way (immediate feedback on slow loads).
 * Must be rendered inside a next/link <Link>.
 */
export function PendingHint(): React.JSX.Element | null {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <span
      role="status"
      className="ml-auto inline-flex items-center gap-1.5 self-start text-[12px] font-semibold text-li-blue"
    >
      <Icon icon={LoaderCircle} size={16} className="motion-safe:animate-spin" />
      Abriendo…
    </span>
  );
}
