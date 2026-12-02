import type { Metadata } from 'next';
import type * as React from 'react';
import { AuthHeading } from '@/components/auth/auth-frame';
import { RecoveryForm } from '@/components/auth/auth-forms';

export const metadata: Metadata = { title: 'Recuperar contraseña' };

export default function RecoveryPage(): React.JSX.Element {
  return (
    <>
      <AuthHeading
        eyebrow="Acceso"
        title="Recupera tu contraseña"
        description="Escribe tu correo y te enviaremos un enlace para crear una nueva. El enlace vence en 1 hora."
      />
      <RecoveryForm />
    </>
  );
}
