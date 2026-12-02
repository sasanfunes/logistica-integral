-- Security guards that apply to EVERY current and future object (SPEC §11).
-- If a new migration breaks one of these, the migration is wrong, not the test.
begin;
create extension if not exists pgtap with schema extensions;

select plan(7);

select is(
  (select coalesce(array_agg(c.relname::text order by c.relname), '{}')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity),
  '{}'::text[],
  'RLS is enabled on every table in public'
);

select is(
  (select coalesce(array_agg(distinct table_name::text order by table_name::text), '{}')
     from information_schema.role_table_grants
    where table_schema = 'public' and grantee = 'anon'),
  '{}'::text[],
  'anon has no direct privileges on any public table (public access goes through server endpoints)'
);

select is(
  (select coalesce(array_agg(p.proname::text order by p.proname), '{}')
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef),
  '{}'::text[],
  'No SECURITY DEFINER functions in the exposed public schema (they belong in private)'
);

select is(
  (select coalesce(array_agg(n.nspname || '.' || p.proname order by p.proname), '{}')
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and p.prokind = 'f'
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg like 'search_path=%')
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')),
  '{}'::text[],
  'Every function in public/private pins its search_path'
);

select is(
  (select coalesce(array_agg(c.relname::text order by c.relname), '{}')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'v'
      and not coalesce('security_invoker=true' = any (c.reloptions), false)),
  '{}'::text[],
  'Every view in public uses security_invoker'
);

select ok(
  not has_schema_privilege('anon', 'private', 'usage'),
  'anon cannot use the private schema'
);

-- authenticated may use `private` (RLS policies call its helpers) but may EXECUTE only this
-- allow-list. The schema is never exposed through the Data API (config api.schemas).
select is(
  (select coalesce(array_agg(p.proname::text order by p.proname), '{}')
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and has_function_privilege('authenticated', p.oid, 'execute')),
  '{has_any_role,has_role,is_active_user,is_staff,is_valid_time_zone,setting_value_error,viewer_organization_ids}'::text[],
  'authenticated can execute only the allow-listed private helpers'
);

select * from finish();
rollback;
