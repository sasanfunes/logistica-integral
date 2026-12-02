// admin-users — privileged user administration (SPEC §11.2: the secret key lives only in
// Edge Functions and servers). The caller must be a signed-in, active admin.
//
// POST { action: "invite", email, fullName, organizationId, roles: [{ role, organizationId }], redirectTo? }
//   Creates the Auth user and sends the invitation email (admin API), then sets the profile
//   company and roles AS THE CALLING ADMIN so the audit log records who did it.
// POST { action: "set_active", userId, active }
//   Blocks or restores sign-in in Auth (admin API) and updates the profile as the admin.
//
// Errors use the uniform envelope { error: { code, message, details } } in Spanish.
import '@supabase/functions-js/edge-runtime.d.ts';
import { withSupabase } from '@supabase/server';
import { z } from 'zod';

z.config(z.locales.es());

const ROLES = [
  'admin',
  'logistics_manager',
  'planner',
  'driver',
  'helper',
  'company_viewer',
  'api_client',
] as const;
const ORG_SCOPED = new Set(['company_viewer', 'api_client']);

const roleAssignment = z
  .object({ role: z.enum(ROLES), organizationId: z.uuid().nullable() })
  .refine((r) => ORG_SCOPED.has(r.role) === (r.organizationId !== null), {
    message:
      'Los roles de empresa y de máquina requieren una empresa; los demás no llevan empresa.',
  });

const bodySchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('invite'),
    email: z.email({ message: 'Ingresa un correo válido.' }).transform((e) => e.toLowerCase()),
    fullName: z.string().trim().min(2, { message: 'Ingresa el nombre completo.' }).max(120),
    organizationId: z.uuid().nullable(),
    roles: z.array(roleAssignment).min(1, { message: 'Asigna al menos un rol.' }),
    redirectTo: z.url().optional(),
  }),
  z.object({
    action: z.literal('set_active'),
    userId: z.uuid(),
    active: z.boolean(),
  }),
]);

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const fail = (status: number, code: string, message: string, details?: unknown) =>
  json(status, { error: details === undefined ? { code, message } : { code, message, details } });

// Ten years: effectively "until an admin restores it".
const BLOCKED = '87600h';

export default {
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return fail(405, 'method_not_allowed', 'Método no permitido.');

    // Caller must be an active admin (checked with the caller's own RLS-scoped client).
    const callerId = ctx.userClaims?.id;
    const { data: adminRole } = await ctx.supabase
      .from('user_roles')
      .select('id, profiles!inner(is_active)')
      .eq('user_id', callerId)
      .eq('role', 'admin')
      .eq('profiles.is_active', true)
      .maybeSingle();
    if (!adminRole)
      return fail(403, 'forbidden', 'Solo un administrador puede administrar usuarios.');

    let raw: unknown;
    try {
      raw = await req.json();
    } catch {
      return fail(400, 'invalid_json', 'El cuerpo de la solicitud no es JSON válido.');
    }
    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) {
      return fail(
        422,
        'validation_failed',
        'Revisa los datos del usuario.',
        z.flattenError(parsed.error),
      );
    }
    const body = parsed.data;

    if (body.action === 'invite') {
      // Auth re-sends the invitation to an existing unconfirmed user without error, so check
      // first and never touch an existing account from here.
      const { data: existing } = await ctx.supabase
        .from('profiles')
        .select('id')
        .eq('email', body.email)
        .maybeSingle();
      if (existing) return fail(409, 'email_exists', 'Ya existe un usuario con ese correo.');

      const { data, error } = await ctx.supabaseAdmin.auth.admin.inviteUserByEmail(body.email, {
        data: { full_name: body.fullName },
        redirectTo: body.redirectTo,
      });
      if (error || !data.user) {
        const exists = error?.code === 'email_exists' || /already/i.test(error?.message ?? '');
        return exists
          ? fail(409, 'email_exists', 'Ya existe un usuario con ese correo.')
          : fail(502, 'invite_failed', 'No se pudo enviar la invitación. Intenta de nuevo.');
      }
      const userId = data.user.id;

      const { error: profileError } = await ctx.supabase
        .from('profiles')
        .update({ full_name: body.fullName, organization_id: body.organizationId })
        .eq('id', userId);
      const { error: rolesError } = await ctx.supabase.from('user_roles').insert(
        body.roles.map((r) => ({
          user_id: userId,
          role: r.role,
          organization_id: r.organizationId,
        })),
      );
      if (profileError || rolesError) {
        return fail(
          500,
          'setup_incomplete',
          'Se envió la invitación, pero falta completar la empresa o los roles. Revísalos en la lista de usuarios.',
          {
            userId,
          },
        );
      }
      return json(201, { userId });
    }

    // set_active
    if (body.userId === callerId && !body.active) {
      return fail(422, 'cannot_block_self', 'No puedes desactivar tu propia cuenta.');
    }
    const { error: profileError } = await ctx.supabase
      .from('profiles')
      .update({ is_active: body.active })
      .eq('id', body.userId);
    if (profileError) {
      return fail(422, 'update_failed', 'No se pudo actualizar el usuario. Intenta de nuevo.');
    }
    const { error: banError } = await ctx.supabaseAdmin.auth.admin.updateUserById(body.userId, {
      ban_duration: body.active ? 'none' : BLOCKED,
    });
    if (banError)
      return fail(
        502,
        'auth_update_failed',
        'No se pudo actualizar el acceso en Auth. Intenta de nuevo.',
      );
    return json(200, { userId: body.userId, active: body.active });
  }),
};
