-- =============================================================================
-- H1 · Catalogs: sites, fleet, cost profiles, personnel, shifts, products
-- SPEC §4.2 (sites), §4.3 (flota y personal), §4.4 (productos y compatibilidad),
-- §4.8 (cost_profiles), §4.10 (carriers: Etapa 2, model only).
-- Fleet is open: adding a truck or trailer type is a row in vehicle_types (no code).
-- =============================================================================

create type public.site_kind as enum ('factory', 'branch', 'cedis', 'yard');
create type public.vehicle_status as enum ('available', 'maintenance', 'out_of_service');
create type public.vehicle_owner_type as enum ('own', 'partner');
create type public.availability_reason as enum ('maintenance', 'breakdown', 'other');
create type public.compatibility_level as enum ('compatible', 'compatible_with_rule', 'incompatible');

-- -----------------------------------------------------------------------------
-- carriers (Etapa 2: allied carriers). Model only; no UI in Etapa 1.
-- -----------------------------------------------------------------------------

create table public.carriers (
  id uuid primary key default gen_random_uuid(),
  country_id uuid not null references public.countries (id),
  legal_name text not null check (length(btrim(legal_name)) > 0),
  trade_name text,
  tax_id text,
  contact_name text,
  contact_phone text,
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  archived_at timestamptz
);
comment on table public.carriers is 'Transportistas aliados (Etapa 2). Solo modelo de datos en Etapa 1.';
create index carriers_country_id_idx on public.carriers (country_id);

-- -----------------------------------------------------------------------------
-- sites — origins and bases (factory, branch, CEDIS, yard)
-- -----------------------------------------------------------------------------

create table public.sites (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations (id),
  region_id uuid not null references public.regions (id),
  kind public.site_kind not null,
  code text not null check (code ~ '^[A-Z0-9_-]{2,20}$'),
  name text not null check (length(btrim(name)) > 0),
  address text,
  point extensions.geography(Point, 4326) not null,
  lat double precision generated always as (extensions.st_y(point::extensions.geometry)) stored,
  lng double precision generated always as (extensions.st_x(point::extensions.geometry)) stored,
  has_forklift boolean not null default false,
  loading_days smallint[] not null default '{1,2,3,4,5,6}'
    check (cardinality(loading_days) > 0 and loading_days <@ '{1,2,3,4,5,6,7}'::smallint[]),
  loading_start time not null,
  loading_end time not null,
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  archived_at timestamptz,
  constraint sites_loading_hours_check check (loading_end > loading_start),
  constraint sites_code_key unique (code)
);
comment on table public.sites is
  'Orígenes y bases (fábrica, sucursal, CEDIS, patio). Un sitio inactivo no entra a la planeación.';
comment on column public.sites.organization_id is 'Empresa dueña de la mercadería del sitio (nulo si es del operador).';
comment on column public.sites.loading_days is 'Días de carga, ISO (1 = lunes … 7 = domingo).';

create index sites_organization_id_idx on public.sites (organization_id) where organization_id is not null;
create index sites_region_id_idx on public.sites (region_id);
create index sites_point_gix on public.sites using gist (point);

-- The region comes from the point: it must fall inside an active region (SPEC §5.1).
create function private.assign_site_region()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_region uuid;
begin
  select r.id into v_region
    from public.regions r
   where r.is_active and r.archived_at is null and r.boundary is not null
     and extensions.st_covers(r.boundary, new.point)
   order by extensions.st_area(r.boundary)
   limit 1;
  if v_region is null then
    raise exception 'La ubicación del sitio no está dentro de ninguna región activa. Revisa la latitud y la longitud.'
      using errcode = 'check_violation';
  end if;
  new.region_id := v_region;
  return new;
end;
$$;
revoke execute on function private.assign_site_region() from public, anon, authenticated;

-- region_id is filled by the trigger, so the NOT NULL check must run after it.
create trigger sites_assign_region before insert or update on public.sites
  for each row execute function private.assign_site_region();

