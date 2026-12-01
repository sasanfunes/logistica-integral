import Link from 'next/link';
import type * as React from 'react';
import { Button } from '@/components/ui/button';

export default function NotFound(): React.JSX.Element {
  return (
    <main className="mx-auto flex max-w-xl flex-col items-start gap-4 px-4 py-16">
      <h1 className="text-2xl font-bold">Página no encontrada</h1>
      <p className="text-muted-foreground">La dirección que buscó no existe o fue movida.</p>
      <Button asChild>
        <Link href="/">Volver al inicio</Link>
      </Button>
    </main>
  );
}
