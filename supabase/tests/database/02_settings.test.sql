-- Parameter hierarchy, validation and audit trail (SPEC §4.1, §7, §11.10).
-- Self-contained: creates its own country/region/organizations inside the transaction.
begin;
create extension if not exists pgtap with schema extensions;

select plan(17);

insert into public.countries (id, iso_code, name, currency_code, time_zone, is_active)
values ('aaaaaaaa-0000-4000-8000-000000000001', 'ZZ', 'País de prueba', 'HNL', 'America/Tegucigalpa', true);
insert into public.regions (id, country_id, code, name)
values
  ('aaaaaaaa-0000-4000-8000-000000000101', 'aaaaaaaa-0000-4000-8000-000000000001', 'ZZA', 'Región A'),
  ('aaaaaaaa-0000-4000-8000-000000000102', 'aaaaaaaa-0000-4000-8000-000000000001', 'ZZB', 'Región B');
insert into public.organizations (id, type, country_id, legal_name)
values
  ('aaaaaaaa-0000-4000-8000-000000000201', 'group_company', 'aaaaaaaa-0000-4000-8000-000000000001', 'Empresa con valor propio'),
  ('aaaaaaaa-0000-4000-8000-000000000202', 'group_company', 'aaaaaaaa-0000-4000-8000-000000000001', 'Empresa sin valor propio');

-- execution.pod_min_photos allows global, country, region and organization.
update public.settings set value = '1' where setting_key = 'execution.pod_min_photos' and scope = 'global';
insert into public.settings (setting_key, scope, country_id, region_id, organization_id, value)
values
  ('execution.pod_min_photos', 'country', 'aaaaaaaa-0000-4000-8000-000000000001', null, null, '2'),
  ('execution.pod_min_photos', 'region', null, 'aaaaaaaa-0000-4000-8000-000000000101', null, '3'),
  ('execution.pod_min_photos', 'organization', null, null, 'aaaaaaaa-0000-4000-8000-000000000201', '4');

-- ---------- precedence: organization > region > country > global ----------
select is(
  (select value from public.resolve_setting('execution.pod_min_photos',
     'aaaaaaaa-0000-4000-8000-000000000101', 'aaaaaaaa-0000-4000-8000-000000000201')),
  '4'::jsonb, 'organization value wins over region, country and global');
select is(
  (select value from public.resolve_setting('execution.pod_min_photos',
     'aaaaaaaa-0000-4000-8000-000000000101', 'aaaaaaaa-0000-4000-8000-000000000202')),
  '3'::jsonb, 'region value applies when the organization has no own value');
select is(
  (select value from public.resolve_setting('execution.pod_min_photos', 'aaaaaaaa-0000-4000-8000-000000000102')),
  '2'::jsonb, 'country value applies to a region without its own value');
select is(
  (select scope from public.resolve_setting('execution.pod_min_photos', 'aaaaaaaa-0000-4000-8000-000000000102')),
  'country'::public.setting_scope, 'resolution reports which scope supplied the value');
select is(
  (select value from public.resolve_setting('execution.pod_min_photos')),
  '1'::jsonb, 'global value applies without context');

-- ---------- validation ----------
select throws_like(
  $$ insert into public.settings (setting_key, scope, organization_id, value)
     values ('planning.cutoff_time', 'organization', 'aaaaaaaa-0000-4000-8000-000000000201', '"15:00"') $$,
  '%no admite valores a nivel organization%', 'scope not allowed for the parameter is rejected');
select throws_like(
  $$ update public.settings set value = '"abc"' where setting_key = 'replan.option_count' and scope = 'global' $$,
  '%Se esperaba un número%', 'wrong type is rejected');
select throws_like(
  $$ update public.settings set value = '2' where setting_key = 'replan.option_count' and scope = 'global' $$,
  '%El valor mínimo es 3%', 'replanning needs at least 3 options');
select throws_like(
  $$ update public.settings set value = '101' where setting_key = 'capacity.max_weight_utilization_pct' and scope = 'global' $$,
  '%El valor máximo es 100%', 'percent above its max is rejected');
select throws_like(
  $$ update public.settings set value = '"25:00"' where setting_key = 'planning.cutoff_time' and scope = 'global' $$,
  '%HH:MM%', 'invalid time of day is rejected');
select throws_like(
  $$ update public.settings set value = '"my_own_solver"' where setting_key = 'solver.engine' and scope = 'global' $$,
  '%Valor no permitido%', 'unknown solver engine is rejected');
select throws_ok(
  $$ insert into public.settings (setting_key, scope, country_id, value)
     values ('replan.option_count', 'global', 'aaaaaaaa-0000-4000-8000-000000000001', '3') $$,
  '23514', null, 'scope and target columns must agree');
select throws_ok(
  $$ insert into public.settings (setting_key, scope, value) values ('replan.option_count', 'global', '4') $$,
  '23505', null, 'only one value per parameter and scope target');
select throws_like(
  $$ insert into public.countries (iso_code, name, currency_code, time_zone)
     values ('ZY', 'Otro', 'USD', 'America/Atlantida') $$,
  '%Zona horaria inválida%', 'countries require a valid IANA time zone');

-- ---------- audit trail ----------
set local request.jwt.claims to '{"sub": "22222222-2222-4222-8222-222222222222", "role": "service_role"}';
update public.settings set value = '5' where setting_key = 'replan.option_count' and scope = 'global';

select results_eq(
  $$ select action::text, changed_columns, old_data ->> 'value', new_data ->> 'value', actor_role
       from public.audit_log
      where table_name = 'settings' and action = 'update'
        and new_data ->> 'setting_key' = 'replan.option_count'
      order by created_at desc limit 1 $$,
  $$ values ('update', '{value}'::text[], '3', '5', 'service_role') $$,
  'changing a parameter writes old and new values to the audit log');

select throws_ok(
  $$ delete from public.audit_log $$,
  '42501', null, 'the audit log cannot be deleted, even by the owner');

update public.settings set created_at = '2000-01-01' where setting_key = 'replan.option_count' and scope = 'global';
select isnt(
  (select created_at from public.settings where setting_key = 'replan.option_count' and scope = 'global'),
  '2000-01-01'::timestamptz,
  'creation metadata is immutable');

select * from finish();
rollback;
