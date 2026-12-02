import type * as React from 'react';

/**
 * Shown at once while a page of the app loads (the menu stays in place), so navigation
 * always gives immediate feedback.
 */
export default function Loading(): React.JSX.Element {
  const block = 'bg-li-line/60 motion-safe:animate-pulse';
  return (
    <div role="status" aria-live="polite" className="grid gap-6">
      <span className="sr-only">Cargando…</span>
      <div aria-hidden className="grid max-w-xl gap-3">
        <div className={`h-3 w-28 ${block}`} />
        <div className={`h-9 w-72 max-w-full ${block}`} />
        <div className={`h-4 w-full ${block}`} />
      </div>
      <div aria-hidden className="border border-li-line bg-white">
        <div className="h-10 border-b border-li-line bg-li-fog lg:h-9" />
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="flex items-center gap-6 border-b border-li-line px-4 py-4 last:border-b-0 lg:px-3 lg:py-3"
          >
            <div className={`h-4 w-24 ${block}`} />
            <div className={`h-4 flex-1 ${block}`} />
            <div className={`hidden h-4 w-32 sm:block ${block}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
