/**
 * Supabase Auth errors → Spanish messages that say what to do. Never reveals whether an
 * account exists.
 */
const MESSAGES: Record<string, string> = {
  invalid_credentials: 'El correo o la contraseña no coinciden. Revísalos e intenta de nuevo.',
  user_banned: 'Tu acceso está desactivado. Pídele al administrador que lo reactive.',
  email_not_confirmed: 'Aún no confirmas tu correo. Abre el enlace de invitación que te enviamos.',
  over_request_rate_limit: 'Demasiados intentos seguidos. Espera unos minutos e intenta de nuevo.',
  over_email_send_rate_limit:
    'Ya enviamos varios correos. Espera unos minutos antes de pedir otro.',
  weak_password:
    'Esa contraseña es fácil de adivinar. Usa al menos 10 caracteres y combina letras, números y símbolos.',
  same_password: 'La nueva contraseña debe ser distinta de la anterior.',
  otp_expired: 'El enlace venció o ya se usó. Pide uno nuevo.',
  session_not_found: 'Tu sesión terminó. Vuelve a iniciar sesión.',
  session_expired: 'Tu sesión terminó. Vuelve a iniciar sesión.',
  reauthentication_needed: 'Por seguridad, vuelve a iniciar sesión antes de cambiar la contraseña.',
};

export const GENERIC_AUTH_ERROR =
  'No pudimos completar la solicitud. Intenta de nuevo en un momento.';

export function authErrorMessage(error: { code?: string | undefined } | null | undefined): string {
  return (error?.code && MESSAGES[error.code]) || GENERIC_AUTH_ERROR;
}

export const MISSING_CONFIG_MESSAGE =
  'Este sitio aún no está conectado a la base de datos. Avísale al administrador del sistema.';
