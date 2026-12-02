-- Official departments and municipalities: complete, readable by active users only and
-- never writable from the Data API (reference data changes by migration).
begin;
create extension if not exists pgtap with schema extensions;
\ir _helpers.psql

select plan(17);

\set hn '00000000-0000-4000-8000-000000000001'

-- ---------- data ----------
select is((select count(*)::int from public.departments d
             join public.countries c on c.id = d.country_id where c.iso_code = 'HN'),
  18, 'Honduras has 18 departments');
select is((select count(*)::int from public.municipalities m
             join public.departments d on d.id = m.department_id where d.code like 'HN-%'),
  298, 'Honduras has 298 municipalities');
select is((select count(*)::int from public.municipalities m
             join public.departments d on d.id = m.department_id where d.code = 'HN-FM'),
  28, 'Francisco Morazán has 28 municipalities');
select is((select d.name from public.municipalities m
             join public.departments d on d.id = m.department_id where m.name = 'Choloma'),
  'Cortés', 'Choloma belongs to Cortés');
select is((select id from public.countries where iso_code = 'HN'), :'hn'::uuid,
  'Honduras keeps its fixed id');

-- ---------- anon ----------
set local role anon;
select throws_ok($$ select * from public.departments $$, '42501', null, 'anon cannot read departments');
select throws_ok($$ select * from public.municipalities $$, '42501', null, 'anon cannot read municipalities');
reset role;

-- ---------- active user (any role) reads ----------
select tests.create_user('chofer@t.hn', '{driver}') as driver \gset
select tests.authenticate_as(:'driver');
select is((select count(*)::int from public.departments), 18, 'an active user reads the departments');
select is((select count(*)::int from public.municipalities), 298, 'an active user reads the municipalities');
select tests.reset_auth();

-- ---------- inactive user reads nothing ----------
select tests.create_user('inactivo@t.hn', '{admin}', null, false) as inactive \gset
select tests.authenticate_as(:'inactive');
select is((select count(*)::int from public.municipalities), 0, 'an inactive user reads no municipalities');
select tests.reset_auth();

-- ---------- not even an admin writes ----------
select tests.create_user('admin@t.hn', '{admin}') as admin \gset
select tests.authenticate_as(:'admin');
select throws_ok(
  $$ insert into public.departments (country_id, code, name)
     values ('00000000-0000-4000-8000-000000000001', 'HN-ZZ', 'Inventado') $$,
  '42501', null, 'an admin cannot create departments');
select throws_ok(
  $$ insert into public.municipalities (department_id, name)
     select id, 'Inventado' from public.departments where code = 'HN-CR' $$,
  '42501', null, 'an admin cannot create municipalities');
select throws_ok($$ update public.municipalities set name = 'Cambiado' where name = 'Choloma' $$,
  '42501', null, 'an admin cannot rename municipalities');
select throws_ok($$ delete from public.departments where code = 'HN-CR' $$,
  '42501', null, 'an admin cannot delete departments');

-- ---------- sites point to a municipality ----------
select lives_ok(
  $$ update public.sites set municipality_id = (select id from public.municipalities where name = 'Villanueva')
      where code = 'CNV-SPS' $$,
  'an admin sets the municipality of a site');
select tests.reset_auth();
select is((select m.name from public.sites s join public.municipalities m on m.id = s.municipality_id
            where s.code = 'CNV-SPS'),
  'Villanueva', 'the site keeps the chosen municipality');
select throws_ok(
  $$ update public.sites set municipality_id = gen_random_uuid() where code = 'CNV-SPS' $$,
  '23503', null, 'a site cannot point to an unknown municipality');

select * from finish();
rollback;
