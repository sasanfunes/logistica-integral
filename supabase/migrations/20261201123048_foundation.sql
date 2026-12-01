-- =============================================================================
-- H0 · Foundation
-- Extensions, shared helpers, organization/configuration tables and audit log.
-- SPEC §4.1 (organización y configuración), §7 (parámetros), §11 (seguridad).
--
-- Security model in this migration:
--   * RLS is enabled on every table from the moment it is created.
--   * anon/authenticated get NO table or function privileges here. H1 adds explicit
--     GRANTs plus per-role/per-organization policies. Until then only server-side
--     roles (postgres, service_role) can read or write.
--   * Default privileges are tightened so future tables/functions in `public` are
--     never exposed to anon/authenticated by accident: every grant must be explicit.
-- =============================================================================

create extension if not exists postgis with schema extensions;

-- Internal helpers live in a schema that is never exposed through the Data API.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Future objects created by `postgres` in `public` are not auto-granted to API roles.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Enums
-- -----------------------------------------------------------------------------

-- operator: the transport company itself (Logística Integral, one per country).
-- group_company: companies of the group served in Etapa 1 (Odessa, Global Trade/Construnova).
-- external_client: Etapa 3 (portal for external customers); modelled now, not built.
create type public.organization_type as enum ('operator', 'group_company', 'external_client');

-- Precedence when resolving a parameter: organization > region > country > global.
create type public.setting_scope as enum ('global', 'country', 'region', 'organization');

create type public.setting_value_type as enum (
  'boolean',
  'integer',
  'decimal',
  'percent',      -- number in [0, 100] unless constraints say otherwise
  'duration_s',   -- non-negative integer seconds
  'distance_m',   -- non-negative integer meters
  'time_of_day',  -- "HH:MM" local wall-clock time (zone from the region's country)
  'text',
  'enum'          -- one of constraints.options
);

create type public.audit_action as enum ('insert', 'update', 'delete');

-- -----------------------------------------------------------------------------
-- Generic trigger helpers
-- -----------------------------------------------------------------------------

-- Keeps updated_at current and makes creation metadata immutable.
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  new.created_at := old.created_at;
  new.created_by := old.created_by;
  return new;
end;
$$;

create function private.is_valid_time_zone(p_time_zone text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from pg_catalog.pg_timezone_names where name = p_time_zone);
$$;

-- -----------------------------------------------------------------------------
-- Audit log (append-only). SPEC §4.1 / §11.10.
-- Convention exception: no updated_at (rows are immutable); created_by = actor.
-- -----------------------------------------------------------------------------

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid,                 -- auth.uid() of the actor; null for system/service operations
  actor_role text not null,        -- JWT role (authenticated, service_role) or database role
  table_schema text not null,
  table_name text not null,
  record_id uuid,
  action public.audit_action not null,
  old_data jsonb,
  new_data jsonb,
  changed_columns text[]
);

comment on table public.audit_log is
  'Bitácora de cambios (quién, qué, valor anterior y nuevo). Solo inserción vía triggers.';

create index audit_log_record_idx on public.audit_log (table_name, record_id, created_at desc);
create index audit_log_created_by_idx on public.audit_log (created_by) where created_by is not null;
create index audit_log_created_at_brin on public.audit_log using brin (created_at);

alter table public.audit_log enable row level security;
revoke all on public.audit_log from anon, authenticated;

create function private.prevent_audit_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'La bitácora de auditoría no se puede modificar ni borrar.'
    using errcode = 'insufficient_privilege';
end;
$$;

create trigger audit_log_immutable
  before update or delete on public.audit_log
  for each row execute function private.prevent_audit_mutation();

-- SECURITY DEFINER so any role that may change an audited table can append to the log
-- without having privileges on audit_log itself. Trigger functions cannot be called
-- directly, and EXECUTE is revoked below as defense in depth.
create function private.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb;
  v_new jsonb;
  v_changed text[];
