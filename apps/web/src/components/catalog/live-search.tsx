'use client';

import { LoaderCircle, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import * as React from 'react';
import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/** Pause after the last keystroke before searching (fast enough to feel live). */
const DEBOUNCE_MS = 250;

/**
 * Search box that filters the list while typing: after a short pause it updates `?q=` in
 * place (no history entry, no scroll jump) and the server returns the matching rows.
 * Enter or the button search at once; without JavaScript it is a plain GET form.
 */
export function LiveSearch({
  basePath,
  initialQuery,
  archived,
  placeholder,
}: {
  basePath: string;
  initialQuery: string;
  archived: boolean;
  placeholder: string;
}): React.JSX.Element {
  const router = useRouter();
  const [value, setValue] = React.useState(initialQuery);
  const [pending, startTransition] = React.useTransition();
  const lastSent = React.useRef(initialQuery);

  const search = React.useCallback(
    (q: string) => {
      const term = q.trim();
      if (term === lastSent.current) return;
      lastSent.current = term;
      const params = new URLSearchParams();
      if (term) params.set('q', term);
      if (archived) params.set('archivados', '1');
      const qs = params.toString();
      startTransition(() => {
        router.replace(qs ? `${basePath}?${qs}` : basePath, { scroll: false });
      });
    },
    [archived, basePath, router],
  );

  React.useEffect(() => {
    const timer = window.setTimeout(() => search(value), DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [value, search]);

  return (
    <form
      role="search"
      action={basePath}
      className="flex min-w-0 flex-1 gap-2 sm:max-w-md"
      onSubmit={(e) => {
        e.preventDefault();
        search(value);
      }}
    >
      {archived && <input type="hidden" name="archivados" value="1" />}
      <label htmlFor="buscar" className="sr-only">
        Buscar
      </label>
      <Input
        id="buscar"
        name="q"
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        className="min-w-0"
      />
      <Button type="submit" variant="secondary" size="icon" aria-label="Buscar" aria-busy={pending}>
        <Icon
          icon={pending ? LoaderCircle : Search}
          size={20}
          className={pending ? 'motion-safe:animate-spin' : undefined}
        />
      </Button>
    </form>
  );
}
