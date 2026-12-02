import type { Metadata } from 'next';
import Link from 'next/link';
import type * as React from 'react';
import { AuthFrame, AuthHeading } from '@/components/auth/auth-frame';
import { ConfirmLinkForm } from '@/components/auth/auth-forms';
import { Alert } from '@/components/ui/alert';
import { NEW_PASSWORD_PATH, safeNextPath } from '@/lib/auth/paths';

export const metadata: Metadata = { title: 'Confirmar enlace' };

const COPY = {
  invite: {
    title: 'Activa tu cuenta',
    description: 'Te invitaron al sistema de fletes. Continúa para crear tu contraseña.',
    button: 'Continuar y crear contraseña',
  },
  recovery: {
    title: 'Restablece tu contraseña',
    description: 'Continúa para crear una contraseña nueva.',
    button: 'Continuar',
  },
} as const;

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<React.JSX.Element> {
  const params = await searchParams;
  const tokenHash = firstParam(params.token_hash);
  const type = firstParam(params.type);
  const next = safeNextPath(firstParam(params.next), NEW_PASSWORD_PATH);
  const copy = type === 'invite' || type === 'recovery' ? COPY[type] : undefined;

  return (
    <AuthFrame>
      {copy && tokenHash ? (
        <>
          <AuthHeading eyebrow="Acceso" title={copy.title} description={copy.description} />
          <ConfirmLinkForm
            tokenHash={tokenHash}
            type={type ?? ''}
            next={next}
            label={copy.button}
          />
        </>
      ) : (
        <>
          <AuthHeading eyebrow="Acceso" title="Enlace no válido" />
          <Alert tone="danger" title="El enlace está incompleto o venció.">
            <Link href="/acceso/recuperar" className="font-bold underline underline-offset-4">
              Pedir un enlace nuevo
            </Link>
          </Alert>
        </>
      )}
    </AuthFrame>
  );
}