begin
  if tg_op in ('UPDATE', 'DELETE') then
    v_old := to_jsonb(old);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    v_new := to_jsonb(new);
  end if;

  if tg_op = 'UPDATE' then
    select coalesce(array_agg(n.key order by n.key), '{}')
      into v_changed
      from jsonb_each(v_new) as n
     where n.value is distinct from v_old -> n.key
       and n.key <> 'updated_at';
    if cardinality(v_changed) = 0 then
      return null; -- no-op update, nothing to audit
    end if;
  end if;

  insert into public.audit_log (
    created_by, actor_role, table_schema, table_name, record_id, action,
    old_data, new_data, changed_columns
  ) values (
    auth.uid(),
    coalesce(auth.jwt() ->> 'role', session_user::text),
    tg_table_schema,
    tg_table_name,
    coalesce(v_new ->> 'id', v_old ->> 'id')::uuid,
    lower(tg_op)::public.audit_action,
    v_old,
    v_new,
    v_changed
  );
  return null;
end;
$$;

revoke execute on function private.audit_row_change() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- countries — multi-country ready (Honduras active in Etapa 1).
-- -----------------------------------------------------------------------------

create table public.countries (
  id uuid primary key default gen_random_uuid(),
  iso_code text not null unique check (iso_code ~ '^[A-Z]{2}$'),
  name text not null check (length(btrim(name)) > 0),
  currency_code text not null check (currency_code ~ '^[A-Z]{3}$'),
  time_zone text not null,
  default_tax_rate_pct numeric(5, 2) not null default 0
    check (default_tax_rate_pct between 0 and 100),
  document_format jsonb not null default '{}'::jsonb
    check (jsonb_typeof(document_format) = 'object'),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  archived_at timestamptz
);

comment on table public.countries is 'Países: moneda, zona horaria, impuesto por defecto, formato de documentos.';

create function private.validate_country()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_valid_time_zone(new.time_zone) then
    raise exception 'Zona horaria inválida: "%". Use un nombre IANA (ej. America/Tegucigalpa).', new.time_zone
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger countries_validate before insert or update on public.countries
  for each row execute function private.validate_country();
create trigger countries_set_updated_at before update on public.countries
  for each row execute function private.set_updated_at();
create trigger countries_audit after insert or update or delete on public.countries
  for each row execute function private.audit_row_change();

alter table public.countries enable row level security;
revoke all on public.countries from anon, authenticated;

-- -----------------------------------------------------------------------------
-- regions — operating regions inside a country. Never consolidated across regions.
-- -----------------------------------------------------------------------------

create table public.regions (
  id uuid primary key default gen_random_uuid(),
  country_id uuid not null references public.countries (id),
  code text not null check (code ~ '^[A-Z0-9_]{2,16}$'),
  name text not null check (length(btrim(name)) > 0),
  boundary extensions.geography(MultiPolygon, 4326),
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  archived_at timestamptz,
  constraint regions_country_code_key unique (country_id, code)
);

comment on table public.regions is
  'Regiones operativas (ej. Cortés–El Progreso, Roatán). Nunca se consolida carga entre regiones.';
comment on column public.regions.boundary is
  'Límite de la región; un destino debe caer dentro de una región activa (SPEC §5.1).';

create index regions_boundary_gix on public.regions using gist (boundary);

create trigger regions_set_updated_at before update on public.regions
  for each row execute function private.set_updated_at();
create trigger regions_audit after insert or update or delete on public.regions
  for each row execute function private.audit_row_change();

alter table public.regions enable row level security;
revoke all on public.regions from anon, authenticated;

-- -----------------------------------------------------------------------------
-- organizations — operator, group companies and (Etapa 3) external clients.
-- -----------------------------------------------------------------------------

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  type public.organization_type not null,
  country_id uuid not null references public.countries (id),
  legal_name text not null check (length(btrim(legal_name)) > 0),
  trade_name text,
  tax_id text,              -- RTN in Honduras
  fiscal_address text,
  fiscal_data jsonb not null default '{}'::jsonb check (jsonb_typeof(fiscal_data) = 'object'),
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  archived_at timestamptz
);

comment on table public.organizations is
  'Empresas: operador (Logística Integral), empresas del grupo y clientes externos (Etapa 3).';

create index organizations_country_id_idx on public.organizations (country_id);
create unique index organizations_country_tax_id_key
  on public.organizations (country_id, tax_id) where tax_id is not null;

create trigger organizations_set_updated_at before update on public.organizations
  for each row execute function private.set_updated_at();
create trigger organizations_audit after insert or update or delete on public.organizations
  for each row execute function private.audit_row_change();

alter table public.organizations enable row level security;
revoke all on public.organizations from anon, authenticated;

