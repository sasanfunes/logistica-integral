-- H1 acceptance: RLS by role and by organization on catalogs (SPEC §11.1).
-- Each role tries to read and write what it should and should NOT reach.
-- Uses the dev seed catalogs: 3 sites (Odessa, Construnova, CEDIS), 8 vehicles,
-- 4 cost profiles, 5 categories, 6 products (3 Odessa, 3 Construnova).
begin;
create extension if not exists pgtap with schema extensions;
\ir _helpers.psql

select plan(52);

\set odessa '00000000-0000-4000-8000-000000000202'
\set cnv '00000000-0000-4000-8000-000000000203'
\set cat_mortero '00000000-0000-4000-8000-000000000601'

select tests.create_user('admin@t.hn', '{admin}') as admin \gset
select tests.create_user('gerente@t.hn', '{logistics_manager}') as manager \gset
select tests.create_user('plan@t.hn', '{planner}') as planner \gset
select tests.create_user('odessa@t.hn', '{company_viewer}', :'odessa') as v_odessa \gset
select tests.create_user('cnv@t.hn', '{company_viewer}', :'cnv') as v_cnv \gset
select tests.create_user('chofer@t.hn', '{driver}') as driver \gset
select tests.create_user('inactivo@t.hn', '{admin}', null, false) as inactive \gset
select tests.create_user('multi@t.hn', '{planner,company_viewer}', :'odessa') as multi \gset

insert into public.drivers (profile_id, full_name, region_id)
values (:'driver', 'Chofer de prueba', '00000000-0000-4000-8000-000000000101'),
       (null, 'Otro chofer', '00000000-0000-4000-8000-000000000101');

-- Baselines read with full rights, so the checks hold on any dev database (seed + local edits).
select count(*) as n_vehicles from public.vehicles \gset
select count(*) as n_sites from public.sites \gset
select count(*) as n_products from public.products \gset
select count(*) as n_drivers from public.drivers \gset
select count(*) as n_costs from public.cost_profiles \gset
select count(*) as n_categories from public.product_categories \gset
select count(*) as n_odessa from public.products where organization_id = :'odessa' \gset
select count(*) as n_cnv from public.products where organization_id = :'cnv' \gset
select array_agg(code::text order by code) as odessa_sites from public.sites where organization_id = :'odessa' \gset

-- ================= planner: reads catalogs, writes nothing, no costs =================
select tests.authenticate_as(:'planner');
select is((select count(*)::int from public.vehicles), :n_vehicles, 'planner reads vehicles');
select is((select count(*)::int from public.sites), :n_sites, 'planner reads sites');
select is((select count(*)::int from public.products), :n_products, 'planner reads every product');
select is((select count(*)::int from public.drivers), :n_drivers, 'planner reads drivers');
select is((select count(*)::int from public.cost_profiles), 0, 'planner does NOT see cost profiles');
select throws_ok(
  $$ insert into public.vehicle_types (name, body_type, payload_kg, volume_m3, overall_length_m, width_m, height_m, gross_weight_kg, axle_count)
     values ('Rastra intrusa', 'tractor_trailer', 30000, 80, 18, 2.6, 4, 48000, 5) $$,
  '42501', null, 'planner cannot create vehicle types');
update public.vehicles set status = 'maintenance' where plate = 'PRUEBA-12A';
select tests.reset_auth();
select is((select status::text from public.vehicles where plate = 'PRUEBA-12A'), 'available', 'planner UPDATE of vehicles changes nothing');

-- ================= logistics manager: fleet, personnel, sites, costs =================
select tests.authenticate_as(:'manager');
select lives_ok(
  $$ insert into public.vehicle_types (name, body_type, payload_kg, volume_m3, overall_length_m, width_m, height_m, gross_weight_kg, axle_count, is_articulated)
     values ('Rastra 30 t', 'tractor_trailer', 30000, 80, 18, 2.6, 4, 48000, 5, true) $$,
  'manager adds a trailer type as a single row (no code change)');
update public.vehicles set status = 'maintenance' where plate = 'PRUEBA-10A';
select is((select status::text from public.vehicles where plate = 'PRUEBA-10A'), 'maintenance', 'manager updates vehicle status');
select is((select count(*)::int from public.cost_profiles), :n_costs, 'manager reads cost profiles');
select lives_ok(
  $$ insert into public.cost_profiles (name, currency, fixed_per_day, per_km, valid_from) values ('Perfil nuevo', 'HNL', 1000, 10, '2026-12-02') $$,
  'manager creates cost profiles');
