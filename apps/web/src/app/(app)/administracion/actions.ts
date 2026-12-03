'use server';

import { z } from '@li/shared';
import { redirect } from 'next/navigation';
import { hasAnyRole } from '@/lib/auth/roles';
import { getCurrentUser } from '@/lib/auth/session';
import { countryTimeZone, untyped } from '@/lib/catalog/data';
import { dbErrorMessage } from '@/lib/catalog/db-errors';
import { buildSchema, rawValues } from '@/lib/catalog/fields';
import { resourceBySlug, resourcePath, type ResourceDef } from '@/lib/catalog/resources';
import { fieldErrorsFrom, type FormState } from '@/lib/forms';
import { createClient } from '@/lib/supabase/server';

const SESSION_ENDED = 'Tu sesión terminó. Vuelve a iniciar sesión para guardar.';
const NO_PERMISSION = 'No tienes permiso para hacer este cambio.';

const uuid = z.uuid();

function formText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === 'string' ? value : '';
}

function optionalUuid(value: string): string | null | false {
  if (value === '') return null;
  return uuid.safeParse(value).success ? value : false;
}

/**
 * Where to go after a change: child records are edited on their parent's edit page; other
 * records return to the list.
 */
function returnPath(def: ResourceDef, parentId: string | null): string {
  if (def.parent && parentId) {
    const parent = resourceBySlug(def.parent.slug);
    if (parent) return `${resourcePath(parent)}/${parentId}/editar`;
  }
  return resourcePath(def);
}

function stringValues(
  raw: Record<string, string | string[] | undefined>,
): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const [k, v] of Object.entries(raw)) if (v !== undefined && !k.startsWith('__')) out[k] = v;
  return out;
}

export async function saveRecord(_prev: FormState, formData: FormData): Promise<FormState> {
  const def = resourceBySlug(formText(formData, '__resource'));
  const id = optionalUuid(formText(formData, '__id'));
  const parentId = optionalUuid(formText(formData, '__parent'));
  if (!def || id === false || parentId === false || (def.parent && !parentId)) {
    return { error: 'El formulario está incompleto. Recarga la página e intenta de nuevo.' };
  }

  const user = await getCurrentUser();
  if (!user?.isActive) return { error: SESSION_ENDED };
  if (!hasAnyRole(user.roles, def.writeRoles)) return { error: NO_PERMISSION };
  const supabase = await createClient();
  if (!supabase) return { error: SESSION_ENDED };

  const raw = rawValues(def.fields, formData);
  const values = stringValues(raw);
  const parsed = buildSchema(def.fields, { timeZone: await countryTimeZone(supabase) }).safeParse(
    raw,
  );
  if (!parsed.success) {
    return {
      fieldErrors: fieldErrorsFrom(parsed.error),
      values,
      error: 'Revisa los datos marcados.',
    };
  }

  let payload: Record<string, unknown> = { ...parsed.data };
  if (def.parent && parentId) payload[def.parent.column] = parentId;
  if (def.prepare) {
    const prepared = def.prepare(payload);
    if (typeof prepared.error === 'string') {
      const field = typeof prepared.field === 'string' ? prepared.field : undefined;
      return {
        error: prepared.error,
        fieldErrors: field ? { [field]: prepared.error } : {},
        values,
      };
    }
    payload = prepared;
  }

  const table = untyped(supabase).from(def.table);
  const { error } = id
    ? await table.update(payload).eq('id', id).select('id').single()
    : await table.insert(payload).select('id').single();
  if (error) {
    const result = dbErrorMessage(error, def.constraints);
    return {
      error: result.message,
      fieldErrors: result.field ? { [result.field]: result.message } : {},
      values,
    };
  }
  // An edited record shows its sheet with the saved values; a new one, the list.
  const target = id && !def.parent ? `${resourcePath(def)}/${id}` : returnPath(def, parentId);
  redirect(`${target}?aviso=guardado`);
}

const REMOVAL_OPS = ['archive', 'restore', 'delete'] as const;

/** Archive / restore (catalogs) or delete (schedules and rules). Errors return as a notice code. */
export async function removeRecord(formData: FormData): Promise<void> {
  const def = resourceBySlug(formText(formData, '__resource'));
  const id = optionalUuid(formText(formData, '__id'));
  const parentId = optionalUuid(formText(formData, '__parent'));
  const op = z.enum(REMOVAL_OPS).safeParse(formData.get('__op'));
  if (!def || !id || parentId === false || !op.success) redirect('/inicio');

  const back = returnPath(def, parentId);
  const user = await getCurrentUser();
  const supabase = await createClient();
  if (!user?.isActive || !supabase) redirect('/acceso');
  if (!hasAnyRole(user.roles, def.deleteRoles)) redirect(`${back}?aviso=sin-permiso`);

  const table = untyped(supabase).from(def.table);
  const { error } =
    op.data === 'delete'
      ? await table.delete().eq('id', id).select('id').single()
      : await table
          .update({ archived_at: op.data === 'archive' ? new Date().toISOString() : null })
          .eq('id', id)
          .select('id')
          .single();
  if (error) {
    const code =
      error.code === '23503' ? 'en-uso' : error.code === 'PGRST116' ? 'sin-permiso' : 'error';
    // From a list row the notice shows on the list; from the record sheet, on the sheet.
    const fromList = formText(formData, '__return') === 'list';
    const target = def.parent || fromList ? back : `${resourcePath(def)}/${id}`;
    redirect(`${target}?aviso=${code}`);
  }
  const notice =
    op.data === 'archive' ? 'archivado' : op.data === 'restore' ? 'restaurado' : 'eliminado';
  redirect(`${def.parent ? back : resourcePath(def)}?aviso=${notice}`);
}
