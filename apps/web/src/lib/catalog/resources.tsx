import {
  formatDuration,
  formatLocalDate,
  formatLocalDateTime,
  formatMoney,
  formatWeight,
} from '@li/shared';
import type * as React from 'react';
import { Chip } from '@/components/ui/chip';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import { CellStack, Code } from '@/components/ui/table';
import { FLEET_EDITOR_ROLES, type AppRole } from '@/lib/auth/roles';
import type { DbErrorResult } from '@/lib/catalog/db-errors';
import { formatWeekdays, type FieldDef } from '@/lib/catalog/fields';
import { ADMIN_PATH } from '@/lib/navigation';
import { asText, isBlank } from '@/lib/catalog/values';

export type Row = Record<string, unknown>;

export type CatalogTable =
  | 'organizations'
  | 'sites'
  | 'site_loading_times'
  | 'vehicle_types'
  | 'vehicles'
  | 'vehicle_availability'
  | 'cost_profiles'
  | 'drivers'
  | 'helpers'
  | 'shifts'
  | 'product_categories'
  | 'category_compatibility'
  | 'products';

export interface ListContext {
  timeZone: string;
}

export interface ListColumn {
  header: string;
  cell: (row: Row, ctx: ListContext) => React.ReactNode;
  className?: string;
  /** Numbers and amounts align right. */
  align?: 'right';
}

/** A computed line of the record sheet («ficha»). */
export interface DetailFact {
  label: string;
  value: (row: Row, ctx: ListContext) => React.ReactNode;
  /** Spans the whole width (long text). */
  wide?: boolean;
}

/**
 * One line of the record sheet: a field name (shown read-only with its form label), a field
 * with another label, or a computed fact.
 */
export type DetailItem = string | { field: string; label: string } | DetailFact;

export interface DetailSection {
  title: string;
  items: readonly DetailItem[];
}

export interface ResourceDef {
  slug: string;
  /** Navigation entry whose roles may read this resource. */
  navId: string;
  table: CatalogTable;
  singular: string;
  plural: string;
  newLabel: string;
  description: string;
  /** PostgREST select for list and edit (own columns + embedded names). */
  select: string;
  orderBy: string;
  searchColumns: readonly string[];
  searchPlaceholder?: string;
  columns: readonly ListColumn[];
  fields: readonly FieldDef[];
  /** May create and edit (mirrors the RLS write policies; the database decides). */
  writeRoles: readonly AppRole[];
  /** archive = archived_at (catalogs); delete = row removal (schedules, rules). */
  removal: 'archive' | 'delete';
  deleteRoles: readonly AppRole[];
  constraints?: Readonly<Record<string, DbErrorResult>>;
  title: (row: Row) => string;
  /** Record sheet title (default: `title`). */
  heading?: (row: Row) => string;
  /** Line under the record sheet title (code, type…). */
  subtitle?: (row: Row) => React.ReactNode;
  /** Record sheet layout; default: every field in one block. */
  sections?: readonly DetailSection[];
  /** Child resources are edited inside their parent's page. */
  parent?: { slug: string; column: string };
  children?: readonly string[];
  /** Cross-field rules before saving; returns an error message or the payload. */
  prepare?: (
    payload: Record<string, unknown>,
  ) => { error: string; field?: string } | Record<string, unknown>;
}

// --------------------------------------------------------------------------------------
// Cell helpers
// --------------------------------------------------------------------------------------

function rel(row: Row, relation: string, column: string): string | undefined {
  const value = row[relation] as Row | Row[] | null | undefined;
  const target = Array.isArray(value) ? value[0] : value;
  const v = target?.[column];
  return typeof v === 'string' && v ? v : undefined;
}

function text(row: Row, column: string): string {
  const v = row[column];
  return isBlank(v) || v === '' ? '—' : asText(v);
}

/** «Choloma, Cortés» from municipalities(name, departments(name)). */
function municipalityLabel(row: Row): string {
  const value = row.municipalities as Row | Row[] | null | undefined;
  const municipality = Array.isArray(value) ? value[0] : value;
  const name = rel(row, 'municipalities', 'name');
  const department = municipality ? rel(municipality, 'departments', 'name') : undefined;
  if (!name) return '—';
  return department ? `${name}, ${department}` : name;
}

function orgName(row: Row, relation = 'organizations'): string {
  return rel(row, relation, 'trade_name') ?? rel(row, relation, 'legal_name') ?? '—';
}

function activeBadge(row: Row, female = false): React.ReactNode {
  if (row.archived_at)
    return <StatusBadge tone="neutral">Archivad{female ? 'a' : 'o'}</StatusBadge>;
  if (row.is_active === false)
    return <StatusBadge tone="warning">Inactiv{female ? 'a' : 'o'}</StatusBadge>;
  return <StatusBadge tone="success">Activ{female ? 'a' : 'o'}</StatusBadge>;
}

function weight(row: Row, column: string): string {
  const v = row[column];
  return isBlank(v) ? '—' : formatWeight(Number(v));
}

function meters(value: unknown): string {
  return isBlank(value)
    ? '—'
    : `${Number(value).toLocaleString('es-HN', { maximumFractionDigits: 2 })} m`;
}

function money(row: Row, column: string): string {
  const v = row[column];
  const currency = typeof row.currency === 'string' ? row.currency : '';
  return isBlank(v) || !currency ? '—' : formatMoney({ amount: asText(v), currency });
}

function optionLabel(options: readonly { value: string; label: string }[], value: unknown): string {
  return options.find((o) => o.value === asText(value))?.label ?? '—';
}

const mono = 'font-mono text-[12px] whitespace-nowrap';

// --------------------------------------------------------------------------------------
// Shared options and fields
// --------------------------------------------------------------------------------------

const ORG_TYPES = [
  { value: 'operator', label: 'Operador (Logística Integral)' },
  { value: 'group_company', label: 'Empresa del grupo' },
] as const;

