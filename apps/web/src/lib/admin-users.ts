import { apiErrorSchema, z } from '@li/shared';
import { supabaseConfig } from '@/lib/env';
import type { AppSupabaseClient } from '@/lib/supabase/server';

export type AdminUsersRequest =
  | {
      action: 'invite';
      email: string;
      fullName: string;
      organizationId: string | null;
      roles: { role: string; organizationId: string | null }[];
    }
  | { action: 'set_active'; userId: string; active: boolean };

const successSchema = z.object({ userId: z.uuid().optional() }).passthrough();

/**
 * Calls the admin-users Edge Function with the signed-in admin's own access token. The
 * function holds the privileged key; the web never does (SPEC §11.2). The token is only
 * forwarded here: the function verifies it.
 */
export async function callAdminUsers(
  supabase: AppSupabaseClient,
  body: AdminUsersRequest,
): Promise<{ ok: true; userId?: string } | { ok: false; message: string }> {
  const config = supabaseConfig();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!config || !token)
    return { ok: false, message: 'Tu sesión terminó. Vuelve a iniciar sesión.' };

  let response: Response;
  try {
    response = await fetch(`${config.url}/functions/v1/admin-users`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        apikey: config.publishableKey,
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
  } catch {
    return {
      ok: false,
      message: 'No pudimos conectar con el servicio de usuarios. Intenta de nuevo.',
    };
  }
  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = apiErrorSchema.safeParse(json);
    return {
      ok: false,
      message: parsed.success
        ? parsed.data.error.message
        : 'El servicio de usuarios no respondió bien. Intenta de nuevo.',
    };
  }
  const parsed = successSchema.safeParse(json);
  return parsed.success ? { ok: true, userId: parsed.data.userId } : { ok: true };
}
