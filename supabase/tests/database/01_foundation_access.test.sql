-- Foundation tables: anon never has access; a signed-in user WITHOUT roles sees nothing and
-- cannot write; only admins write; service_role (server side) keeps full access.
begin;
create extension if not exists pgtap with schema extensions;
\ir _helpers.psql

select plan(14);

-- ---------- anon ----------
set local role anon;
select throws_ok($$ select * from public.countries $$, '42501', null, 'anon cannot read countries');
select throws_ok($$ select * from public.organizations $$, '42501', null, 'anon cannot read organizations');
select throws_ok($$ select * from public.settings $$, '42501', null, 'anon cannot read settings');
select throws_ok($$ select * from public.audit_log $$, '42501', null, 'anon cannot read audit_log');
select throws_ok($$ select * from public.resolve_setting('planning.cutoff_time') $$, '42501', null,
  'anon cannot call resolve_setting');
reset role;

-- ---------- signed-in user without roles ----------
select tests.create_user('sinrol@prueba.hn') as no_role \gset
select tests.authenticate_as(:'no_role');
select is((select count(*)::int from public.organizations), 0, 'a user without roles sees no organizations');
select is((select count(*)::int from public.settings), 0, 'a user without roles sees no settings');
select is((select count(*)::int from public.audit_log), 0, 'a user without roles sees no audit log');
select is((select value from public.resolve_setting('planning.cutoff_time')), null::jsonb,
  'resolve_setting reveals nothing to a user without roles');
select throws_ok(
  $$ insert into public.organizations (type, country_id, legal_name)
     values ('group_company', '00000000-0000-4000-8000-000000000001', 'Intrusa S.A.') $$,
  '42501', null, 'a user without roles cannot create organizations');
select throws_ok(
  $$ insert into public.settings (setting_key, scope, value) values ('replan.option_count', 'global', '5') $$,
  '42501', null, 'a user without roles cannot write settings');
update public.settings set value = '99' where setting_key = 'replan.option_count';
select tests.reset_auth();
select is(
  (select value from public.settings where setting_key = 'replan.option_count' and scope = 'global'),
  '3'::jsonb, 'an UPDATE by a user without roles changes nothing');

-- ---------- service_role (server side only) ----------
set local role service_role;
select ok((select count(*) from public.setting_definitions) > 0, 'service_role can read setting_definitions');
select is((select value from public.resolve_setting('planning.cutoff_time')), '"16:00"'::jsonb,
  'service_role resolves the global cutoff time');
reset role;

select * from finish();
rollback;