-- -----------------------------------------------------------------------------
-- vehicle_types — open catalog (trucks, trailers…). Units: kg, m³, m.
-- -----------------------------------------------------------------------------

create table public.vehicle_types (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) > 0),
  body_type text not null check (body_type ~ '^[a-z][a-z0-9_]*$'),
  payload_kg numeric(12, 2) not null check (payload_kg > 0),
  volume_m3 numeric(10, 3) not null check (volume_m3 > 0),
  bed_length_m numeric(8, 3) check (bed_length_m > 0),
  bed_width_m numeric(8, 3) check (bed_width_m > 0),
  max_load_height_m numeric(8, 3) check (max_load_height_m > 0),
  overall_length_m numeric(8, 3) not null check (overall_length_m > 0),
  width_m numeric(8, 3) not null check (width_m > 0),
  height_m numeric(8, 3) not null check (height_m > 0),
  gross_weight_kg numeric(12, 2) not null check (gross_weight_kg > 0),
  axle_count smallint not null check (axle_count between 1 and 12),
  is_articulated boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  archived_at timestamptz,
  constraint vehicle_types_name_key unique (name),
  constraint vehicle_types_payload_vs_gross check (payload_kg < gross_weight_kg)
);
comment on table public.vehicle_types is
  'Catálogo abierto de tipos de camión o rastra. Agregar un tipo es solo un registro.';
comment on column public.vehicle_types.body_type is 'Carrocería: flatbed, dry_box, dump, tractor_trailer… (texto abierto).';

-- -----------------------------------------------------------------------------
-- cost_profiles — per vehicle type or vehicle, with validity (history). SPEC §4.8.
-- -----------------------------------------------------------------------------

create table public.cost_profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) > 0),
  vehicle_type_id uuid references public.vehicle_types (id),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  fixed_per_day numeric(14, 2) not null check (fixed_per_day >= 0),
  per_km numeric(14, 2) not null check (per_km >= 0),
  per_hour numeric(14, 2) not null default 0 check (per_hour >= 0),
  overtime_per_hour numeric(14, 2) not null default 0 check (overtime_per_hour >= 0),
  waiting_per_hour numeric(14, 2) not null default 0 check (waiting_per_hour >= 0),
  components jsonb not null default '{}'::jsonb check (jsonb_typeof(components) = 'object'),
  valid_from date not null,
  valid_to date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  archived_at timestamptz,
  constraint cost_profiles_validity_check check (valid_to is null or valid_to >= valid_from)
);
comment on table public.cost_profiles is
  'Costos para el motor: fijo diario, por km, por hora, horas extra y espera. Con vigencia.';
comment on column public.cost_profiles.components is
  'Desglose que explica el costo (sueldos, depreciación, seguro, combustible, llantas…).';
create index cost_profiles_vehicle_type_id_idx on public.cost_profiles (vehicle_type_id)
  where vehicle_type_id is not null;

-- -----------------------------------------------------------------------------
-- vehicles
-- -----------------------------------------------------------------------------

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  plate text not null check (plate ~ '^[A-Z0-9-]{3,15}$'),
  vehicle_type_id uuid not null references public.vehicle_types (id),
  region_id uuid not null references public.regions (id),
  home_site_id uuid not null references public.sites (id),
  status public.vehicle_status not null default 'available',
  cost_profile_id uuid references public.cost_profiles (id),
  owner_type public.vehicle_owner_type not null default 'own',
  carrier_id uuid references public.carriers (id),
  gps_device_id text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  archived_at timestamptz,
  constraint vehicles_plate_key unique (plate),
  constraint vehicles_owner_check check ((owner_type = 'partner') = (carrier_id is not null))
);
comment on table public.vehicles is 'Camiones y rastras. owner_type = partner se usa en Etapa 2.';
create index vehicles_vehicle_type_id_idx on public.vehicles (vehicle_type_id);
create index vehicles_region_id_idx on public.vehicles (region_id);
create index vehicles_home_site_id_idx on public.vehicles (home_site_id);
create index vehicles_cost_profile_id_idx on public.vehicles (cost_profile_id) where cost_profile_id is not null;
create index vehicles_carrier_id_idx on public.vehicles (carrier_id) where carrier_id is not null;