select lives_ok(
  $$ insert into public.vehicle_availability (vehicle_id, starts_at, ends_at, reason)
     select id, '2026-12-03 08:00-06', '2026-12-03 12:00-06', 'maintenance' from public.vehicles where plate = 'PRUEBA-02A' $$,
  'manager blocks a vehicle for maintenance');
select lives_ok(
  $$ delete from public.vehicle_availability where reason = 'maintenance' $$,
  'manager removes an availability block');
select throws_ok(
  $$ insert into public.products (organization_id, external_sku, name, category_id, unit_weight_kg, unit_volume_m3)
     values ('00000000-0000-4000-8000-000000000202', 'X-1', 'Producto intruso', '00000000-0000-4000-8000-000000000601', 1, 0.01) $$,
  '42501', null, 'manager cannot create products (admin only)');
select throws_ok(
  $$ insert into public.settings (setting_key, scope, region_id, value)
     values ('planning.cutoff_time', 'region', '00000000-0000-4000-8000-000000000101', '"15:00"') $$,
  '42501', null, 'manager cannot change parameters (admin only)');
delete from public.vehicle_types where name = 'Plataforma 2.5 t';
select tests.reset_auth();
select is((select count(*)::int from public.vehicle_types where name = 'Plataforma 2.5 t'), 1, 'manager cannot hard-delete vehicle types');

select tests.authenticate_as(:'manager');
select throws_ok(
  $$ insert into public.user_roles (user_id, role) values (auth.uid(), 'admin') $$,
  '42501', null, 'manager cannot grant itself admin (no privilege escalation)');
select throws_ok(
  $$ update public.profiles set organization_id = '00000000-0000-4000-8000-000000000203' where id = auth.uid() $$,
  '42501', null, 'users cannot change their own organization');
select lives_ok(
  $$ update public.profiles set phone = '+504 9999-0000' where id = auth.uid() $$,
  'users update their own phone');
select tests.reset_auth();

-- ================= admin =================
select tests.authenticate_as(:'admin');
select lives_ok(
  $$ insert into public.products (organization_id, external_sku, name, category_id, unit_weight_kg, unit_volume_m3)
     values ('00000000-0000-4000-8000-000000000202', 'ODS-NEW-1', 'Producto nuevo', '00000000-0000-4000-8000-000000000601', 10, 0.01) $$,
  'admin creates products');
select lives_ok(
  $$ insert into public.settings (setting_key, scope, organization_id, value)
     values ('pricing.min_margin_pct', 'organization', '00000000-0000-4000-8000-000000000202', '12') $$,
  'admin sets a parameter for one company');
select is(
  (select value from public.resolve_setting('pricing.min_margin_pct', null, '00000000-0000-4000-8000-000000000202')),
  '12'::jsonb, 'the company value wins for that company');
select is(
  (select value from public.resolve_setting('pricing.min_margin_pct', null, '00000000-0000-4000-8000-000000000203')),
  '10'::jsonb, 'other companies keep the global value');
select lives_ok(
  $$ insert into public.user_roles (user_id, role) select id, 'logistics_manager' from public.profiles where email = 'plan@t.hn' $$,
  'admin grants roles');
select ok((select count(*) from public.audit_log where table_name = 'user_roles') > 0, 'admin reads the audit log of role changes');
-- Deleting a global default matches no row for anyone (only overrides can be removed).
delete from public.settings where setting_key = 'planning.cutoff_time' and scope = 'global';
select tests.reset_auth();
select is(
  (select count(*)::int from public.settings where setting_key = 'planning.cutoff_time' and scope = 'global'),
  1, 'not even an admin can delete a global default (only overrides)');

-- ================= company viewer (Odessa) =================
select tests.authenticate_as(:'v_odessa');
select is((select array_agg(legal_name::text) from public.organizations), '{Odessa}'::text[], 'Odessa viewer sees only Odessa');
select is((select count(*)::int from public.products), :n_odessa + 1, 'Odessa viewer sees only Odessa products (incl. the one the admin added)');
select is((select count(*)::int from public.products where organization_id = :'cnv'), 0, 'Odessa viewer does NOT see Construnova products');
select is((select array_agg(code::text order by code) from public.sites), :'odessa_sites'::text[], 'Odessa viewer sees only its own sites');
select is((select count(*)::int from public.product_categories), :n_categories, 'company viewers see product categories');
select is((select count(*)::int from public.vehicles), 0, 'company viewers do not see the fleet');
select is((select count(*)::int from public.drivers), 0, 'company viewers do not see personnel');
select is((select count(*)::int from public.cost_profiles), 0, 'company viewers do not see costs');
select is((select count(*)::int from public.settings), 0, 'company viewers do not see parameters');
select is((select count(*)::int from public.profiles), 1, 'company viewers see only their own profile');
select throws_ok(
  $$ insert into public.products (organization_id, external_sku, name, category_id, unit_weight_kg, unit_volume_m3)
     values ('00000000-0000-4000-8000-000000000202', 'X-2', 'Intruso', '00000000-0000-4000-8000-000000000601', 1, 0.01) $$,
  '42501', null, 'company viewers cannot create products, not even their own');