const SITE_KINDS = [
  { value: 'factory', label: 'Fábrica' },
  { value: 'branch', label: 'Sucursal' },
  { value: 'cedis', label: 'CEDIS' },
  { value: 'yard', label: 'Patio' },
] as const;

export const VEHICLE_STATUS = [
  { value: 'available', label: 'Disponible' },
  { value: 'maintenance', label: 'En mantenimiento' },
  { value: 'out_of_service', label: 'Fuera de servicio' },
] as const;

const VEHICLE_STATUS_TONE: Record<string, StatusTone> = {
  available: 'success',
  maintenance: 'warning',
  out_of_service: 'danger',
};

const AVAILABILITY_REASONS = [
  { value: 'maintenance', label: 'Mantenimiento' },
  { value: 'breakdown', label: 'Avería' },
  { value: 'other', label: 'Otro motivo' },
] as const;

const COMPATIBILITY_LEVELS = [
  { value: 'compatible', label: 'Compatible' },
  { value: 'compatible_with_rule', label: 'Compatible con regla' },
  { value: 'incompatible', label: 'Incompatible' },
] as const;

const COMPATIBILITY_TONE: Record<string, StatusTone> = {
  compatible: 'success',
  compatible_with_rule: 'warning',
  incompatible: 'danger',
};

const DAYS_OF_WEEK = [
  { value: '1', label: 'Lunes' },
  { value: '2', label: 'Martes' },
  { value: '3', label: 'Miércoles' },
  { value: '4', label: 'Jueves' },
  { value: '5', label: 'Viernes' },
  { value: '6', label: 'Sábado' },
  { value: '7', label: 'Domingo' },
] as const;

const notes: FieldDef = { name: 'notes', label: 'Notas', input: { kind: 'textarea' }, wide: true };
const phone: FieldDef = {
  name: 'phone',
  label: 'Teléfono',
  hint: 'Con código de país, por ejemplo +504 9999-0000.',
  input: {
    kind: 'text',
    pattern: '^\\+?[0-9 ()-]{7,20}$',
    patternMessage: 'Escribe un teléfono válido, por ejemplo +504 9999-0000.',
  },
};
const isActive = (label: string): FieldDef => ({
  name: 'is_active',
  label,
  input: { kind: 'boolean' },
  defaultValue: true,
});
const meterField = (name: string, label: string, required = false): FieldDef => ({
  name,
  label,
  required,
  input: { kind: 'decimal', unit: 'm', min: 0, exclusiveMin: true, scale: 3 },
});
const moneyField = (name: string, label: string, required = true): FieldDef => ({
  name,
  label,
  required,
  hint: 'En la moneda del perfil.',
  input: { kind: 'decimal', min: 0, scale: 2 },
});

// --------------------------------------------------------------------------------------
// Resources
// --------------------------------------------------------------------------------------

const ADMIN: readonly AppRole[] = ['admin'];

