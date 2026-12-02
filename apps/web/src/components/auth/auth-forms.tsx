'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import type * as React from 'react';
import {
  confirmEmailLink,
  requestPasswordRecovery,
  signIn,
  updatePassword,
} from '@/app/acceso/actions';
import { Alert } from '@/components/ui/alert';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { SubmitButton } from '@/components/ui/submit-button';
import { INITIAL_FORM_STATE } from '@/lib/forms';

export function SignInForm({ next }: { next?: string | undefined }): React.JSX.Element {
  const [state, action] = useActionState(signIn, INITIAL_FORM_STATE);
  return (
    <form action={action} className="grid gap-5" noValidate>
      {state.error && <Alert tone="danger" title={state.error} />}
      {next && <input type="hidden" name="siguiente" value={next} />}
      <Field label="Correo" error={state.fieldErrors?.email}>
        <Input
          name="email"
          type="email"
          autoComplete="username"
          inputMode="email"
          required
          defaultValue={state.values?.email}
        />
      </Field>
      <Field label="Contraseña" error={state.fieldErrors?.password}>
        <Input name="password" type="password" autoComplete="current-password" required />
      </Field>
      <SubmitButton pendingLabel="Entrando…" className="w-full">
        Iniciar sesión
      </SubmitButton>
      <Link
        href="/acceso/recuperar"
        className="justify-self-center text-[13px] font-bold text-li-blue underline-offset-4 hover:underline"
      >
        ¿Olvidaste tu contraseña?
      </Link>
    </form>
  );
}

export function RecoveryForm(): React.JSX.Element {
  const [state, action] = useActionState(requestPasswordRecovery, INITIAL_FORM_STATE);
  if (state.success) {
    return (
      <div className="grid gap-5">
        <Alert tone="success" title="Revisa tu correo">
          {state.success}
        </Alert>
        <BackToSignIn />
      </div>
    );
  }
  return (
    <form action={action} className="grid gap-5" noValidate>
      {state.error && <Alert tone="danger" title={state.error} />}
      <Field label="Correo" error={state.fieldErrors?.email}>
        <Input
          name="email"
          type="email"
          autoComplete="username"
          inputMode="email"
          required
          defaultValue={state.values?.email}
        />
      </Field>
      <SubmitButton pendingLabel="Enviando…" className="w-full">
        Enviar enlace
      </SubmitButton>
      <BackToSignIn />
    </form>
  );
}

export function NewPasswordForm(): React.JSX.Element {
  const [state, action] = useActionState(updatePassword, INITIAL_FORM_STATE);
  return (
    <form action={action} className="grid gap-5" noValidate>
      {state.error && <Alert tone="danger" title={state.error} />}
      <Field
        label="Nueva contraseña"
        hint="Al menos 10 caracteres. Una frase corta es fácil de recordar y difícil de adivinar."
        error={state.fieldErrors?.password}
      >
        <Input
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
        />
      </Field>
      <Field label="Repite la contraseña" error={state.fieldErrors?.confirmation}>
        <Input name="confirmation" type="password" autoComplete="new-password" required />
      </Field>
      <SubmitButton pendingLabel="Guardando…" className="w-full">
        Guardar contraseña
      </SubmitButton>
    </form>
  );
}

export function ConfirmLinkForm({
  tokenHash,
  type,
  next,
  label,
}: {
  tokenHash: string;
  type: string;
  next: string;
  label: string;
}): React.JSX.Element {
  const [state, action] = useActionState(confirmEmailLink, INITIAL_FORM_STATE);
  return (
    <form action={action} className="grid gap-5">
      {state.error && (
        <Alert tone="danger" title={state.error}>
          <Link href="/acceso/recuperar" className="font-bold underline underline-offset-4">
            Pedir un enlace nuevo
          </Link>
        </Alert>
      )}
      <input type="hidden" name="token_hash" value={tokenHash} />
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="next" value={next} />
      <SubmitButton pendingLabel="Verificando…" className="w-full">
        {label}
      </SubmitButton>
    </form>
  );
}

function BackToSignIn(): React.JSX.Element {
  return (
    <Link
      href="/acceso"
      className="justify-self-center text-[13px] font-bold text-li-blue underline-offset-4 hover:underline"
    >
      Volver a iniciar sesión
    </Link>
  );
}
