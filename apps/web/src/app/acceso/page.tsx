import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import type * as React from 'react';
import { AuthHeading } from '@/components/auth/auth-frame';
import { SignInForm } from '@/components/auth/auth-forms';
import { Alert, type AlertTone } from '@/components/ui/alert';
import { MISSING_CONFIG_MESSAGE } from '@/lib/auth/errors';
import { safeNextPath } from '@/lib/auth/paths';
import { getCurrentUser } from '@/lib/auth/session';
import { supabaseConfig } from '@/lib/env';

export const metadata: Metadata = { title: 'Iniciar sesión' };

const NOTICES: Record<string, { tone: AlertTone; title: string; body?: string }> = {
  inactivo: {
    tone: 'warning',
    title: 'Tu acceso está desactivado',
    body: 'Pídele al administrador del sistema que lo reactive.',
  },
  'sesion-cerrada': { tone: 'info', title: 'Cerraste sesión.' },
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<React.JSX.Element> {
  const params = await searchParams;
  const next = firstParam(params.siguiente);
  const reason = firstParam(params.motivo);

  const user = await getCurrentUser();
  if (user?.isActive) redirect(safeNextPath(next));

  const notice = reason ? NOTICES[reason] : undefined;
  const configured = supabaseConfig() !== null;

  return (
    <>
      <AuthHeading
        eyebrow="Acceso"
        title="Inicia sesión"
        description="Usa el correo con el que te invitaron al sistema."
      />
      <div className="grid gap-5">
        {!configured && <Alert tone="warning" title={MISSING_CONFIG_MESSAGE} />}
        {notice && (
          <Alert tone={notice.tone} title={notice.title}>
            {notice.body}
          </Alert>
        )}
        <SignInForm next={next ? safeNextPath(next) : undefined} />
      </div>
    </>
  );
}