create table public.vehicle_availability (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason public.availability_reason not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  constraint vehicle_availability_range_check check (ends_at > starts_at)
);
comment on table public.vehicle_availability is 'Bloqueos del camión por mantenimiento o fallas.';
create index vehicle_availability_vehicle_idx on public.vehicle_availability (vehicle_id, starts_at);

-- -----------------------------------------------------------------------------
-- site_loading_times — optional loading-time overrides (SPEC §4.2 "tiempo de carga por tipo de
-- equipo", meaning pending). Default: settings service.loading_* by forklift; a row with
-- vehicle_type_id null overrides for the whole site, a row with a type overrides that type.
-- -----------------------------------------------------------------------------

create table public.site_loading_times (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites (id) on delete cascade,
  vehicle_type_id uuid references public.vehicle_types (id),
  loading_time_s integer not null check (loading_time_s > 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  constraint site_loading_times_key unique nulls not distinct (site_id, vehicle_type_id)
);
comment on table public.site_loading_times is
  'Tiempo de carga propio de un sitio (general o por tipo de vehículo). Sin fila: se usa el parámetro.';
create index site_loading_times_vehicle_type_idx on public.site_loading_times (vehicle_type_id)
  where vehicle_type_id is not null;

-- -----------------------------------------------------------------------------
-- personnel
-- -----------------------------------------------------------------------------

create table public.drivers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles (id),
  full_name text not null check (length(btrim(full_name)) > 0),
  phone text check (phone is null or phone ~ '^\+?[0-9 ()-]{7,20}$'),
  license_number text,
  license_class text,
  license_expires_on date,
  default_vehicle_id uuid references public.vehicles (id),
  region_id uuid not null references public.regions (id),
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  archived_at timestamptz,
  constraint drivers_profile_key unique (profile_id)
);
comment on table public.drivers is 'Choferes. profile_id enlaza al usuario de la app (H7).';
create index drivers_default_vehicle_idx on public.drivers (default_vehicle_id) where default_vehicle_id is not null;
create index drivers_region_id_idx on public.drivers (region_id);

create table public.helpers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles (id),
  full_name text not null check (length(btrim(full_name)) > 0),
  phone text check (phone is null or phone ~ '^\+?[0-9 ()-]{7,20}$'),
  default_vehicle_id uuid references public.vehicles (id),
  region_id uuid not null references public.regions (id),
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  archived_at timestamptz,
  constraint helpers_profile_key unique (profile_id)
);
comment on table public.helpers is 'Ayudantes de carga y descarga.';
create index helpers_default_vehicle_idx on public.helpers (default_vehicle_id) where default_vehicle_id is not null;
create index helpers_region_id_idx on public.helpers (region_id);

-- Weekly schedule (day_of_week) or a specific date (on_date) for a driver and/or vehicle.
create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid references public.drivers (id) on delete cascade,
  vehicle_id uuid references public.vehicles (id) on delete cascade,
  day_of_week smallint check (day_of_week between 1 and 7),
  on_date date,
  start_time time not null,
  end_time time not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  constraint shifts_target_check check (num_nonnulls(driver_id, vehicle_id) >= 1),
  constraint shifts_when_check check (num_nonnulls(day_of_week, on_date) = 1),
  constraint shifts_hours_check check (end_time > start_time)
);
comment on table public.shifts is
  'Turnos por chofer y/o camión: semanales (día de la semana) o de una fecha. Sin turno: jornada por defecto.';
create index shifts_driver_idx on public.shifts (driver_id) where driver_id is not null;
create index shifts_vehicle_idx on public.shifts (vehicle_id) where vehicle_id is not null;

