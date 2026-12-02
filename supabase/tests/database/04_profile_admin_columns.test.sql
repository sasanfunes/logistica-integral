-- H1: only an administrator may change a user's organization or active flag
-- (profiles.organization_id / is_active). Users still edit their own name and phone.
begin;
create extension if not exists pgtap with schema extensions;
\ir _helpers.psql

select plan(8);

\set odessa '00000000-0000-4000-8000-000000000202'
\set cnv '00000000-0000-4000-8000-000000000203'

select tests.create_user('admin@t.hn', '{admin}') as admin \gset
select tests.create_user('gerente@t.hn', '{logistics_manager}') as manager \gset
select tests.create_user('odessa@t.hn', '{company_viewer}', :'odessa') as viewer \gset
update public.profiles set organization_id = :'odessa' where id = :'viewer';

-- manager: may not deactivate itself, nor touch another user's profile
select tests.authenticate_as(:'manager');
select throws_ok(
  $$ update public.profiles set is_active = false where id = auth.uid() $$,
  '42501', 'Solo un administrador puede cambiar la empresa o el estado de un usuario.',
  'manager cannot change its own active flag');
update public.profiles set is_active = false where id = :'viewer';
select tests.reset_auth();
select is((select is_active from public.profiles where id = :'viewer'), true,
  'manager cannot deactivate another user (RLS hides the row)');

-- company viewer: may not move itself to another company
select tests.authenticate_as(:'viewer');
select throws_ok(
  format($$ update public.profiles set organization_id = %L where id = auth.uid() $$, :'cnv'),
  '42501', null, 'company viewer cannot change its own organization');
select lives_ok(
  $$ update public.profiles set full_name = 'Nombre nuevo' where id = auth.uid() $$,
  'company viewer can still edit its own name');
select tests.reset_auth();

-- admin: may change organization and active flag of others
select tests.authenticate_as(:'admin');
select lives_ok(
  format($$ update public.profiles set organization_id = %L, is_active = false where id = %L $$, :'cnv', :'viewer'),
  'admin changes organization and active flag of another user');
select tests.reset_auth();
select is((select organization_id from public.profiles where id = :'viewer'), :'cnv'::uuid, 'organization changed by admin');
select is((select is_active from public.profiles where id = :'viewer'), false, 'user deactivated by admin');
select is(
  (select count(*)::int from public.audit_log
    where table_name = 'profiles' and record_id = :'viewer'::uuid and created_by = :'admin'::uuid),
  1, 'the change is audited under the admin identity');

select * from finish();
rollback;