export const RESOURCES: readonly ResourceDef[] = [
  {
    slug: 'empresas',
    navId: 'empresas',
    table: 'organizations',
    singular: 'empresa',
    plural: 'Empresas',
    newLabel: 'Nueva empresa',
    description: 'El operador (Logística Integral) y las empresas del grupo que envían carga.',
    select:
      'id, type, legal_name, trade_name, tax_id, country_id, fiscal_address, is_active, notes, archived_at, countries(name)',
    orderBy: 'legal_name',
    searchColumns: ['legal_name', 'trade_name', 'tax_id'],
    searchPlaceholder: 'Buscar por nombre o RTN',
    columns: [
      {
        header: 'Empresa',
        cell: (r) => (
          <b>{text(r, 'trade_name') !== '—' ? text(r, 'trade_name') : text(r, 'legal_name')}</b>
        ),
      },
      { header: 'Razón social', cell: (r) => text(r, 'legal_name') },
      { header: 'Tipo', cell: (r) => optionLabel(ORG_TYPES, r.type) },
      { header: 'RTN', cell: (r) => <span className={mono}>{text(r, 'tax_id')}</span> },
      { header: 'Estado', cell: (r) => activeBadge(r, true) },
    ],
    fields: [
      {
        name: 'type',
        label: 'Tipo',
        required: true,
        input: { kind: 'enum', options: ORG_TYPES },
        defaultValue: 'group_company',
      },
      {
        name: 'country_id',
        label: 'País',
        required: true,
        input: { kind: 'reference', source: 'countries' },
      },
      {
        name: 'legal_name',
        label: 'Razón social',
        required: true,
        input: { kind: 'text', maxLength: 200 },
      },
      { name: 'trade_name', label: 'Nombre comercial', input: { kind: 'text', maxLength: 120 } },
      {
        name: 'tax_id',
        label: 'RTN',
        hint: '14 dígitos, sin guiones.',
        input: {
          kind: 'text',
          pattern: '^\\d{14}$',
          patternMessage: 'Escribe un RTN de 14 dígitos, sin guiones.',
        },
      },
      isActive('Empresa activa'),
      {
        name: 'fiscal_address',
        label: 'Dirección fiscal',
        input: { kind: 'textarea' },
        wide: true,
      },
      notes,
    ],
    writeRoles: ADMIN,
    removal: 'archive',
    deleteRoles: ADMIN,
    title: (r) => (typeof r.trade_name === 'string' && r.trade_name) || asText(r.legal_name),
  },
  {
    slug: 'sitios',
    navId: 'sitios',
    table: 'sites',
    singular: 'sitio',
    plural: 'Sitios',
    newLabel: 'Nuevo sitio',
    description:
      'Fábricas, sucursales, CEDIS y patios donde se carga. La región se asigna sola según la ubicación.',
    select:
      'id, code, name, kind, organization_id, region_id, municipality_id, address, lat, lng, has_forklift, loading_days, loading_start, loading_end, is_active, notes, archived_at, organizations(trade_name, legal_name), regions(name), municipalities(name, departments(name))',
    orderBy: 'name',
    searchColumns: ['code', 'name', 'address'],
    searchPlaceholder: 'Buscar por nombre, código, empresa o municipio',
    columns: [
      {
        header: 'Sitio',
        cell: (r) => (
          <CellStack
            primary={text(r, 'name')}
            secondary={
              <>
                <Code>{text(r, 'code')}</Code> · {optionLabel(SITE_KINDS, r.kind)}
              </>
            }
          />
        ),
      },
      { header: 'Empresa', cell: (r) => orgName(r) },
      { header: 'Municipio, departamento', cell: (r) => municipalityLabel(r) },
      {
        header: 'Horario de carga',
        cell: (r) => (
          <CellStack
            strong={false}
            primary={
              <span className={mono}>
                {asText(r.loading_start).slice(0, 5)}–{asText(r.loading_end).slice(0, 5)}
              </span>
            }
            secondary={formatWeekdays(Array.isArray(r.loading_days) ? r.loading_days : [])}
          />
        ),
      },
      { header: 'Estado', cell: (r) => activeBadge(r) },
    ],
    fields: [
      {
        name: 'code',
        label: 'Código',
        required: true,
        hint: 'De 2 a 20 letras mayúsculas, números, guion o guion bajo. Ej.: ODS-CHO.',
        input: {
          kind: 'text',
          uppercase: true,
          pattern: '^[A-Z0-9_-]{2,20}$',
          patternMessage: 'Usa de 2 a 20 letras mayúsculas, números, guion o guion bajo.',
        },
      },
      { name: 'name', label: 'Nombre', required: true, input: { kind: 'text', maxLength: 120 } },
      {
        name: 'kind',
        label: 'Tipo de sitio',
        required: true,
        input: { kind: 'enum', options: SITE_KINDS },
      },
      {
        name: 'organization_id',
        label: 'Empresa',
        hint: 'Empresa del grupo dueña del sitio. Vacío si es del operador.',
        input: { kind: 'reference', source: 'organizations', emptyLabel: 'Sin empresa (operador)' },
      },
      {
        name: 'municipality_id',
        label: 'Municipio',
        required: true,
        hint: 'El departamento sale del municipio.',
        input: { kind: 'reference', source: 'municipalities' },
      },
      {
        name: 'point',
        label: 'Ubicación',
        required: true,
        hint: 'Latitud y longitud en grados decimales (por ejemplo 15.5040, -88.0250).',
        input: { kind: 'point' },
        wide: true,
      },
      { name: 'address', label: 'Dirección', input: { kind: 'textarea' }, wide: true },
      {
        name: 'has_forklift',
        label: 'Tiene montacargas',
        hint: 'Define el tiempo de carga por defecto.',
        input: { kind: 'boolean' },
      },
      isActive('Sitio activo'),
      {
        name: 'loading_days',
        label: 'Días de carga',
        required: true,
        input: { kind: 'weekdays' },
        defaultValue: ['1', '2', '3', '4', '5', '6'],
        wide: true,
      },
      {
        name: 'loading_start',
        label: 'Inicio de carga',
        required: true,
        input: { kind: 'time' },
        defaultValue: '07:00',
      },
      {
        name: 'loading_end',
        label: 'Fin de carga',
        required: true,
        input: { kind: 'time' },
        defaultValue: '17:00',
      },
      notes,
    ],
    writeRoles: FLEET_EDITOR_ROLES,
    removal: 'archive',
    deleteRoles: FLEET_EDITOR_ROLES,
    constraints: {
      sites_code_key: { message: 'Ya existe un sitio con ese código.', field: 'code' },
      sites_loading_hours_check: {
        message: 'El fin de carga debe ser después del inicio.',
        field: 'loading_end',
      },
    },
    title: (r) => `${asText(r.code)} · ${asText(r.name)}`,
    heading: (r) => asText(r.name),
    subtitle: (r) => (
      <>
        <Code>{text(r, 'code')}</Code> · {optionLabel(SITE_KINDS, r.kind)}
      </>
    ),
    sections: [
      { title: 'Datos generales', items: ['organization_id', 'code', 'kind', 'notes'] },
      {
        title: 'Ubicación',
        items: [
          { label: 'Municipio, departamento', value: (r) => municipalityLabel(r) },
          { label: 'Región', value: (r) => rel(r, 'regions', 'name') ?? 'Sin región' },
          { field: 'point', label: 'Coordenadas' },
          'address',
        ],
      },
      {
        title: 'Carga',
        items: [
          'loading_days',
          {
            label: 'Horario de carga',
            value: (r) => (
              <span className={mono}>
                {asText(r.loading_start).slice(0, 5)}–{asText(r.loading_end).slice(0, 5)}
              </span>
            ),
          },
          'has_forklift',
        ],
      },
    ],
    children: ['tiempos-de-carga'],
  },
  {
    slug: 'tiempos-de-carga',
    navId: 'sitios',
    table: 'site_loading_times',
    singular: 'tiempo de carga',
    plural: 'Tiempos de carga del sitio',
    newLabel: 'Agregar tiempo de carga',
    description:
      'Reemplaza el tiempo de carga por defecto (parámetros «con montacargas» / «manual») en este sitio, para todos los tipos de camión o para uno.',
    select: 'id, site_id, vehicle_type_id, loading_time_s, notes, vehicle_types(name)',
    orderBy: 'loading_time_s',
    searchColumns: [],
    columns: [
      {
        header: 'Tipo de camión',
        cell: (r) => rel(r, 'vehicle_types', 'name') ?? 'Todos los tipos',
      },
      {
        header: 'Tiempo de carga',
        cell: (r) => formatDuration(Number(r.loading_time_s)),
        align: 'right',
      },
      { header: 'Notas', cell: (r) => text(r, 'notes') },
    ],
    fields: [
      {
        name: 'vehicle_type_id',
        label: 'Tipo de camión',
        input: { kind: 'reference', source: 'vehicle_types', emptyLabel: 'Todos los tipos' },
      },
      {
        name: 'loading_time_s',
        label: 'Tiempo de carga',
        required: true,
        hint: 'En minutos.',
        input: { kind: 'minutes' },
      },
      notes,
    ],
    writeRoles: FLEET_EDITOR_ROLES,
    removal: 'delete',
    deleteRoles: FLEET_EDITOR_ROLES,
    constraints: {
      site_loading_times_key: {
        message:
          'Ese tipo de camión ya tiene un tiempo de carga en este sitio. Edita el existente.',
        field: 'vehicle_type_id',
      },
    },
    title: () => 'Tiempo de carga',
    parent: { slug: 'sitios', column: 'site_id' },
  },
  {
    slug: 'tipos-de-camion',
    navId: 'tipos-de-camion',
    table: 'vehicle_types',
    singular: 'tipo de camión',
    plural: 'Tipos de camión',
    newLabel: 'Nuevo tipo de camión',
    description:
      'Capacidad y medidas de cada tipo. Un tipo nuevo de camión o rastra es solo una fila aquí.',
    select:
      'id, name, body_type, payload_kg, volume_m3, gross_weight_kg, bed_length_m, bed_width_m, max_load_height_m, overall_length_m, width_m, height_m, axle_count, is_articulated, notes, archived_at',
    orderBy: 'payload_kg',
    searchColumns: ['name', 'body_type'],
    columns: [
      { header: 'Nombre', cell: (r) => <b>{text(r, 'name')}</b> },
      { header: 'Carrocería', cell: (r) => <Chip>{text(r, 'body_type')}</Chip> },
      { header: 'Carga útil', cell: (r) => weight(r, 'payload_kg'), align: 'right' },
      {
        header: 'Volumen útil',
        align: 'right',
        cell: (r) =>
          `${Number(r.volume_m3).toLocaleString('es-HN', { maximumFractionDigits: 2 })} m³`,
      },
      { header: 'Peso bruto', cell: (r) => weight(r, 'gross_weight_kg'), align: 'right' },
      {
        header: 'Largo × ancho × alto',
        cell: (r) => (
          <span className={mono}>
            {meters(r.overall_length_m)} × {meters(r.width_m)} × {meters(r.height_m)}
          </span>
        ),
      },
      { header: 'Ejes', cell: (r) => text(r, 'axle_count'), align: 'right' },
      { header: 'Estado', cell: (r) => activeBadge(r) },
    ],
    fields: [
      { name: 'name', label: 'Nombre', required: true, input: { kind: 'text', maxLength: 80 } },
      {
        name: 'body_type',
        label: 'Carrocería',
        required: true,
        hint: 'Código en minúsculas, por ejemplo plataforma, furgon o rastra.',
        input: {
          kind: 'text',
          lowercase: true,
          pattern: '^[a-z][a-z0-9_]*$',
          patternMessage: 'Usa minúsculas, números y guion bajo; empieza con una letra.',
        },
      },
      {
        name: 'payload_kg',
        label: 'Carga útil',
        required: true,
        input: { kind: 'decimal', unit: 'kg', min: 0, exclusiveMin: true, scale: 2 },
      },
      {
        name: 'volume_m3',
        label: 'Volumen útil',
        required: true,
        hint: 'Capacidad de carga en metros cúbicos.',
        input: { kind: 'decimal', unit: 'm³', min: 0, exclusiveMin: true, scale: 3 },
      },
      {
        name: 'gross_weight_kg',
        label: 'Peso bruto vehicular',
        required: true,
        input: { kind: 'decimal', unit: 'kg', min: 0, exclusiveMin: true, scale: 2 },
      },
      meterField('bed_length_m', 'Largo de la plataforma'),
      meterField('bed_width_m', 'Ancho de la plataforma'),
      meterField('max_load_height_m', 'Altura máxima de carga'),
      meterField('overall_length_m', 'Largo total', true),
      meterField('width_m', 'Ancho total', true),
      meterField('height_m', 'Alto total', true),
      {
        name: 'axle_count',
        label: 'Ejes',
        required: true,
        input: { kind: 'integer', min: 1, max: 12 },
      },
      { name: 'is_articulated', label: 'Articulado (rastra)', input: { kind: 'boolean' } },
      notes,
    ],
    writeRoles: FLEET_EDITOR_ROLES,
    removal: 'archive',
    deleteRoles: FLEET_EDITOR_ROLES,
    constraints: {
      vehicle_types_name_key: {
        message: 'Ya existe un tipo de camión con ese nombre.',
        field: 'name',
      },
      vehicle_types_payload_vs_gross: {
        message: 'La carga útil debe ser menor que el peso bruto vehicular.',
        field: 'payload_kg',
      },
    },
    title: (r) => asText(r.name),
  },
  {
    slug: 'camiones',
    navId: 'camiones',
    table: 'vehicles',
    singular: 'camión',
    plural: 'Camiones',
    newLabel: 'Nuevo camión',
    description:
      'Flota propia: tipo, región, sitio base (donde inicia y termina la jornada) y estado.',
    select:
      'id, plate, vehicle_type_id, region_id, home_site_id, status, cost_profile_id, gps_device_id, notes, archived_at, vehicle_types(name), regions(name), sites(code, name), cost_profiles(name)',
    orderBy: 'plate',
    searchColumns: ['plate', 'gps_device_id'],
    searchPlaceholder: 'Buscar por placa, tipo, región o estado',
    columns: [
      { header: 'Placa', cell: (r) => <b className={mono}>{text(r, 'plate')}</b> },
      { header: 'Tipo', cell: (r) => rel(r, 'vehicle_types', 'name') ?? '—' },
      { header: 'Región', cell: (r) => rel(r, 'regions', 'name') ?? '—' },
      { header: 'Sitio base', cell: (r) => rel(r, 'sites', 'code') ?? '—' },
      {
        header: 'Estado',
        cell: (r) =>
          r.archived_at ? (
            <StatusBadge tone="neutral">Archivado</StatusBadge>
          ) : (
            <StatusBadge tone={VEHICLE_STATUS_TONE[asText(r.status)] ?? 'neutral'}>
              {optionLabel(VEHICLE_STATUS, r.status)}
            </StatusBadge>
          ),
      },
    ],
    fields: [
      {
        name: 'plate',
        label: 'Placa',
        required: true,
        hint: 'Letras mayúsculas, números y guion.',
        input: {
          kind: 'text',
          uppercase: true,
          pattern: '^[A-Z0-9-]{3,15}$',
          patternMessage: 'Usa de 3 a 15 letras mayúsculas, números o guion.',
        },
      },
      {
        name: 'vehicle_type_id',
        label: 'Tipo de camión',
        required: true,
        input: { kind: 'reference', source: 'vehicle_types' },
      },
      {
        name: 'region_id',
        label: 'Región',
        required: true,
        input: { kind: 'reference', source: 'regions' },
      },
      {
        name: 'home_site_id',
        label: 'Sitio base',
        required: true,
        hint: 'Donde el camión inicia y termina la jornada.',
        input: { kind: 'reference', source: 'sites' },
      },
      {
        name: 'status',
        label: 'Estado',
        required: true,
        input: { kind: 'enum', options: VEHICLE_STATUS },
        defaultValue: 'available',
      },
      {
        name: 'cost_profile_id',
        label: 'Perfil de costo',
        hint: 'Vacío: usa el perfil vigente de su tipo de camión.',
        input: {
          kind: 'reference',
          source: 'cost_profiles',
          emptyLabel: 'El de su tipo de camión',
        },
      },
      {
        name: 'gps_device_id',
        label: 'Identificador del GPS',
        input: { kind: 'text', maxLength: 64 },
      },
      notes,
    ],
    writeRoles: FLEET_EDITOR_ROLES,
    removal: 'archive',
    deleteRoles: FLEET_EDITOR_ROLES,
    constraints: {
      vehicles_plate_key: { message: 'Ya existe un camión con esa placa.', field: 'plate' },
    },
    title: (r) => asText(r.plate),
    children: ['disponibilidad'],
  },
  {
    slug: 'disponibilidad',
    navId: 'camiones',
    table: 'vehicle_availability',
    singular: 'periodo no disponible',
    plural: 'Periodos no disponibles',
    newLabel: 'Agregar periodo no disponible',
    description: 'Mantenimientos o averías: el camión no se planea entre esas fechas.',
    select: 'id, vehicle_id, starts_at, ends_at, reason, notes',
    orderBy: 'starts_at',
    searchColumns: [],
    columns: [
      {
        header: 'Desde',
        cell: (r, ctx) => <LocalDateTime value={r.starts_at} timeZone={ctx.timeZone} />,
      },
      {
        header: 'Hasta',
        cell: (r, ctx) => <LocalDateTime value={r.ends_at} timeZone={ctx.timeZone} />,
      },
      { header: 'Motivo', cell: (r) => optionLabel(AVAILABILITY_REASONS, r.reason) },
      { header: 'Notas', cell: (r) => text(r, 'notes') },
    ],
    fields: [
      { name: 'starts_at', label: 'Desde', required: true, input: { kind: 'datetime' } },
      { name: 'ends_at', label: 'Hasta', required: true, input: { kind: 'datetime' } },
      {
        name: 'reason',
        label: 'Motivo',
        required: true,
        input: { kind: 'enum', options: AVAILABILITY_REASONS },
      },
      notes,
    ],
    writeRoles: FLEET_EDITOR_ROLES,
    removal: 'delete',
    deleteRoles: FLEET_EDITOR_ROLES,
    constraints: {
      vehicle_availability_range_check: {
        message: '«Hasta» debe ser después de «Desde».',
        field: 'ends_at',
      },
    },
    title: () => 'Periodo no disponible',
    parent: { slug: 'camiones', column: 'vehicle_id' },
  },
  {
    slug: 'costos',
    navId: 'costos',
    table: 'cost_profiles',
    singular: 'perfil de costo',
    plural: 'Perfiles de costo',
    newLabel: 'Nuevo perfil de costo',
    description:
      'Costos que el motor minimiza: fijo por día (solo si el camión sale), por km, por hora, horas extra y espera.',
    select:
      'id, name, vehicle_type_id, currency, fixed_per_day, per_km, per_hour, overtime_per_hour, waiting_per_hour, valid_from, valid_to, notes, archived_at, vehicle_types(name)',
    orderBy: 'name',
    searchColumns: ['name'],
    columns: [
      { header: 'Nombre', cell: (r) => <b>{text(r, 'name')}</b> },
      { header: 'Tipo de camión', cell: (r) => rel(r, 'vehicle_types', 'name') ?? 'Cualquiera' },
      { header: 'Fijo por día', cell: (r) => money(r, 'fixed_per_day'), align: 'right' },
      { header: 'Por km', cell: (r) => money(r, 'per_km'), align: 'right' },
      { header: 'Por hora', cell: (r) => money(r, 'per_hour'), align: 'right' },
      {
        header: 'Vigencia',
        cell: (r) => (
          <span className={mono}>
            {formatLocalDate(asText(r.valid_from))} →{' '}
            {r.valid_to ? formatLocalDate(asText(r.valid_to)) : 'sin fin'}
          </span>
        ),
      },
      { header: 'Estado', cell: (r) => activeBadge(r) },
    ],
    fields: [
      { name: 'name', label: 'Nombre', required: true, input: { kind: 'text', maxLength: 120 } },
      {
        name: 'vehicle_type_id',
        label: 'Tipo de camión',
        hint: 'Perfil por defecto de los camiones de este tipo.',
        input: { kind: 'reference', source: 'vehicle_types', emptyLabel: 'Cualquier tipo' },
      },
      {
        name: 'currency',
        label: 'Moneda',
        required: true,
        hint: 'Código ISO de 3 letras.',
        input: {
          kind: 'text',
          uppercase: true,
          pattern: '^[A-Z]{3}$',
          patternMessage: 'Escribe el código ISO de 3 letras, por ejemplo HNL.',
        },
      },
      moneyField('fixed_per_day', 'Costo fijo por día'),
      moneyField('per_km', 'Costo por km'),
      moneyField('per_hour', 'Costo por hora'),
      moneyField('overtime_per_hour', 'Costo por hora extra'),
      moneyField('waiting_per_hour', 'Costo por hora de espera'),
      { name: 'valid_from', label: 'Vigente desde', required: true, input: { kind: 'date' } },
      {
        name: 'valid_to',
        label: 'Vigente hasta',
        hint: 'Vacío: sin fecha de fin.',
        input: { kind: 'date' },
      },
      notes,
    ],
    writeRoles: FLEET_EDITOR_ROLES,
    removal: 'archive',
    deleteRoles: FLEET_EDITOR_ROLES,
    constraints: {
      cost_profiles_validity_check: {
        message: '«Vigente hasta» debe ser igual o posterior a «Vigente desde».',
        field: 'valid_to',
      },
    },
    title: (r) => asText(r.name),
  },
  {
    slug: 'choferes',
    navId: 'choferes',
    table: 'drivers',
    singular: 'chofer',
    plural: 'Choferes',
    newLabel: 'Nuevo chofer',
    description: 'Choferes de la flota propia. Vincula su usuario para que use la app del chofer.',
    select:
      'id, full_name, phone, license_number, license_class, license_expires_on, region_id, default_vehicle_id, profile_id, is_active, notes, archived_at, regions(name), vehicles!drivers_default_vehicle_id_fkey(plate), profiles(email)',
    orderBy: 'full_name',
    searchColumns: ['full_name', 'phone', 'license_number'],
    columns: [
      { header: 'Nombre', cell: (r) => <b>{text(r, 'full_name')}</b> },
      { header: 'Teléfono', cell: (r) => <span className={mono}>{text(r, 'phone')}</span> },
      {
        header: 'Licencia',
        cell: (r) =>
          r.license_class
            ? `${asText(r.license_class)}${r.license_expires_on ? ` · vence ${formatLocalDate(asText(r.license_expires_on))}` : ''}`
            : '—',
      },
      { header: 'Región', cell: (r) => rel(r, 'regions', 'name') ?? '—' },
      { header: 'Camión habitual', cell: (r) => rel(r, 'vehicles', 'plate') ?? '—' },
      { header: 'Usuario', cell: (r) => rel(r, 'profiles', 'email') ?? 'Sin usuario' },
      { header: 'Estado', cell: (r) => activeBadge(r) },
    ],
    fields: [
      {
        name: 'full_name',
        label: 'Nombre completo',
        required: true,
        input: { kind: 'text', maxLength: 120 },
      },
      phone,
      {
        name: 'license_number',
        label: 'Número de licencia',
        input: { kind: 'text', maxLength: 40 },
      },
      { name: 'license_class', label: 'Clase de licencia', input: { kind: 'text', maxLength: 20 } },
      { name: 'license_expires_on', label: 'Vencimiento de la licencia', input: { kind: 'date' } },
      {
        name: 'region_id',
        label: 'Región',
        required: true,
        input: { kind: 'reference', source: 'regions' },
      },
      {
        name: 'default_vehicle_id',
        label: 'Camión habitual',
        input: { kind: 'reference', source: 'vehicles', emptyLabel: 'Sin camión habitual' },
      },
      {
        name: 'profile_id',
        label: 'Usuario de la app',
        hint: 'Invita primero al usuario en Configuración › Usuarios.',
        input: { kind: 'reference', source: 'profiles', emptyLabel: 'Sin usuario' },
      },
      isActive('Chofer activo'),
      notes,
    ],
    writeRoles: FLEET_EDITOR_ROLES,
    removal: 'archive',
    deleteRoles: FLEET_EDITOR_ROLES,
    constraints: {
      drivers_profile_key: {
        message: 'Ese usuario ya está vinculado a otro chofer.',
        field: 'profile_id',
      },
    },
    title: (r) => asText(r.full_name),
  },
  {
    slug: 'ayudantes',
    navId: 'ayudantes',
    table: 'helpers',
    singular: 'ayudante',
    plural: 'Ayudantes',
    newLabel: 'Nuevo ayudante',
    description: 'Ayudantes de carga y descarga.',
    select:
      'id, full_name, phone, region_id, default_vehicle_id, profile_id, is_active, notes, archived_at, regions(name), vehicles!helpers_default_vehicle_id_fkey(plate), profiles(email)',
    orderBy: 'full_name',
    searchColumns: ['full_name', 'phone'],
    columns: [
      { header: 'Nombre', cell: (r) => <b>{text(r, 'full_name')}</b> },
      { header: 'Teléfono', cell: (r) => <span className={mono}>{text(r, 'phone')}</span> },
      { header: 'Región', cell: (r) => rel(r, 'regions', 'name') ?? '—' },
      { header: 'Camión habitual', cell: (r) => rel(r, 'vehicles', 'plate') ?? '—' },
      { header: 'Estado', cell: (r) => activeBadge(r) },
    ],
    fields: [
      {
        name: 'full_name',
        label: 'Nombre completo',
        required: true,
        input: { kind: 'text', maxLength: 120 },
      },
      phone,
      {
        name: 'region_id',
        label: 'Región',
        required: true,
        input: { kind: 'reference', source: 'regions' },
      },
      {
        name: 'default_vehicle_id',
        label: 'Camión habitual',
        input: { kind: 'reference', source: 'vehicles', emptyLabel: 'Sin camión habitual' },
      },
      {
        name: 'profile_id',
        label: 'Usuario de la app',
        input: { kind: 'reference', source: 'profiles', emptyLabel: 'Sin usuario' },
      },
      isActive('Ayudante activo'),
      notes,
    ],
    writeRoles: FLEET_EDITOR_ROLES,
    removal: 'archive',
    deleteRoles: FLEET_EDITOR_ROLES,
    constraints: {
      helpers_profile_key: {
        message: 'Ese usuario ya está vinculado a otro ayudante.',
        field: 'profile_id',
      },
    },
    title: (r) => asText(r.full_name),
  },
  {
    slug: 'turnos',
    navId: 'turnos',
    table: 'shifts',
    singular: 'turno',
    plural: 'Turnos',
    newLabel: 'Nuevo turno',
    description:
      'Horario de un chofer o un camión: semanal (un día de la semana) o para una fecha específica. Sin turno se usa la jornada de Parámetros.',
    select:
      'id, driver_id, vehicle_id, day_of_week, on_date, start_time, end_time, notes, drivers!shifts_driver_id_fkey(full_name), vehicles!shifts_vehicle_id_fkey(plate)',
    orderBy: 'day_of_week',
    searchColumns: [],
    columns: [
      { header: 'Chofer', cell: (r) => rel(r, 'drivers', 'full_name') ?? '—' },
      { header: 'Camión', cell: (r) => rel(r, 'vehicles', 'plate') ?? '—' },
      {
        header: 'Cuándo',
        cell: (r) =>
          r.on_date
            ? formatLocalDate(asText(r.on_date))
            : `Cada ${optionLabel(DAYS_OF_WEEK, r.day_of_week).toLowerCase()}`,
      },
      {
        header: 'Horario',
        cell: (r) => (
          <span className={mono}>
            {asText(r.start_time).slice(0, 5)}–{asText(r.end_time).slice(0, 5)}
          </span>
        ),
      },
    ],
    fields: [
      {
        name: 'driver_id',
        label: 'Chofer',
        input: { kind: 'reference', source: 'drivers', emptyLabel: 'Sin chofer' },
      },
      {
        name: 'vehicle_id',
        label: 'Camión',
        input: { kind: 'reference', source: 'vehicles', emptyLabel: 'Sin camión' },
      },
      {
        name: 'day_of_week',
        label: 'Día de la semana',
        hint: 'Para un turno semanal. Déjalo vacío si es para una fecha.',
        input: { kind: 'enum', options: DAYS_OF_WEEK },
      },
      {
        name: 'on_date',
        label: 'Fecha específica',
        hint: 'Solo si no es semanal.',
        input: { kind: 'date' },
      },
      { name: 'start_time', label: 'Inicio', required: true, input: { kind: 'time' } },
      { name: 'end_time', label: 'Fin', required: true, input: { kind: 'time' } },
      notes,
    ],
    writeRoles: FLEET_EDITOR_ROLES,
    removal: 'delete',
    deleteRoles: FLEET_EDITOR_ROLES,
    constraints: {
      shifts_target_check: { message: 'Elige un chofer, un camión o ambos.', field: 'driver_id' },
      shifts_when_check: {
        message: 'Indica un día de la semana o una fecha específica (solo uno de los dos).',
        field: 'day_of_week',
      },
      shifts_hours_check: {
        message: 'El fin del turno debe ser después del inicio.',
        field: 'end_time',
      },
    },
    prepare: (p) => (p.day_of_week ? { ...p, day_of_week: Number(p.day_of_week) } : p),
    title: () => 'Turno',
  },
  {
    slug: 'productos',
    navId: 'productos',
    table: 'products',
    singular: 'producto',
    plural: 'Productos',
    newLabel: 'Nuevo producto',
    description:
      'Productos de cada empresa con su peso, volumen y manejo. El SKU es el del sistema de la empresa.',
    select:
      'id, organization_id, external_sku, name, category_id, packaging_unit, unit_weight_kg, unit_volume_m3, length_m, width_m, height_m, stackable, max_stack_weight_kg, fragile, requires_cover, units_per_pallet, is_active, archived_at, organizations(trade_name, legal_name), product_categories(name)',
    orderBy: 'external_sku',
    searchColumns: ['external_sku', 'name'],
    searchPlaceholder: 'Buscar por SKU o nombre',
    columns: [
      { header: 'SKU', cell: (r) => <span className={mono}>{text(r, 'external_sku')}</span> },
      { header: 'Nombre', cell: (r) => <b>{text(r, 'name')}</b> },
      { header: 'Empresa', cell: (r) => orgName(r) },
      {
        header: 'Categoría',
        cell: (r) => <Chip>{rel(r, 'product_categories', 'name') ?? '—'}</Chip>,
      },
      { header: 'Peso por unidad', cell: (r) => weight(r, 'unit_weight_kg'), align: 'right' },
      {
        header: 'Volumen por unidad',
        align: 'right',
        cell: (r) =>
          `${Number(r.unit_volume_m3).toLocaleString('es-HN', { maximumFractionDigits: 5 })} m³`,
      },
      { header: 'Estado', cell: (r) => activeBadge(r) },
    ],
    fields: [
      {
        name: 'organization_id',
        label: 'Empresa',
        required: true,
        input: { kind: 'reference', source: 'group_companies' },
      },
      {
        name: 'external_sku',
        label: 'SKU',
        required: true,
        input: { kind: 'text', maxLength: 64 },
      },
      { name: 'name', label: 'Nombre', required: true, input: { kind: 'text', maxLength: 200 } },
      {
        name: 'category_id',
        label: 'Categoría',
        required: true,
        input: { kind: 'reference', source: 'product_categories' },
      },
      {
        name: 'packaging_unit',
        label: 'Unidad de empaque',
        required: true,
        input: { kind: 'text', maxLength: 40 },
        defaultValue: 'unidad',
      },
      {
        name: 'unit_weight_kg',
        label: 'Peso por unidad',
        required: true,
        input: { kind: 'decimal', unit: 'kg', min: 0, exclusiveMin: true, scale: 3 },
      },
      {
        name: 'unit_volume_m3',
        label: 'Volumen por unidad',
        required: true,
        input: { kind: 'decimal', unit: 'm³', min: 0, exclusiveMin: true, scale: 5 },
      },
      {
        name: 'units_per_pallet',
        label: 'Unidades por tarima',
        input: { kind: 'integer', min: 1 },
      },
      meterField('length_m', 'Largo'),
      meterField('width_m', 'Ancho'),
      meterField('height_m', 'Alto'),
      {
        name: 'max_stack_weight_kg',
        label: 'Peso máximo encima',
        input: { kind: 'decimal', unit: 'kg', min: 0, exclusiveMin: true, scale: 2 },
      },
      {
        name: 'stackable',
        label: 'Se puede apilar',
        input: { kind: 'boolean' },
        defaultValue: true,
      },
      { name: 'fragile', label: 'Frágil', input: { kind: 'boolean' } },
      { name: 'requires_cover', label: 'Requiere lona o cubierta', input: { kind: 'boolean' } },
      isActive('Producto activo'),
    ],
    writeRoles: ADMIN,
    removal: 'archive',
    deleteRoles: ADMIN,
    constraints: {
      products_org_sku_key: {
        message: 'Esa empresa ya tiene un producto con ese SKU.',
        field: 'external_sku',
      },
    },
    title: (r) => `${asText(r.external_sku)} · ${asText(r.name)}`,
  },
  {
    slug: 'categorias',
    navId: 'categorias',
    table: 'product_categories',
    singular: 'categoría',
    plural: 'Categorías de producto',
    newLabel: 'Nueva categoría',
    description: 'Agrupan productos para las reglas de compatibilidad de carga.',
    select: 'id, code, name, description, archived_at',
    orderBy: 'name',
    searchColumns: ['code', 'name'],
    columns: [
      { header: 'Nombre', cell: (r) => <b>{text(r, 'name')}</b> },
      { header: 'Código', cell: (r) => <span className={mono}>{text(r, 'code')}</span> },
      { header: 'Descripción', cell: (r) => text(r, 'description') },
      { header: 'Estado', cell: (r) => activeBadge(r, true) },
    ],
    fields: [
      { name: 'name', label: 'Nombre', required: true, input: { kind: 'text', maxLength: 80 } },
      {
        name: 'code',
        label: 'Código',
        required: true,
        hint: 'En minúsculas, por ejemplo mortero o tuberia_pvc.',
        input: {
          kind: 'text',
          lowercase: true,
          pattern: '^[a-z][a-z0-9_]*$',
          patternMessage: 'Usa minúsculas, números y guion bajo; empieza con una letra.',
        },
      },
      { name: 'description', label: 'Descripción', input: { kind: 'textarea' }, wide: true },
    ],
    writeRoles: ADMIN,
    removal: 'archive',
    deleteRoles: ADMIN,
    constraints: {
      product_categories_code_key: {
        message: 'Ya existe una categoría con ese código.',
        field: 'code',
      },
    },
    title: (r) => asText(r.name),
  },
  {
    slug: 'compatibilidad',
    navId: 'compatibilidad',
    table: 'category_compatibility',
    singular: 'regla de compatibilidad',
    plural: 'Compatibilidad de carga',
    newLabel: 'Nueva regla',
    description:
      'Qué categorías pueden viajar juntas en un mismo camión. Sin regla, se consideran compatibles.',
    select:
      'id, category_a_id, category_b_id, level, rule, a:product_categories!category_compatibility_category_a_id_fkey(name), b:product_categories!category_compatibility_category_b_id_fkey(name)',
    orderBy: 'level',
    searchColumns: ['rule'],
    columns: [
      { header: 'Categoría', cell: (r) => <b>{rel(r, 'a', 'name') ?? '—'}</b> },
      { header: 'Con', cell: (r) => <b>{rel(r, 'b', 'name') ?? '—'}</b> },
      {
        header: 'Nivel',
        cell: (r) => (
          <StatusBadge tone={COMPATIBILITY_TONE[asText(r.level)] ?? 'neutral'}>
            {optionLabel(COMPATIBILITY_LEVELS, r.level)}
          </StatusBadge>
        ),
      },
      { header: 'Regla', cell: (r) => text(r, 'rule') },
    ],
    fields: [
      {
        name: 'category_a_id',
        label: 'Categoría',
        required: true,
        input: { kind: 'reference', source: 'product_categories' },
      },
      {
        name: 'category_b_id',
        label: 'Con la categoría',
        required: true,
        input: { kind: 'reference', source: 'product_categories' },
      },
      {
        name: 'level',
        label: 'Nivel',
        required: true,
        input: { kind: 'enum', options: COMPATIBILITY_LEVELS },
      },
      {
        name: 'rule',
        label: 'Regla',
        hint: 'Obligatoria si es «compatible con regla». Ej.: separar con tarimas.',
        input: { kind: 'textarea' },
        wide: true,
      },
    ],
    writeRoles: ADMIN,
    removal: 'delete',
    deleteRoles: ADMIN,
    constraints: {
      category_compatibility_pair_key: {
        message: 'Ya existe una regla para ese par de categorías.',
        field: 'category_b_id',
      },
      category_compatibility_rule_check: {
        message: 'Describe la regla para «compatible con regla».',
        field: 'rule',
      },
    },
    prepare: (p) => {
      const a = asText(p.category_a_id);
      const b = asText(p.category_b_id);
      if (a === b) return { error: 'Elige dos categorías distintas.', field: 'category_b_id' };
      // The table stores each pair once, ordered (category_a_id < category_b_id).
      return a < b ? p : { ...p, category_a_id: b, category_b_id: a };
    },
    title: () => 'Regla de compatibilidad',
  },
];

export function resourceBySlug(slug: string): ResourceDef | undefined {
  return RESOURCES.find((r) => r.slug === slug);
}

export function resourcePath(def: ResourceDef): string {
  return `${ADMIN_PATH}/${def.slug}`;
}

function LocalDateTime({
  value,
  timeZone,
}: {
  value: unknown;
  timeZone: string;
}): React.JSX.Element {
  const date = typeof value === 'string' ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return <>—</>;
  return <span className={mono}>{formatLocalDateTime(date, timeZone)}</span>;
}
