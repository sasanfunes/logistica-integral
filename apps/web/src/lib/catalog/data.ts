import type { SupabaseClient } from '@supabase/supabase-js';
import type { SelectOption } from '@/components/ui/select';
import type { FieldDef, OptionSource } from '@/lib/catalog/fields';
import type { ResourceDef, Row } from '@/lib/catalog/resources';
import type { AppSupabaseClient } from '@/lib/supabase/server';
import { asText } from '@/lib/catalog/values';

export const PAGE_SIZE = 20;

/**
 * Catalog queries go through the user's session (RLS). The generic code addresses tables by
 * name, so it uses an untyped view of the client and treats rows as plain records.
 */
export function untyped(supabase: AppSupabaseClient): SupabaseClient {
  return supabase;
}

/** Time zone of the operating country (countries.time_zone; never written in code). */
export async function countryTimeZone(supabase: AppSupabaseClient): Promise<string> {
  const { data, error } = await supabase
    .from('countries')
    .select('time_zone')
    .eq('is_active', true)
    .order('iso_code')
    .limit(1)
    .maybeSingle();
  if (error || !data) throw new Error('No active country configured');
  return data.time_zone;
}

/** Removes characters with meaning in PostgREST filters from a search term. */
export function sanitizeSearch(q: string): string {
  return q
    .replace(/[,()*%\\:."']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

export interface ListQuery {
  q: string;
  archived: boolean;
  page: number;
}

export async function listRows(
  supabase: AppSupabaseClient,
  def: ResourceDef,
  query: ListQuery,
): Promise<{ rows: Row[]; total: number; error: boolean }> {
  let request = untyped(supabase)
    .from(def.table)
    .select(def.select, { count: 'exact' })
    .order(def.orderBy, { ascending: true })
    .order('id', { ascending: true })
    .range((query.page - 1) * PAGE_SIZE, query.page * PAGE_SIZE - 1);
  if (def.removal === 'archive') {
    request = query.archived
      ? request.not('archived_at', 'is', null)
      : request.is('archived_at', null);
  }
  const term = sanitizeSearch(query.q);
  if (term && def.searchColumns.length > 0) {
    request = request.or(def.searchColumns.map((c) => `${c}.ilike.*${term}*`).join(','));
  }
  const { data, count, error } = await request;
  return { rows: (data ?? []) as unknown as Row[], total: count ?? 0, error: Boolean(error) };
}

export async function getRow(
  supabase: AppSupabaseClient,
  def: ResourceDef,
  id: string,
): Promise<Row | null> {
  const { data } = await untyped(supabase)
    .from(def.table)
    .select(def.select)
    .eq('id', id)
    .maybeSingle();
  return (data as Row | null) ?? null;
}

export async function childRows(
  supabase: AppSupabaseClient,
  def: ResourceDef,
  parentId: string,
): Promise<Row[]> {
  if (!def.parent) return [];
  const { data } = await untyped(supabase)
    .from(def.table)
    .select(def.select)
    .eq(def.parent.column, parentId)
    .order(def.orderBy, { ascending: true });
  return (data ?? []) as unknown as Row[];
}

interface SourceSpec {
  table: string;
  select: string;
  order: string;
  label: (row: Row) => string;
  /** Extra equality / membership filters. */
  eq?: Readonly<Record<string, string | boolean>>;
  in?: Readonly<Record<string, readonly string[]>>;
  archivable?: boolean;
}

const s = (row: Row, key: string): string => (typeof row[key] === 'string' ? row[key] : '');

const SOURCES: Record<OptionSource, SourceSpec> = {
  countries: {
    table: 'countries',
    select: 'id, name',
    order: 'name',
    label: (r) => s(r, 'name'),
    archivable: true,
  },
  organizations: {
    table: 'organizations',
    select: 'id, legal_name, trade_name',
    order: 'legal_name',
    label: (r) => s(r, 'trade_name') || s(r, 'legal_name'),
    in: { type: ['operator', 'group_company'] },
    archivable: true,
  },
  group_companies: {
    table: 'organizations',
    select: 'id, legal_name, trade_name',
    order: 'legal_name',
    label: (r) => s(r, 'trade_name') || s(r, 'legal_name'),
    eq: { type: 'group_company' },
    archivable: true,
  },
  regions: {
    table: 'regions',
    select: 'id, name',
    order: 'name',
    label: (r) => s(r, 'name'),
    archivable: true,
  },
  sites: {
    table: 'sites',
    select: 'id, code, name',
    order: 'code',
    label: (r) => `${s(r, 'code')} · ${s(r, 'name')}`,
    archivable: true,
  },
  vehicle_types: {
    table: 'vehicle_types',
    select: 'id, name',
    order: 'name',
    label: (r) => s(r, 'name'),
    archivable: true,
  },
  vehicles: {
    table: 'vehicles',
    select: 'id, plate',
    order: 'plate',
    label: (r) => s(r, 'plate'),
    archivable: true,
  },
  cost_profiles: {
    table: 'cost_profiles',
    select: 'id, name',
    order: 'name',
    label: (r) => s(r, 'name'),
    archivable: true,
  },
  drivers: {
    table: 'drivers',
    select: 'id, full_name',
    order: 'full_name',
    label: (r) => s(r, 'full_name'),
    archivable: true,
  },
  product_categories: {
    table: 'product_categories',
    select: 'id, name',
    order: 'name',
    label: (r) => s(r, 'name'),
    archivable: true,
  },
  profiles: {
    table: 'profiles',
    select: 'id, full_name, email',
    order: 'full_name',
    label: (r) => `${s(r, 'full_name')} (${s(r, 'email')})`,
    eq: { is_active: true },
  },
};

/**
 * Options for every reference field. Archived rows are left out, except the value a record
 * already uses (so editing it does not silently change it).
 */
export async function loadOptions(
  supabase: AppSupabaseClient,
  fields: readonly FieldDef[],
  current: Row | null = null,
): Promise<Record<string, SelectOption[]>> {
  const db = untyped(supabase);
  const out: Record<string, SelectOption[]> = {};
  await Promise.all(
    fields.map(async (field) => {
      if (field.input.kind !== 'reference') return;
      const spec = SOURCES[field.input.source];
      let q = db.from(spec.table).select(spec.select).order(spec.order).limit(500);
      for (const [column, v] of Object.entries(spec.eq ?? {})) q = q.eq(column, v);
      for (const [column, v] of Object.entries(spec.in ?? {})) q = q.in(column, [...v]);
      const keep = current?.[field.name];
      if (spec.archivable) {
        q =
          typeof keep === 'string'
            ? q.or(`archived_at.is.null,id.eq.${keep}`)
            : q.is('archived_at', null);
      }
      const { data } = await q;
      out[field.name] = ((data ?? []) as unknown as Row[]).map((r) => ({
        value: asText(r.id),
        label: spec.label(r),
      }));
    }),
  );
  return out;
}
