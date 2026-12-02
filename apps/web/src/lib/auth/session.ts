import { redirect } from 'next/navigation';
import { cache } from 'react';
import { HOME_PATH, SIGN_IN_PATH } from '@/lib/auth/paths';
import { hasAnyRole, type AppRole } from '@/lib/auth/roles';
import { createClient } from '@/lib/supabase/server';

export interface CurrentUser {
  id: string;
  email: string;
  fullName: string;
  organizationId: string | null;
  isActive: boolean;
  roles: AppRole[];
}

/**
 * The signed-in user, read through RLS (own profile and roles). Verified with getClaims
 * (JWT signature), never with getSession. Cached per request.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (typeof userId !== 'string') return null;

  const [profile, roles] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, email, organization_id, is_active')
      .eq('id', userId)
      .maybeSingle(),
    supabase.from('user_roles').select('role').eq('user_id', userId),
  ]);
  if (profile.error || !profile.data || roles.error) return null;

  return {
    id: profile.data.id,
    email: profile.data.email ?? '',
    fullName: profile.data.full_name,
    organizationId: profile.data.organization_id,
    isActive: profile.data.is_active,
    roles: [...new Set(roles.data.map((r) => r.role))],
  };
});

/** For protected pages: a signed-in, active user or a redirect to the sign-in page. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(SIGN_IN_PATH);
  if (!user.isActive) redirect(`${SIGN_IN_PATH}?motivo=inactivo`);
  return user;
}

/**
 * For pages limited to some roles. This is a courtesy check (clear message instead of an
 * empty page): the database enforces the same rules with RLS.
 */
export async function requireRoles(roles: readonly AppRole[]): Promise<CurrentUser> {
  const user = await requireUser();
  if (!hasAnyRole(user.roles, roles)) redirect(`${HOME_PATH}?aviso=sin-permiso`);
  return user;
}
