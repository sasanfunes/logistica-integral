'use server';

import { z } from '@li/shared';
import { redirect } from 'next/navigation';
import { callAdminUsers } from '@/lib/admin-users';
import { hasAnyRole, type AppRole } from '@/lib/auth/roles';
import { getCurrentUser } from '@/lib/auth/session';
import { dbErrorMessage } from '@/lib/catalog/db-errors';
import { fieldErrorsFrom, formValues, type FormState } from '@/lib/forms';
import { createClient, type AppSupabaseClient } from '@/lib/supabase/server';

/** Roles an administrator assigns from the web (api_client is for machines, H3). */
const ASSIGNABLE = [
  'admin',
  'logistics_manager',
  'planner',
  'driver',
  'helper',
  'company_viewer',
] as const;
const VIEWER_NEEDS_COMPANY = 'Elige la empresa del usuario para el rol «Consulta de empresa».';

async function adminContext(): Promise<
  { supabase: AppSupabaseClient; userId: string } | { error: string }
> {
  const user = await getCurrentUser();
  if (!user?.isActive) return { error: 'Tu sesión terminó. Vuelve a iniciar sesión.' };
  if (!hasAnyRole(user.roles, ['admin']))
    return { error: 'Solo un administrador puede administrar usuarios.' };
  const supabase = await createClient();
  if (!supabase) return { error: 'Tu sesión terminó. Vuelve a iniciar sesión.' };
  return { supabase, userId: user.id };
}

const optionalUuid = z.union([
  z.literal('').transform(() => null),
  z.uuid('Elige una opción de la lista.'),
]);
const phone = z
  .string()
  .trim()
  .refine(
    (v) => v === '' || /^\+?[0-9 ()-]{7,20}$/.test(v),
    'Escribe un teléfono válido, por ejemplo +504 9999-0000.',
  )
  .transform((v) => v || null);

const inviteSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email('Escribe un correo válido, por ejemplo nombre@empresa.hn.')),
  full_name: z
    .string()
    .trim()
    .min(2, 'Escribe el nombre completo.')
    .max(120, 'Usa como máximo 120 caracteres.'),
  organization_id: optionalUuid,
  roles: z.array(z.enum(ASSIGNABLE)).min(1, 'Marca al menos un rol.'),
});

export async function inviteUser(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { ...formValues(formData), roles: formData.getAll('roles').map(String) };
  const parsed = inviteSchema.safeParse(values);
  if (!parsed.success)
    return {
      fieldErrors: fieldErrorsFrom(parsed.error),
      values,
      error: 'Revisa los datos marcados.',
    };
  const { email, full_name, organization_id, roles } = parsed.data;
  if (roles.includes('company_viewer') && !organization_id) {
    return {
      fieldErrors: { organization_id: VIEWER_NEEDS_COMPANY },
      values,
      error: VIEWER_NEEDS_COMPANY,
    };
  }
  const ctx = await adminContext();
  if ('error' in ctx) return { error: ctx.error, values };

  const result = await callAdminUsers(ctx.supabase, {
    action: 'invite',
    email,
    fullName: full_name,
    organizationId: organization_id,
    roles: roles.map((role) => ({
      role,
      organizationId: role === 'company_viewer' ? organization_id : null,
    })),
  });
  if (!result.ok) return { error: result.message, values };
  redirect(
    result.userId
      ? `/administracion/usuarios/${result.userId}?aviso=invitado`
      : '/administracion/usuarios?aviso=invitado',
  );
}

const profileSchema = z.object({
  id: z.uuid(),
  full_name: z
    .string()
    .trim()
    .min(2, 'Escribe el nombre completo.')
    .max(120, 'Usa como máximo 120 caracteres.'),
  phone,
  organization_id: optionalUuid,
});

