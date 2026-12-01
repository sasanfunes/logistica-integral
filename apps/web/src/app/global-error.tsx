'use client';

import * as Sentry from '@sentry/nextjs';
import { useEffect } from 'react';
import type * as React from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): React.JSX.Element {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="es-HN">
      <body style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem' }}>
        <h1>Ocurrió un error inesperado</h1>
        <p>Intente de nuevo. Si el problema continúa, avise al administrador del sistema.</p>
        <button type="button" onClick={reset}>
          Reintentar
        </button>
      </body>
    </html>
  );
}
