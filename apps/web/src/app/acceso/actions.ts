'use server';

import { z } from '@li/shared';
import type { EmailOtpType } from '@supabase/supabase-js';
import { redirect } from 'next/navigation';
import { authErrorMessage, MISSING_CONFIG_MESSAGE } from '@/lib/auth/errors';
import { HOME_PATH, NEW_PASSWORD_PATH, safeNextPath, SIGN_IN_PATH } from '@/lib/auth/paths';
import { fieldErrorsFrom, formValues, type FormState } from '@/lib/forms';
import { createClient } from '@/lib/supabase/server';

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Escribe un correo válido, por ejemplo nombre@empresa.hn.'));

const signInSchema = z.object({
  email,
  password: z.string().min(1, 'Escribe tu contraseña.'),
  siguiente: z.string().optional(),
});

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formValues(formData);
  const parsed = signInSchema.safeParse(raw);
  const values = { email: raw.email ?? '' };
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error), values };

  const supabase = await createClient();
  if (!supabase) return { error: MISSING_CONFIG_MESSAGE, values };

  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) return { error: authErrorMessage(error), values };
  redirect(safeNextPath(parsed.data.siguiente));
}

const recoverySchema = z.object({ email });

export async function requestPasswordRecovery(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const raw = formValues(formData);
  const parsed = recoverySchema.safeParse(raw);
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error), values: { email: raw.email ?? '' } };
  }
  const supabase = await createClient();
  if (!supabase) return { error: MISSING_CONFIG_MESSAGE };

  // The e-mail template builds the link from the site URL (token_hash → /auth/confirm).
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email);
  // Same answer whether or not the account exists; only rate limits are reported.
  if (error?.code === 'over_email_send_rate_limit' || error?.code === 'over_request_rate_limit') {
    return { error: authErrorMessage(error) };
  }
  return {
    success:
      'Si el correo está registrado, te enviamos un enlace para crear una nueva contraseña. Revisa también la carpeta de correo no deseado.',
  };
}

const newPasswordSchema = z
  .object({
    password: z
      .string()
      .min(10, 'Usa al menos 10 caracteres.')
      .max(72, 'Usa como máximo 72 caracteres.'),
    confirmation: z.string(),
  })
  .refine((v) => v.password === v.confirmation, {
    path: ['confirmation'],
    message: 'Las contraseñas no coinciden. Escríbela igual en los dos campos.',
  });

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = newPasswordSchema.safeParse(formValues(formData));
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };

  const supabase = await createClient();
  if (!supabase) return { error: MISSING_CONFIG_MESSAGE };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: authErrorMessage(error) };
  redirect(`${HOME_PATH}?aviso=contrasena-actualizada`);
}

/** Link types our e-mails send (invite and password recovery). */
const OTP_TYPES = ['invite', 'recovery'] as const satisfies readonly EmailOtpType[];

const confirmSchema = z.object({
  token_hash: z.string().regex(/^[A-Za-z0-9_-]{16,128}$/),
  type: z.enum(OTP_TYPES),
  next: z.string().optional(),
});

/**
 * Exchanges the e-mail token for a session. Runs on a button press (POST), not on the
 * GET of the link, so mail scanners that open links cannot burn the token.
 */
export async function confirmEmailLink(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = confirmSchema.safeParse(formValues(formData));
  if (!parsed.success)
    return { error: 'El enlace está incompleto. Ábrelo de nuevo desde el correo.' };
  const supabase = await createClient();
  if (!supabase) return { error: MISSING_CONFIG_MESSAGE };

  const { error } = await supabase.auth.verifyOtp({
    type: parsed.data.type,
    token_hash: parsed.data.token_hash,
  });
  if (error) return { error: authErrorMessage({ code: 'otp_expired' }) };
  redirect(safeNextPath(parsed.data.next, NEW_PASSWORD_PATH));
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase?.auth.signOut({ scope: 'local' });
  redirect(`${SIGN_IN_PATH}?motivo=sesion-cerrada`);
}