select tests.reset_auth();

-- ================= company viewer (Construnova) =================
select tests.authenticate_as(:'v_cnv');
select is((select count(*)::int from public.products), :n_cnv, 'Construnova viewer sees only its own products');
select is((select count(*)::int from public.products where organization_id = :'odessa'), 0, 'Construnova viewer does NOT see Odessa products');
select tests.reset_auth();

-- ================= user with two roles (planner + Odessa viewer) =================
select tests.authenticate_as(:'multi');
select is((select count(*)::int from public.products), :n_products + 1, 'roles add up: a planner who is also a viewer sees everything a planner sees');
select tests.reset_auth();

-- ================= driver =================
select tests.authenticate_as(:'driver');
select is((select array_agg(full_name::text) from public.drivers), '{"Chofer de prueba"}'::text[], 'a driver sees only their own driver record');
select is((select count(*)::int from public.vehicles), 0, 'drivers do not see the fleet catalog (the app comes in H7)');
select tests.reset_auth();

-- ================= inactive account =================
select tests.authenticate_as(:'inactive');
select is((select count(*)::int from public.organizations), 0, 'an inactive admin loses every permission');
select throws_ok(
  $$ insert into public.product_categories (code, name) values ('intruso', 'Intruso') $$,
  '42501', null, 'an inactive admin cannot write');
select tests.reset_auth();

-- ================= data rules =================
select throws_like(
  $$ insert into public.sites (kind, code, name, point, loading_start, loading_end)
     values ('yard', 'TEGUS', 'Patio Tegucigalpa', extensions.st_geogfromtext('SRID=4326;POINT(-87.2 14.1)'), '07:00', '17:00') $$,
  '%no está dentro de ninguna región activa%', 'a site outside every active region is rejected (in Spanish)');
insert into public.sites (kind, code, name, point, loading_start, loading_end, region_id)
values ('yard', 'PATIO-LIMA', 'Patio La Lima', extensions.st_geogfromtext('SRID=4326;POINT(-87.913 15.433)'), '07:00', '17:00',
        '00000000-0000-4000-8000-000000000102');
select is((select r.code::text from public.sites s join public.regions r on r.id = s.region_id where s.code = 'PATIO-LIMA'),
  'CEP', 'the region always comes from the point, never from the client');
select throws_ok(
  $$ insert into public.vehicles (plate, vehicle_type_id, region_id, home_site_id, owner_type)
     values ('ALIADO-1', '00000000-0000-4000-8000-000000000401', '00000000-0000-4000-8000-000000000101',
             '00000000-0000-4000-8000-000000000301', 'partner') $$,
  '23514', null, 'a partner vehicle requires a carrier (Etapa 2 model)');
select throws_ok(
  $$ insert into public.category_compatibility (category_a_id, category_b_id, level)
     values ('00000000-0000-4000-8000-000000000602', '00000000-0000-4000-8000-000000000603', 'compatible_with_rule') $$,
  '23514', null, 'a conditional compatibility needs its rule text');
select throws_ok(
  $$ insert into public.shifts (start_time, end_time, day_of_week) values ('08:00', '17:00', 1) $$,
  '23514', null, 'a shift belongs to a driver or a vehicle');
select throws_ok(
  $$ insert into public.vehicle_types (name, body_type, payload_kg, volume_m3, overall_length_m, width_m, height_m, gross_weight_kg, axle_count)
     values ('Imposible', 'flatbed', 20000, 30, 9, 2.5, 3, 15000, 2) $$,
  '23514', null, 'payload must be below gross weight');

-- ================= last active admin is protected =================
update public.profiles set is_active = false
 where id in (select user_id from public.user_roles where role = 'admin') and id <> :'admin';
select throws_like(
  $$ delete from public.user_roles where role = 'admin' $$,
  '%último administrador activo%', 'the last active admin cannot lose the role');
select ok(
  (select count(*) from public.audit_log where table_name = 'vehicles' and action = 'update') > 0,
  'catalog changes are audited');

select * from finish();
rollback;
