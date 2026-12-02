'use client';

import { useEffect } from 'react';
import type * as React from 'react';

// Rendered outside the root layout: inline styles only, design-system colors.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}): React.JSX.Element {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
      void import('@sentry/nextjs').then((Sentry) => Sentry.captureException(error));
    }
  }, [error]);

  return (
    <html lang="es-HN">
      <body
        style={{
          fontFamily: 'Archivo, Arial, sans-serif',
          margin: 0,
          padding: '48px 20px',
          color: '#111827',
        }}
      >
        <div
          style={{
            maxWidth: 560,
            borderLeft: '4px solid #c63c3c',
            background: '#fde8e8',
            padding: 16,
          }}
        >
          <h1 style={{ fontSize: 18, margin: 0, color: '#8c2222' }}>
            No pudimos cargar esta página
          </h1>
          <p style={{ margin: '8px 0 16px', color: '#8c2222' }}>
            Verifica tu conexión e intenta de nuevo. Si el problema continúa, avisa al administrador
            del sistema.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              minHeight: 44,
              padding: '0 18px',
              border: 0,
              borderRadius: 2,
              background: '#ffb81c',
              color: '#0a1c42',
              fontWeight: 700,
            }}
          >
            Reintentar
          </button>
        </div>
      </body>
    </html>
  );
}
