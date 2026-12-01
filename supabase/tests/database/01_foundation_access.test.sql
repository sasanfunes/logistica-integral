-- Attempts to read/write foundation tables as anon and as a signed-in user.
-- In H0 no API role has access; H1 opens access per role and organization.
begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

-- ---------- anon ----------
set local role anon;
select throws_ok($$ select * from public.countries $$, '42501', null, 'anon cannot read countries');
select throws_ok($$ select * from public.regions $$, '42501', null, 'anon cannot read regions');
select throws_ok($$ select * from public.organizations $$, '42501', null, 'anon cannot read organizations');
select throws_ok($$ select * from public.setting_definitions $$, '42501', null, 'anon cannot read setting_definitions');
select throws_ok($$ select * from public.settings $$, '42501', null, 'anon cannot read settings');
select throws_ok($$ select * from public.audit_log $$, '42501', null, 'anon cannot read audit_log');
select throws_ok(
  $$ insert into public.settings (setting_key, scope, value) values ('replan.option_count', 'global', '5') $$,
  '42501', null, 'anon cannot write settings'
);
select throws_ok($$ select * from public.resolve_setting('planning.cutoff_time') $$, '42501', null,
  'anon cannot call resolve_setting');
reset role;

-- ---------- authenticated (any signed-in user, no role yet) ----------
set local role authenticated;
set local request.jwt.claims to '{"sub": "11111111-1111-4111-8111-111111111111", "role": "authenticated"}';
select throws_ok($$ select * from public.organizations $$, '42501', null, 'authenticated cannot read organizations');
select throws_ok($$ select * from public.settings $$, '42501', null, 'authenticated cannot read settings');
select throws_ok($$ select * from public.audit_log $$, '42501', null, 'authenticated cannot read audit_log');
select throws_ok(
  $$ update public.settings set value = '99' where setting_key = 'replan.option_count' $$,
  '42501', null, 'authenticated cannot update settings'
);
select throws_ok(
  $$ insert into public.organizations (type, country_id, legal_name)
     select 'group_company', id, 'Intrusa S.A.' from public.countries limit 1 $$,
  '42501', null, 'authenticated cannot create organizations'
);
select throws_ok($$ select * from public.resolve_setting('planning.cutoff_time') $$, '42501', null,
  'authenticated cannot call resolve_setting yet');
reset role;

-- ---------- service_role (server side only) ----------
set local role service_role;
select ok((select count(*) from public.setting_definitions) > 0, 'service_role can read setting_definitions');
select is(
  (select value from public.resolve_setting('planning.cutoff_time')),
  '"16:00"'::jsonb,
  'service_role resolves the global cutoff time'
);
reset role;

select * from finish();
rollback;
