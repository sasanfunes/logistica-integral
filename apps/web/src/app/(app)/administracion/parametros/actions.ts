'use server';

import { z } from '@li/shared';
import { redirect } from 'next/navigation';
import { hasAnyRole } from '@/lib/auth/roles';
import { getCurrentUser } from '@/lib/auth/session';
import { dbErrorMessage } from '@/lib/catalog/db-errors';
import type { FormState } from '@/lib/forms';
import { parseConstraints, parseSettingInput, type SettingScope } from '@/lib/settings';
import { createClient } from '@/lib/supabase/server';

const SCOPE_COLUMN: Record<
  Exclude<SettingScope, 'global'>,
  'country_id' | 'region_id' | 'organization_id'
> = {
  country: 'country_id',
  region: 'region_id',
  organization: 'organization_id',
};

const KEY = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;

function text(formData: FormData, name: string): string {
  const v = formData.get(name);
  return typeof v === 'string' ? v.trim() : '';
}

const targetSchema = z.union([
  z.literal('global'),
  z.string().regex(/^(country|region|organization):[0-9a-f-]{36}$/),
]);

/** Saves the global value or an override for one target (country, region or company). */
export async function saveSetting(_prev: FormState, formData: FormData): Promise<FormState> {
  const key = text(formData, 'key');
  const target = targetSchema.safeParse(text(formData, 'target'));
  if (!KEY.test(key) || !target.success)
    return {
      error: 'Elige a qué aplica el valor.',
      fieldErrors: { target: 'Elige una opción de la lista.' },
    };

  const user = await getCurrentUser();
  if (!user?.isActive) return { error: 'Tu sesión terminó. Vuelve a iniciar sesión para guardar.' };
  if (!hasAnyRole(user.roles, ['admin']))
    return { error: 'Solo un administrador puede cambiar parámetros.' };
  const supabase = await createClient();
  if (!supabase) return { error: 'Tu sesión terminó. Vuelve a iniciar sesión para guardar.' };

  const { data: def } = await supabase
    .from('setting_definitions')
    .select('value_type, constraints, allowed_scopes')
    .eq('key', key)
    .maybeSingle();
  if (!def) return { error: 'Ese parámetro no existe.' };

  const values = {
    value: text(formData, 'value'),
    amount: text(formData, 'amount'),
    unit: text(formData, 'unit'),
  };
  const parsed = parseSettingInput(
    { value_type: def.value_type, constraints: parseConstraints(def.constraints) },
    values,
  );
  if ('error' in parsed) {
    const field =
      def.value_type === 'duration_s' || def.value_type === 'distance_m' ? 'amount' : 'value';
    return {
      error: parsed.error,
      fieldErrors: { [field]: parsed.error },
      values: { ...values, target: target.data, notes: text(formData, 'notes') },
    };
  }

  const [scope, targetId] =
    target.data === 'global'
      ? (['global', null] as const)
      : (target.data.split(':') as [Exclude<SettingScope, 'global'>, string]);
  if (!def.allowed_scopes.includes(scope))
    return { error: 'Este parámetro no admite valores a ese nivel.' };

  const notes = text(formData, 'notes') || null;
  let existing = supabase.from('settings').select('id').eq('setting_key', key).eq('scope', scope);
  if (scope !== 'global' && targetId) existing = existing.eq(SCOPE_COLUMN[scope], targetId);
  const { data: current } = await existing.maybeSingle();

  const { error } = current
    ? await supabase
        .from('settings')
        .update({ value: parsed.value, notes })
        .eq('id', current.id)
        .select('id')
        .single()
    : await supabase
        .from('settings')
        .insert({
          setting_key: key,
          scope,
          value: parsed.value,
          notes,
          ...(scope !== 'global' && targetId ? { [SCOPE_COLUMN[scope]]: targetId } : {}),
        })
        .select('id')
        .single();
  if (error)
    return {
      error: dbErrorMessage(error).message,
      values: { ...values, target: target.data, notes: notes ?? '' },
    };
  redirect(`/administracion/parametros/${encodeURIComponent(key)}?aviso=guardado`);
}

/** Removes an override: the value is inherited again from the next level up. */
export async function deleteSettingOverride(formData: FormData): Promise<void> {
  const key = text(formData, 'key');
  const id = z.uuid().safeParse(text(formData, 'id'));
  if (!KEY.test(key) || !id.success) redirect('/administracion/parametros');
  const back = `/administracion/parametros/${encodeURIComponent(key)}`;
  const user = await getCurrentUser();
  const supabase = await createClient();
  if (!user?.isActive || !supabase) redirect('/acceso');
  if (!hasAnyRole(user.roles, ['admin'])) redirect(`${back}?aviso=sin-permiso`);
  // RLS never lets anyone delete the global default.
  const { error } = await supabase
    .from('settings')
    .delete()
    .eq('id', id.data)
    .neq('scope', 'global')
    .select('id')
    .single();
  redirect(`${back}?aviso=${error ? 'error' : 'eliminado'}`);
}
