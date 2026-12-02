import type { Metadata } from 'next';
import type * as React from 'react';
import { AuthHeading } from '@/components/auth/auth-frame';
import { NewPasswordForm } from '@/components/auth/auth-forms';
import { requireUser } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Nueva contraseña' };

export default async function NewPasswordPage(): Promise<React.JSX.Element> {
  const user = await requireUser();
  return (
    <>
      <AuthHeading
        eyebrow={user.email}
        title="Crea tu contraseña"
        description="La usarás para entrar al sistema desde la web."
      />
      <NewPasswordForm />
    </>
  );
}