-- -----------------------------------------------------------------------------
-- products and compatibility
-- -----------------------------------------------------------------------------

create table public.product_categories (
  id uuid primary key default gen_random_uuid(),
  code text not null check (code ~ '^[a-z][a-z0-9_]*$'),
  name text not null check (length(btrim(name)) > 0),
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  archived_at timestamptz,
  constraint product_categories_code_key unique (code)
);
comment on table public.product_categories is 'Familias de producto (morteros, porcelanato, paneles, PVC…).';

-- Pairs are stored once (category_a_id < category_b_id). Missing pair = compatible.
create table public.category_compatibility (
  id uuid primary key default gen_random_uuid(),
  category_a_id uuid not null references public.product_categories (id),
  category_b_id uuid not null references public.product_categories (id),
  level public.compatibility_level not null,
  rule text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  constraint category_compatibility_order_check check (category_a_id < category_b_id),
  constraint category_compatibility_rule_check check (
    level <> 'compatible_with_rule' or length(btrim(coalesce(rule, ''))) > 0
  ),
  constraint category_compatibility_pair_key unique (category_a_id, category_b_id)
);
comment on table public.category_compatibility is
  'Compatibilidad entre categorías. Un par sin fila se considera compatible.';
create index category_compatibility_b_idx on public.category_compatibility (category_b_id);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id),
  external_sku text not null check (length(btrim(external_sku)) > 0),
  name text not null check (length(btrim(name)) > 0),
  category_id uuid not null references public.product_categories (id),
  packaging_unit text not null default 'unidad',
  unit_weight_kg numeric(12, 3) not null check (unit_weight_kg > 0),
  unit_volume_m3 numeric(12, 5) not null check (unit_volume_m3 > 0),
  length_m numeric(8, 3) check (length_m > 0),
  width_m numeric(8, 3) check (width_m > 0),
  height_m numeric(8, 3) check (height_m > 0),
  stackable boolean not null default true,
  max_stack_weight_kg numeric(12, 2) check (max_stack_weight_kg > 0),
  fragile boolean not null default false,
  requires_cover boolean not null default false,
  units_per_pallet integer check (units_per_pallet > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  archived_at timestamptz,
  constraint products_org_sku_key unique (organization_id, external_sku)
);
comment on table public.products is
  'Productos sincronizados del sistema de cada empresa (peso, volumen, medidas, manejo).';
create index products_category_id_idx on public.products (category_id);

-- -----------------------------------------------------------------------------
-- updated_at + audit triggers, RLS on
-- -----------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'carriers', 'sites', 'vehicle_types', 'cost_profiles', 'vehicles', 'vehicle_availability',
    'site_loading_times', 'drivers', 'helpers', 'shifts', 'product_categories',
    'category_compatibility', 'products'
  ] loop
    execute format('create trigger %I before update on public.%I for each row execute function private.set_updated_at()', t || '_set_updated_at', t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function private.audit_row_change()', t || '_audit', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end
$$;

-- -----------------------------------------------------------------------------
-- Grants and policies (SPEC §9 module/role table)
--   staff read: admin, logistics_manager, planner
--   write fleet / personnel / network / costs: admin, logistics_manager
--   write products / categories / compatibility / carriers: admin
--   company_viewer: own organization's sites and products, categories
--   hard delete: admin (catalog rows are archived with archived_at)
-- -----------------------------------------------------------------------------

-- carriers: admin only (Etapa 2)
grant select, insert, update, delete on public.carriers to authenticated;
create policy carriers_admin_all on public.carriers for all to authenticated
  using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));

-- sites
grant select, insert, update, delete on public.sites to authenticated;
create policy sites_select on public.sites for select to authenticated
  using ((select private.is_staff()) or organization_id in (select private.viewer_organization_ids()));
create policy sites_insert on public.sites for insert to authenticated
  with check ((select private.has_any_role('{admin,logistics_manager}'::public.app_role[])));