-- -----------------------------------------------------------------------------
-- setting_definitions — catalog of every [CONFIGURABLE] parameter (SPEC §7).
-- Keys are referenced by code; values live in `settings`.
-- -----------------------------------------------------------------------------

create table public.setting_definitions (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$'),
  category text not null check (category ~ '^[a-z][a-z0-9_]*$'),
  value_type public.setting_value_type not null,
  unit text,
  label_es text not null check (length(btrim(label_es)) > 0),
  description_es text not null,
  allowed_scopes public.setting_scope[] not null
    check ('global' = any (allowed_scopes)),
  constraints jsonb not null default '{}'::jsonb check (jsonb_typeof(constraints) = 'object'),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  archived_at timestamptz,
  constraint setting_definitions_enum_options_check check (
    value_type <> 'enum'
    or (jsonb_typeof(constraints -> 'options') = 'array'
        and jsonb_array_length(constraints -> 'options') > 0)
  )
);

comment on table public.setting_definitions is
  'Catálogo de parámetros configurables: tipo, unidad, etiqueta, ámbitos permitidos y límites.';
comment on column public.setting_definitions.allowed_scopes is
  'Ámbitos donde se puede fijar un valor. Siempre incluye global (valor por defecto).';
comment on column public.setting_definitions.constraints is
  'Límites del valor: {"min": n, "max": n} para números, {"options": [...]} para enum.';

create trigger setting_definitions_set_updated_at before update on public.setting_definitions
  for each row execute function private.set_updated_at();
create trigger setting_definitions_audit after insert or update or delete on public.setting_definitions
  for each row execute function private.audit_row_change();

alter table public.setting_definitions enable row level security;
revoke all on public.setting_definitions from anon, authenticated;

