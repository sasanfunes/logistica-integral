import Link from 'next/link';
import type * as React from 'react';
import { BrandMark } from '@/components/brand/brand-mark';
import { Button } from '@/components/ui/button';

export default function NotFound(): React.JSX.Element {
  return (
    <main className="mx-auto flex max-w-xl flex-col items-start gap-5 px-5 py-16">
      <BrandMark />
      <span className="li-eyebrow text-li-blue">Error 404</span>
      <h1 className="font-display text-4xl leading-none text-li-deep">Página no encontrada</h1>
      <p className="text-muted-foreground">
        La dirección que buscaste no existe o cambió. Vuelve al inicio para continuar.
      </p>
      <Button asChild variant="secondary">
        <Link href="/">Volver al inicio</Link>
      </Button>
    </main>
  );
}