export async function updateUserProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData);
  const parsed = profileSchema.safeParse(values);
  if (!parsed.success)
    return {
      fieldErrors: fieldErrorsFrom(parsed.error),
      values,
      error: 'Revisa los datos marcados.',
    };
  const ctx = await adminContext();
  if ('error' in ctx) return { error: ctx.error, values };
  const { id, ...profile } = parsed.data;

  const { data: viewerRole } = await ctx.supabase
    .from('user_roles')
    .select('id, organization_id')
    .eq('user_id', id)
    .eq('role', 'company_viewer')
    .maybeSingle();
  if (viewerRole && !profile.organization_id) {
    return {
      fieldErrors: { organization_id: VIEWER_NEEDS_COMPANY },
      values,
      error: VIEWER_NEEDS_COMPANY,
    };
  }

  const { error } = await ctx.supabase
    .from('profiles')
    .update(profile)
    .eq('id', id)
    .select('id')
    .single();
  if (error) return { error: dbErrorMessage(error).message, values };

  // A company viewer sees the data of the company in their profile.
  if (viewerRole && viewerRole.organization_id !== profile.organization_id) {
    const del = await ctx.supabase.from('user_roles').delete().eq('id', viewerRole.id);
    const ins = del.error
      ? del
      : await ctx.supabase.from('user_roles').insert({
          user_id: id,
          role: 'company_viewer',
          organization_id: profile.organization_id,
        });
    if (ins.error) return { error: dbErrorMessage(ins.error).message, values };
  }
  redirect(`/administracion/usuarios/${id}?aviso=guardado`);
}

const rolesSchema = z.object({ id: z.uuid(), roles: z.array(z.enum(ASSIGNABLE)) });

export async function updateUserRoles(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = rolesSchema.safeParse({ id: formData.get('id'), roles: formData.getAll('roles') });
  if (!parsed.success) return { error: 'Revisa los roles marcados.' };
  const ctx = await adminContext();
  if ('error' in ctx) return { error: ctx.error };
  const { id, roles } = parsed.data;

  const [{ data: current }, { data: profile }] = await Promise.all([
    ctx.supabase.from('user_roles').select('id, role').eq('user_id', id),
    ctx.supabase.from('profiles').select('organization_id').eq('id', id).maybeSingle(),
  ]);
  if (!current || !profile) return { error: 'No encontramos al usuario.' };
  if (roles.includes('company_viewer') && !profile.organization_id)
    return { error: VIEWER_NEEDS_COMPANY };

  const wanted = new Set<AppRole>(roles);
  const toDelete = current.filter((r) => !wanted.has(r.role) && r.role !== 'api_client');
  const toAdd = roles.filter((r) => !current.some((c) => c.role === r));

  if (toAdd.length > 0) {
    const { error } = await ctx.supabase.from('user_roles').insert(
      toAdd.map((role) => ({
        user_id: id,
        role,
        organization_id: role === 'company_viewer' ? profile.organization_id : null,
      })),
    );
    if (error) return { error: dbErrorMessage(error).message };
  }
  for (const r of toDelete) {
    const { error } = await ctx.supabase
      .from('user_roles')
      .delete()
      .eq('id', r.id)
      .select('id')
      .single();
    if (error) return { error: dbErrorMessage(error).message };
  }
  redirect(`/administracion/usuarios/${id}?aviso=guardado`);
}

/** Blocks or restores sign-in (Auth ban + profile flag) through the admin-users function. */
export async function setUserActive(formData: FormData): Promise<void> {
  const id = z.uuid().safeParse(formData.get('id'));
  const active = formData.get('active') === 'true';
  if (!id.success) redirect('/administracion/usuarios');
  const ctx = await adminContext();
  if ('error' in ctx) redirect(`/administracion/usuarios/${id.data}?aviso=sin-permiso`);
  if (!active && id.data === ctx.userId)
    redirect(`/administracion/usuarios/${id.data}?aviso=no-a-ti-mismo`);
  const result = await callAdminUsers(ctx.supabase, {
    action: 'set_active',
    userId: id.data,
    active,
  });
  redirect(
    `/administracion/usuarios/${id.data}?aviso=${result.ok ? (active ? 'reactivado' : 'desactivado') : 'no-se-pudo'}`,
  );
}