create policy sites_update on public.sites for update to authenticated
  using ((select private.has_any_role('{admin,logistics_manager}'::public.app_role[])))
  with check ((select private.has_any_role('{admin,logistics_manager}'::public.app_role[])));
create policy sites_delete on public.sites for delete to authenticated
  using ((select private.has_role('admin')));

-- staff-read / manager-write catalogs
do $$
declare
  t text;
  manager_deletes boolean;
begin
  foreach t in array array['vehicle_types', 'vehicles', 'vehicle_availability', 'site_loading_times',
                           'drivers', 'helpers', 'shifts'] loop
    manager_deletes := t in ('vehicle_availability', 'site_loading_times', 'shifts');
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    -- drivers/helpers also read their own row (app, H7): one combined SELECT policy.
    execute format('create policy %I on public.%I for select to authenticated using (%s)', t || '_select', t,
                   case when t in ('drivers', 'helpers')
                        then '(select private.is_staff()) or profile_id = (select auth.uid())'
                        else '(select private.is_staff())' end);
    execute format($p$create policy %I on public.%I for insert to authenticated
                     with check ((select private.has_any_role('{admin,logistics_manager}'::public.app_role[])))$p$, t || '_insert', t);
    execute format($p$create policy %I on public.%I for update to authenticated
                     using ((select private.has_any_role('{admin,logistics_manager}'::public.app_role[])))
                     with check ((select private.has_any_role('{admin,logistics_manager}'::public.app_role[])))$p$, t || '_update', t);
    execute format($p$create policy %I on public.%I for delete to authenticated using (%s)$p$, t || '_delete', t,
                   case when manager_deletes
                        then $c$(select private.has_any_role('{admin,logistics_manager}'::public.app_role[]))$c$
                        else $c$(select private.has_role('admin'))$c$ end);
  end loop;
end
$$;

-- cost_profiles: costs are visible only to admin and logistics manager (SPEC §9)
grant select, insert, update, delete on public.cost_profiles to authenticated;
create policy cost_profiles_select on public.cost_profiles for select to authenticated
  using ((select private.has_any_role('{admin,logistics_manager}'::public.app_role[])));
create policy cost_profiles_insert on public.cost_profiles for insert to authenticated
  with check ((select private.has_any_role('{admin,logistics_manager}'::public.app_role[])));
create policy cost_profiles_update on public.cost_profiles for update to authenticated
  using ((select private.has_any_role('{admin,logistics_manager}'::public.app_role[])))
  with check ((select private.has_any_role('{admin,logistics_manager}'::public.app_role[])));
create policy cost_profiles_delete on public.cost_profiles for delete to authenticated
  using ((select private.has_role('admin')));

-- product catalog: admin writes; staff reads; company viewers read categories and own products
grant select, insert, update, delete on public.product_categories, public.category_compatibility,
  public.products to authenticated;

create policy product_categories_select on public.product_categories for select to authenticated
  using ((select private.is_staff()) or exists (select 1 from private.viewer_organization_ids()));
create policy category_compatibility_select on public.category_compatibility for select to authenticated
  using ((select private.is_staff()));
create policy products_select on public.products for select to authenticated
  using ((select private.is_staff()) or organization_id in (select private.viewer_organization_ids()));

do $$
declare
  t text;
begin
  foreach t in array array['product_categories', 'category_compatibility', 'products'] loop
    execute format($p$create policy %I on public.%I for insert to authenticated
                     with check ((select private.has_role('admin')))$p$, t || '_insert', t);
    execute format($p$create policy %I on public.%I for update to authenticated
                     using ((select private.has_role('admin'))) with check ((select private.has_role('admin')))$p$, t || '_update', t);
    execute format($p$create policy %I on public.%I for delete to authenticated
                     using ((select private.has_role('admin')))$p$, t || '_delete', t);
  end loop;
end
$$;
