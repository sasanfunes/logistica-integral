import type { SupabaseClient } from '@supabase/supabase-js';
import type { SelectOption } from '@/components/ui/select';
import type { FieldDef, OptionSource } from '@/lib/catalog/fields';
import { searchWords, wordPattern } from '@/lib/catalog/search';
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

// The country's zone changes rarely: keep it per server instance for a few minutes instead
// of querying it on every page (still read from countries.time_zone, never hard-coded).
const TIME_ZONE_TTL_MS = 5 * 60 * 1000;
let timeZoneCache: { value: string; at: number } | null = null;

/** Time zone of the operating country (countries.time_zone; never written in code). */
export async function countryTimeZone(supabase: AppSupabaseClient): Promise<string> {
  if (timeZoneCache && Date.now() - timeZoneCache.at < TIME_ZONE_TTL_MS) return timeZoneCache.value;
  const { data, error } = await supabase
    .from('countries')
    .select('time_zone')
    .eq('is_active', true)
    .order('iso_code')
    .limit(1)
    .maybeSingle();
  if (error || !data) throw new Error('No active country configured');
  timeZoneCache = { value: data.time_zone, at: Date.now() };
  return data.time_zone;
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
  // Every word must appear in some searchable column, ignoring accents and case.
  if (def.searchColumns.length > 0) {
    for (const word of searchWords(query.q)) {
      const pattern = wordPattern(word);
      request = request.or(def.searchColumns.map((c) => `${c}.imatch.${pattern}`).join(','));
    }
  }
  const { data, count, error } = await request;
  return { rows: (data ?? []) as unknown as Row[], total: count ?? 0, error: Boolean(error) };
}

/** Lists up to this size are filtered in the browser (instant); larger ones on the server. */
export const CLIENT_FILTER_CAP = 2000;

/**
 * Every row of the list (active or archived) when it fits under CLIENT_FILTER_CAP, so the
 * browser can filter it while typing. `complete` is false when the list is larger.
 */
export async function listAllRows(
  supabase: AppSupabaseClient,
  def: ResourceDef,
  archived: boolean,
): Promise<{ rows: Row[]; complete: boolean; error: boolean }> {
  let request = untyped(supabase)
    .from(def.table)
    .select(def.select)
    .order(def.orderBy, { ascending: true })
    .order('id', { ascending: true })
    .limit(CLIENT_FILTER_CAP + 1);
  if (def.removal === 'archive') {
    request = archived ? request.not('archived_at', 'is', null) : request.is('archived_at', null);
  }
  const { data, error } = await request;
  const rows = (data ?? []) as unknown as Row[];
  return {
    rows: rows.slice(0, CLIENT_FILTER_CAP),
    complete: rows.length <= CLIENT_FILTER_CAP,
    error: Boolean(error),
  };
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
  /** Heading the option is listed under; options are then sorted by heading and label. */
  group?: (row: Row) => string;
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
  municipalities: {
    table: 'municipalities',
    select: 'id, name, departments(name)',
    order: 'name',
    label: (r) => s(r, 'name'),
    group: (r) => {
      const d = r.departments as Row | Row[] | null | undefined;
      return s((Array.isArray(d) ? d[0] : d) ?? {}, 'name');
    },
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

export type OptionRows = Partial<Record<OptionSource, Row[]>>;

/**
 * Rows behind every reference field, one query per source (archived rows included, so this
 * can run in parallel with loading the record being edited).
 */
export async function fetchOptionRows(
  supabase: AppSupabaseClient,
  fields: readonly FieldDef[],
): Promise<OptionRows> {
  const db = untyped(supabase);
  const sources = [
    ...new Set(fields.flatMap((f) => (f.input.kind === 'reference' ? [f.input.source] : []))),
  ];
  const out: OptionRows = {};
  await Promise.all(
    sources.map(async (source) => {
      const spec = SOURCES[source];
      const columns = spec.archivable ? `${spec.select}, archived_at` : spec.select;
      // 500 covers every list today (298 municipalities is the largest).
      let q = db.from(spec.table).select(columns).order(spec.order).limit(500);
      for (const [column, v] of Object.entries(spec.eq ?? {})) q = q.eq(column, v);
      for (const [column, v] of Object.entries(spec.in ?? {})) q = q.in(column, [...v]);
      const { data } = await q;
      out[source] = (data ?? []) as unknown as Row[];
    }),
  );
  return out;
}

/**
 * Options per reference field. Archived rows are left out, except the value the record
 * already uses (so editing it does not silently change it).
 */
export function toOptions(
  fields: readonly FieldDef[],
  rows: OptionRows,
  current: Row | null,
): Record<string, SelectOption[]> {
  const out: Record<string, SelectOption[]> = {};
  for (const field of fields) {
    if (field.input.kind !== 'reference') continue;
    const spec = SOURCES[field.input.source];
    const keep = current?.[field.name];
    const list = (rows[field.input.source] ?? [])
      .filter((r) => !r.archived_at || r.id === keep)
      .map((r): SelectOption => {
        const option: SelectOption = { value: asText(r.id), label: spec.label(r) };
        if (spec.group) option.group = spec.group(r);
        return option;
      });
    if (spec.group)
      list.sort(
        (a, b) =>
          (a.group ?? '').localeCompare(b.group ?? '', 'es') ||
          a.label.localeCompare(b.label, 'es'),
      );
    out[field.name] = list;
  }
  return out;
}

export async function loadOptions(
  supabase: AppSupabaseClient,
  fields: readonly FieldDef[],
  current: Row | null = null,
): Promise<Record<string, SelectOption[]>> {
  return toOptions(fields, await fetchOptionRows(supabase, fields), current);
}