-- Returns NULL when the value is valid for the type/constraints, otherwise a Spanish message.
create function private.setting_value_error(
  p_value_type public.setting_value_type,
  p_constraints jsonb,
  p_value jsonb
)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_num numeric;
begin
  case p_value_type
    when 'boolean' then
      if jsonb_typeof(p_value) <> 'boolean' then
        return 'Se esperaba verdadero o falso.';
      end if;
      return null;
    when 'text' then
      if jsonb_typeof(p_value) <> 'string' then
        return 'Se esperaba un texto.';
      end if;
      return null;
    when 'time_of_day' then
      if jsonb_typeof(p_value) <> 'string' or (p_value #>> '{}') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
        return 'Se esperaba una hora en formato HH:MM de 24 horas.';
      end if;
      return null;
    when 'enum' then
      if jsonb_typeof(p_value) <> 'string'
         or not (coalesce(p_constraints -> 'options', '[]'::jsonb) ? (p_value #>> '{}')) then
        return format('Valor no permitido. Opciones: %s.', p_constraints -> 'options');
      end if;
      return null;
    else
      -- numeric types
      if jsonb_typeof(p_value) <> 'number' then
        return 'Se esperaba un número.';
      end if;
      v_num := (p_value #>> '{}')::numeric;
      if p_value_type in ('integer', 'duration_s', 'distance_m') and v_num <> trunc(v_num) then
        return 'Se esperaba un número entero.';
      end if;
      if p_value_type in ('duration_s', 'distance_m') and v_num < 0 then
        return 'El valor no puede ser negativo.';
      end if;
      if p_value_type = 'percent' and not (p_constraints ? 'max') and (v_num < 0 or v_num > 100) then
        return 'El porcentaje debe estar entre 0 y 100.';
      end if;
      if p_constraints ? 'min' and v_num < (p_constraints ->> 'min')::numeric then
        return format('El valor mínimo es %s.', p_constraints ->> 'min');
      end if;
      if p_constraints ? 'max' and v_num > (p_constraints ->> 'max')::numeric then
        return format('El valor máximo es %s.', p_constraints ->> 'max');
      end if;
      return null;
  end case;
end;
$$;

-- -----------------------------------------------------------------------------
-- settings — parameter values by scope. Resolution: organization > region > country > global.
-- -----------------------------------------------------------------------------

create table public.settings (
  id uuid primary key default gen_random_uuid(),
  setting_key text not null references public.setting_definitions (key) on update cascade,
  scope public.setting_scope not null,
  country_id uuid references public.countries (id),
  region_id uuid references public.regions (id),
  organization_id uuid references public.organizations (id),
  value jsonb not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  constraint settings_scope_target_check check (
       (scope = 'global'       and country_id is null     and region_id is null     and organization_id is null)
    or (scope = 'country'      and country_id is not null and region_id is null     and organization_id is null)
    or (scope = 'region'       and region_id is not null  and country_id is null    and organization_id is null)
    or (scope = 'organization' and organization_id is not null and country_id is null and region_id is null)
  ),
  constraint settings_target_key unique nulls not distinct
    (setting_key, scope, country_id, region_id, organization_id)
);

comment on table public.settings is
  'Valores de parámetros por ámbito. Precedencia: empresa > región > país > global.';

create index settings_country_id_idx on public.settings (country_id) where country_id is not null;
create index settings_region_id_idx on public.settings (region_id) where region_id is not null;
create index settings_organization_id_idx on public.settings (organization_id)
  where organization_id is not null;

create function private.validate_setting()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_def public.setting_definitions;
  v_error text;
begin
  select * into v_def from public.setting_definitions where key = new.setting_key;
  if not found then
    raise exception 'Parámetro desconocido: %.', new.setting_key using errcode = 'foreign_key_violation';
  end if;
  if v_def.archived_at is not null then
    raise exception 'El parámetro % está archivado.', new.setting_key using errcode = 'check_violation';
  end if;
  if not (new.scope = any (v_def.allowed_scopes)) then
    raise exception 'El parámetro "%" no admite valores a nivel %.', v_def.label_es, new.scope
      using errcode = 'check_violation';
  end if;
  v_error := private.setting_value_error(v_def.value_type, v_def.constraints, new.value);
  if v_error is not null then
    raise exception 'Valor inválido para "%": %', v_def.label_es, v_error
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger settings_validate before insert or update on public.settings
  for each row execute function private.validate_setting();
create trigger settings_set_updated_at before update on public.settings
  for each row execute function private.set_updated_at();
create trigger settings_audit after insert or update or delete on public.settings
  for each row execute function private.audit_row_change();

alter table public.settings enable row level security;
revoke all on public.settings from anon, authenticated;

-- Resolves the effective value of a parameter for a region and/or organization.
-- SECURITY INVOKER: callers only see what RLS lets them see.
create function public.resolve_setting(
  p_key text,
  p_region_id uuid default null,
  p_organization_id uuid default null
)
returns table (value jsonb, scope public.setting_scope, setting_id uuid)
language sql
stable
security invoker
set search_path = ''
as $$
  with ctx as (
    select coalesce(
      (select r.country_id from public.regions r where r.id = p_region_id),
      (select o.country_id from public.organizations o where o.id = p_organization_id)
    ) as country_id
  )
  select s.value, s.scope, s.id
    from public.settings s
    cross join ctx
   where s.setting_key = p_key
     and (
          (s.scope = 'organization' and s.organization_id = p_organization_id)
       or (s.scope = 'region' and s.region_id = p_region_id)
       or (s.scope = 'country' and s.country_id = ctx.country_id)
       or s.scope = 'global'
     )
   order by case s.scope
              when 'organization' then 1
              when 'region' then 2
              when 'country' then 3
              else 4
            end
   limit 1;
$$;

revoke execute on function public.resolve_setting(text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.resolve_setting(text, uuid, uuid) to service_role;

-- -----------------------------------------------------------------------------
-- Parameter catalog + global defaults (SPEC §7 and other [CONFIGURABLE] items).
-- These are production defaults (editable from the web, every change audited),
-- not test data. Values are meant to be calibrated with pilot data.
-- -----------------------------------------------------------------------------

insert into public.setting_definitions
  (key, category, value_type, unit, label_es, description_es, allowed_scopes, constraints, sort_order)
values
  -- Planeación
  ('planning.cutoff_time', 'planning', 'time_of_day', null,
   'Hora de corte',
   'Hora local en que se dispara la planeación del día operativo siguiente.',
   '{global,country,region}', '{}', 10),
  ('planning.horizon_s', 'planning', 'duration_s', 's',
   'Horizonte de planeación',
   'Entran a la planeación las solicitudes con fecha prometida dentro de este horizonte.',
   '{global,country,region}', '{"min": 3600}', 20),
  ('planning.full_truckload_threshold_pct', 'planning', 'percent', '%',
   'Umbral de camión completo',
   'Una solicitud es candidata a camión completo si usa al menos este porcentaje de algún tipo disponible.',
   '{global,country,region}', '{}', 30),
  ('planning.min_consolidated_utilization_pct', 'planning', 'percent', '%',
   'Utilización mínima para consolidado',
   'Si un consolidado queda por debajo y la fecha lo permite, se propone posponer.',
   '{global,country,region}', '{}', 40),
  ('planning.max_delivery_stops_per_trip', 'planning', 'integer', null,
   'Máximo de entregas por viaje',
   'Número máximo de paradas de entrega por viaje (no cuenta recolecciones).',
   '{global,country,region}', '{"min": 1}', 50),
  ('planning.max_detour_pct', 'planning', 'percent', '%',
   'Desvío máximo por consolidar (%)',
   'Desvío máximo sobre la ruta directa al consolidar. Se aplica el menor entre este y el desvío en distancia.',
   '{global,country,region}', '{}', 60),
  ('planning.max_detour_m', 'planning', 'distance_m', 'm',
   'Desvío máximo por consolidar (distancia)',
   'Desvío máximo en distancia al consolidar. Se aplica el menor entre este y el porcentaje.',
   '{global,country,region}', '{}', 70),
  ('planning.partial_delivery_penalty_trips', 'planning', 'decimal', null,
   'Penalización por entrega parcial',
   'Penalización expresada en viajes adicionales del vehículo más pequeño disponible.',
   '{global,country,region}', '{"min": 0}', 80),

  -- Capacidad
  ('capacity.max_weight_utilization_pct', 'capacity', 'percent', '%',
   'Utilización máxima de peso',
   'Límite duro: ningún viaje puede cargar más de este porcentaje de la capacidad de peso del vehículo.',
   '{global,country,region}', '{"min": 1, "max": 100}', 10),
  ('capacity.max_volume_utilization_pct', 'capacity', 'percent', '%',
   'Utilización máxima de volumen',
   'Límite duro: ningún viaje puede cargar más de este porcentaje del volumen del vehículo.',
   '{global,country,region}', '{"min": 1, "max": 100}', 20),

  -- Jornada
  ('shift.start_time', 'shift', 'time_of_day', null,
   'Inicio de jornada', 'Hora local de inicio de la jornada por defecto.',
   '{global,country,region}', '{}', 10),
  ('shift.end_time', 'shift', 'time_of_day', null,
   'Fin de jornada', 'Hora local de fin de la jornada por defecto.',
   '{global,country,region}', '{}', 20),
  ('shift.lunch_duration_s', 'shift', 'duration_s', 's',
   'Duración de la comida', 'Tiempo de comida dentro de la jornada.',
   '{global,country,region}', '{}', 30),
  ('shift.lunch_window_start', 'shift', 'time_of_day', null,
   'Comida: inicio de la ventana', 'La comida es flexible y debe iniciar dentro de esta ventana.',
   '{global,country,region}', '{}', 40),
  ('shift.lunch_window_end', 'shift', 'time_of_day', null,
   'Comida: fin de la ventana', 'La comida es flexible y debe terminar dentro de esta ventana.',
   '{global,country,region}', '{}', 50),
  ('shift.max_overtime_s', 'shift', 'duration_s', 's',
   'Horas extra máximas por día', 'Horas extra permitidas por día, con penalización alta.',
   '{global,country,region}', '{}', 60),

  -- Tiempos de servicio
  ('service.loading_manual_s', 'service', 'duration_s', 's',
   'Tiempo de carga en origen (manual)', 'Tiempo de carga en origen sin montacargas.',
   '{global,country,region}', '{}', 10),
  ('service.loading_forklift_s', 'service', 'duration_s', 's',
   'Tiempo de carga en origen (montacargas)', 'Tiempo de carga en origen con montacargas.',
   '{global,country,region}', '{}', 20),
  ('service.unloading_fixed_s', 'service', 'duration_s', 's',
   'Descarga: tiempo fijo', 'Tiempo fijo por parada de entrega.',
   '{global,country,region}', '{}', 30),
  ('service.unloading_manual_per_tonne_s', 'service', 'duration_s', 's',
   'Descarga manual por tonelada', 'Tiempo adicional por tonelada cuando la descarga es manual.',
   '{global,country,region}', '{}', 40),
  ('service.unloading_forklift_per_tonne_s', 'service', 'duration_s', 's',
   'Descarga con montacargas por tonelada', 'Tiempo adicional por tonelada cuando el destino tiene montacargas.',
   '{global,country,region}', '{}', 50),

  -- Motor de optimización
  ('solver.engine', 'solver', 'enum', null,
   'Motor de optimización', 'Motor activo para resolver la planeación.',
   '{global,country,region}',
   '{"options": ["google_route_optimization", "here_tour_planning", "ortools"]}', 10),
  ('solver.fallback_engine', 'solver', 'enum', null,
   'Motor alternativo', 'Motor a usar si el principal falla o excede el tiempo (none = sin alternativo).',
   '{global,country,region}',
   '{"options": ["none", "google_route_optimization", "here_tour_planning", "ortools"]}', 20),
  ('solver.timeout_daily_s', 'solver', 'duration_s', 's',
   'Tiempo máximo del motor (plan diario)', 'Tiempo máximo de respuesta del motor en la planeación diaria.',
   '{global,country,region}', '{"min": 1}', 30),
  ('solver.timeout_replan_s', 'solver', 'duration_s', 's',
   'Tiempo máximo del motor (replanificación)', 'Tiempo máximo de respuesta del motor al replanificar.',
   '{global,country,region}', '{"min": 1}', 40),
  ('replan.option_count', 'replan', 'integer', null,
   'Opciones de replanificación', 'Número de opciones presentadas al gerente en cada replanificación.',
   '{global,country,region}', '{"min": 3}', 10),

  -- Ruteo
  ('routing.matrix_cache_ttl_s', 'routing', 'duration_s', 's',
   'Vigencia de caché de matriz', 'Tiempo de vigencia de la matriz de tiempos y distancias en caché.',
   '{global,country,region}', '{}', 10),

  -- Ejecución
  ('execution.location_interval_s', 'execution', 'duration_s', 's',
   'Frecuencia de ubicación', 'Intervalo de envío de ubicación mientras hay viaje activo.',
   '{global,country,region}', '{"min": 5}', 10),
  ('execution.delay_alert_threshold_s', 'execution', 'duration_s', 's',
   'Umbral de alerta de retraso', 'Retraso sobre la ETA que genera alerta.',
   '{global,country,region}', '{}', 20),
  ('execution.pod_min_photos', 'execution', 'integer', null,
   'Fotos mínimas en prueba de entrega', 'Número mínimo de fotos obligatorias en cada prueba de entrega.',
   '{global,country,region,organization}', '{"min": 1}', 30),

  -- Retención de datos
  ('retention.location_pings_s', 'retention', 'duration_s', 's',
   'Retención de ubicaciones', 'Tiempo que se conservan las ubicaciones periódicas de los camiones.',
   '{global,country}', '{}', 10),

  -- Avisos
  ('notifications.eta_window_s', 'notifications', 'duration_s', 's',
   'Ventana estimada comunicada (±)', 'Margen alrededor de la ETA que se comunica al receptor.',
   '{global,country,region}', '{}', 10),
  ('notifications.tracking_link_ttl_after_delivery_s', 'notifications', 'duration_s', 's',
   'Vigencia del enlace de seguimiento', 'Tiempo que el enlace de seguimiento sigue activo después de la entrega.',
   '{global,country}', '{}', 20),
  ('notifications.include_pod_link', 'notifications', 'boolean', null,
   'Incluir prueba de entrega en aviso', 'Si la empresa lo habilita, el aviso de entregado incluye el enlace a la prueba de entrega.',
   '{global,organization}', '{}', 30),

  -- Costos
  ('costs.actual_deviation_alert_pct', 'costs', 'percent', '%',
   'Umbral de desviación de costo real', 'Diferencia entre costo real y estimado (±) que genera alerta.',
   '{global,country,region}', '{}', 10),

  -- Precios
  ('pricing.min_margin_pct', 'pricing', 'percent', '%',
   'Margen mínimo', 'Margen mínimo sobre el costo asignado (pendiente de validar con el contador).',
   '{global,country,organization}', '{"min": 0, "max": 1000}', 10),
  ('pricing.cost_share_capacity_weight_pct', 'pricing', 'percent', '%',
   'Peso de la capacidad en el reparto de costo',
   'Ponderación de la participación por capacidad en viajes consolidados; el resto se asigna por desvío.',
   '{global,country}', '{}', 20),

  -- Facturación
  ('billing.pre_invoice_period', 'billing', 'enum', null,
   'Periodicidad de prefactura', 'Prefactura por flete o consolidada mensual.',
   '{global,organization}', '{"options": ["per_freight", "monthly"]}', 10);

insert into public.settings (setting_key, scope, value, notes)
values
  ('planning.cutoff_time',                      'global', '"16:00"',  'SPEC §7'),
  ('planning.horizon_s',                        'global', '172800',   'SPEC §7: 48 h'),
  ('planning.full_truckload_threshold_pct',     'global', '80',       'SPEC §7'),
  ('planning.min_consolidated_utilization_pct', 'global', '50',       'SPEC §7'),
  ('planning.max_delivery_stops_per_trip',      'global', '4',        'SPEC §7'),
  ('planning.max_detour_pct',                   'global', '25',       'SPEC §7'),
  ('planning.max_detour_m',                     'global', '15000',    'SPEC §7: 15 km'),
  ('planning.partial_delivery_penalty_trips',   'global', '1',        'SPEC §7'),
  ('capacity.max_weight_utilization_pct',       'global', '95',       'SPEC §7 (límite duro, confirmado)'),
  ('capacity.max_volume_utilization_pct',       'global', '90',       'SPEC §7 (límite duro, confirmado)'),
  ('shift.start_time',                          'global', '"08:00"',  'SPEC §7'),
  ('shift.end_time',                            'global', '"17:00"',  'SPEC §7'),
  ('shift.lunch_duration_s',                    'global', '3600',     'SPEC §7: 60 min'),
  ('shift.lunch_window_start',                  'global', '"08:00"',  'Comida flexible; ventana = jornada completa hasta definir una real'),
  ('shift.lunch_window_end',                    'global', '"17:00"',  'Comida flexible; ventana = jornada completa hasta definir una real'),
  ('shift.max_overtime_s',                      'global', '5400',     'SPEC §7: 1.5 h'),
  ('service.loading_manual_s',                  'global', '2700',     'SPEC §7: 45 min'),
  ('service.loading_forklift_s',                'global', '1200',     'SPEC §7: 20 min'),
  ('service.unloading_fixed_s',                 'global', '900',      'SPEC §7: 15 min'),
  ('service.unloading_manual_per_tonne_s',      'global', '720',      'SPEC §7: 12 min/t'),
  ('service.unloading_forklift_per_tonne_s',    'global', '240',      'SPEC §7: 4 min/t'),
  ('solver.engine',                             'global', '"google_route_optimization"', 'SPEC §6.1 (se confirma en H0b)'),
  ('solver.fallback_engine',                    'global', '"none"',   'Sin alternativo hasta H0b/H5'),
  ('solver.timeout_daily_s',                    'global', '60',       'SPEC §7'),
  ('solver.timeout_replan_s',                   'global', '20',       'SPEC §7'),
  ('replan.option_count',                       'global', '3',        'SPEC §7'),
  ('routing.matrix_cache_ttl_s',                'global', '2592000',  'SPEC §3.3: 30 días'),
  ('execution.location_interval_s',             'global', '60',       'SPEC §7'),
  ('execution.delay_alert_threshold_s',         'global', '1800',     'SPEC §7: 30 min'),
  ('execution.pod_min_photos',                  'global', '1',        'SPEC §4.7'),
  ('retention.location_pings_s',                'global', '7776000',  'SPEC §4.7: 90 días'),
  ('notifications.eta_window_s',                'global', '3600',     'SPEC §7: ±60 min'),
  ('notifications.tracking_link_ttl_after_delivery_s', 'global', '259200', 'SPEC §5.6: 72 h'),
  ('notifications.include_pod_link',            'global', 'false',    'SPEC §5.6: solo si la empresa lo habilita'),
  ('costs.actual_deviation_alert_pct',          'global', '15',       'SPEC §7'),
  ('pricing.min_margin_pct',                    'global', '10',       'SPEC §7 (pendiente de validar con el contador)'),
  ('pricing.cost_share_capacity_weight_pct',    'global', '80',       'SPEC §6.8: 80 % capacidad / 20 % desvío'),
  ('billing.pre_invoice_period',                'global', '"monthly"', 'SPEC §5.7');
