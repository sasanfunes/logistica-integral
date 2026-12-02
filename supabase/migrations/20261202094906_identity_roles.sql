-- =============================================================================
-- H1 · Identity, roles and access to the foundation tables
-- SPEC §4.1 (users / user_roles), §9 (módulos y roles), §11 (seguridad).
--
-- Model:
--   * profiles: one row per Supabase Auth user (created by trigger on auth.users).
--   * user_roles: a user may hold several roles (confirmed by Sasan). company_viewer and
--     api_client are tied to one organization; staff roles are global to the operator.
--   * RLS helpers live in `private` (never exposed through the Data API). Policies call
--     them as `(select private.fn())` so they run once per statement.
-- =============================================================================

create type public.app_role as enum (
  'admin',              -- administración total
  'logistics_manager',  -- gerente de logística: aprueba planes, edita flota/personal/red/costos
  'planner',            -- planificador: consulta catálogos, prepara planes
  'driver',             -- chofer (app móvil, H7)
  'helper',             -- ayudante
  'company_viewer',     -- usuario de una empresa del grupo: solo ve lo de su empresa
  'api_client'          -- máquina: sistema de pedidos de una empresa (H3)
);

-- -----------------------------------------------------------------------------
-- profiles
-- Convention exception: id = auth.users.id (1:1), not a generated uuid.
-- -----------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text,
  phone text check (phone is null or phone ~ '^\+?[0-9 ()-]{7,20}$'),
  organization_id uuid references public.organizations (id),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);

comment on table public.profiles is 'Perfil de cada usuario: nombre, contacto, empresa y si está activo.';
comment on column public.profiles.organization_id is 'Empresa a la que pertenece (operador o empresa del grupo).';

create index profiles_organization_id_idx on public.profiles (organization_id) where organization_id is not null;

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger profiles_audit after insert or update or delete on public.profiles
  for each row execute function private.audit_row_change();

alter table public.profiles enable row level security;

-- New auth user → profile. Display name only (user_metadata is user-editable: never used
-- for authorization).
create function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, created_by)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(new.email, ''), '@', 1)),
    new.email,
    null
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function private.handle_new_auth_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_auth_user();

-- Keep profiles.email in sync when the auth email changes.
create function private.handle_auth_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = new.email where id = new.id;
  end if;
  return new;
end;
$$;

revoke execute on function private.handle_auth_user_email_change() from public, anon, authenticated;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function private.handle_auth_user_email_change();

-- -----------------------------------------------------------------------------
-- user_roles
-- -----------------------------------------------------------------------------

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.app_role not null,
  organization_id uuid references public.organizations (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  constraint user_roles_org_scope_check check (
    (role in ('company_viewer', 'api_client')) = (organization_id is not null)
  ),
  constraint user_roles_unique unique nulls not distinct (user_id, role, organization_id)
);

comment on table public.user_roles is 'Roles de cada usuario. Un usuario puede tener varios.';

create index user_roles_user_id_idx on public.user_roles (user_id);
create index user_roles_organization_id_idx on public.user_roles (organization_id) where organization_id is not null;

create trigger user_roles_set_updated_at before update on public.user_roles
  for each row execute function private.set_updated_at();
create trigger user_roles_audit after insert or update or delete on public.user_roles
  for each row execute function private.audit_row_change();

alter table public.user_roles enable row level security;

-- Never leave the system without an active administrator.
create function private.protect_last_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_remaining integer;
begin
  if old.role <> 'admin' then
    return coalesce(new, old);
  end if;
  if tg_op = 'UPDATE' and new.role = 'admin' and new.user_id = old.user_id then
    return new;
  end if;
  select count(*) into v_remaining
    from public.user_roles ur
    join public.profiles p on p.id = ur.user_id
   where ur.role = 'admin' and p.is_active and ur.id <> old.id;
  if v_remaining = 0 then
    raise exception 'No se puede quitar el rol de administrador al último administrador activo.'
      using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end;
$$;

revoke execute on function private.protect_last_admin() from public, anon, authenticated;

create trigger user_roles_protect_last_admin before update or delete on public.user_roles
  for each row execute function private.protect_last_admin();

-- -----------------------------------------------------------------------------
-- RLS helpers (SECURITY DEFINER: read roles without recursive RLS; always scoped to
-- auth.uid(); inactive profiles have no role).
-- -----------------------------------------------------------------------------

create function private.has_role(p_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.user_roles ur
      join public.profiles p on p.id = ur.user_id
     where ur.user_id = (select auth.uid())
       and ur.role = p_role
       and p.is_active
  );
$$;

create function private.has_any_role(p_roles public.app_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.user_roles ur
      join public.profiles p on p.id = ur.user_id
     where ur.user_id = (select auth.uid())
       and ur.role = any (p_roles)
       and p.is_active
  );
$$;

-- admin, logistics_manager or planner: operator staff who see every catalog.
create function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_any_role('{admin,logistics_manager,planner}'::public.app_role[]);
$$;

-- Organizations the current user may see as a company viewer.
create function private.viewer_organization_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select ur.organization_id
    from public.user_roles ur
    join public.profiles p on p.id = ur.user_id
   where ur.user_id = (select auth.uid())
     and ur.role = 'company_viewer'
     and p.is_active;
$$;

-- Any signed-in user whose profile is active.
create function private.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_active);
$$;

-- -----------------------------------------------------------------------------
-- Privileges on the private schema: authenticated may USE it (policies call the helpers)
-- but may EXECUTE only an allow-list. The schema stays out of the Data API (api.schemas).
-- -----------------------------------------------------------------------------

grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
alter default privileges for role postgres in schema private
  revoke execute on functions from public, anon, authenticated;

grant execute on function
  private.has_role(public.app_role),
  private.has_any_role(public.app_role[]),
  private.is_staff(),
  private.viewer_organization_ids(),
  private.is_active_user(),
  -- called by invoker triggers when authenticated users write settings / countries
  private.setting_value_error(public.setting_value_type, jsonb, jsonb),
  private.is_valid_time_zone(text)
to authenticated;

-- -----------------------------------------------------------------------------
-- Policies: identity
-- -----------------------------------------------------------------------------

grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

create policy profiles_select on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staff()));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) or (select private.has_role('admin')))
  with check (id = (select auth.uid()) or (select private.has_role('admin')));

grant select, insert, delete on public.user_roles to authenticated;

create policy user_roles_select on public.user_roles
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.has_role('admin')));

create policy user_roles_insert_admin on public.user_roles
  for insert to authenticated
  with check ((select private.has_role('admin')));

create policy user_roles_delete_admin on public.user_roles
  for delete to authenticated
  using ((select private.has_role('admin')));

-- -----------------------------------------------------------------------------
-- Policies: foundation tables (H0 left them closed)
-- -----------------------------------------------------------------------------

grant select on public.countries, public.regions to authenticated;
grant insert, update on public.countries, public.regions to authenticated;

create policy countries_select on public.countries
  for select to authenticated using ((select private.is_active_user()));
create policy countries_write_admin on public.countries
  for insert to authenticated with check ((select private.has_role('admin')));
create policy countries_update_admin on public.countries
  for update to authenticated
  using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));

create policy regions_select on public.regions
  for select to authenticated using ((select private.is_active_user()));
create policy regions_insert_admin on public.regions
  for insert to authenticated with check ((select private.has_role('admin')));
create policy regions_update_admin on public.regions
  for update to authenticated
  using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));

grant select, insert, update on public.organizations to authenticated;

create policy organizations_select on public.organizations
  for select to authenticated
  using ((select private.is_staff()) or id in (select private.viewer_organization_ids()));
create policy organizations_insert_admin on public.organizations
  for insert to authenticated with check ((select private.has_role('admin')));
create policy organizations_update_admin on public.organizations
  for update to authenticated
  using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));

grant select on public.setting_definitions to authenticated;
create policy setting_definitions_select on public.setting_definitions
  for select to authenticated using ((select private.is_staff()));

grant select, insert, update, delete on public.settings to authenticated;
create policy settings_select on public.settings
  for select to authenticated using ((select private.is_staff()));
create policy settings_insert_admin on public.settings
  for insert to authenticated with check ((select private.has_role('admin')));
create policy settings_update_admin on public.settings
  for update to authenticated
  using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));
-- Deleting an override restores the inherited value; the global default cannot be deleted.
create policy settings_delete_admin on public.settings
  for delete to authenticated
  using ((select private.has_role('admin')) and scope <> 'global');

grant select on public.audit_log to authenticated;
create policy audit_log_select on public.audit_log
  for select to authenticated
  using ((select private.has_any_role('{admin,logistics_manager}'::public.app_role[])));

grant execute on function public.resolve_setting(text, uuid, uuid) to authenticated;

-- Setting validation must not depend on what the caller can see: it reads the parameter
-- catalog with the owner's rights (trigger functions cannot be called directly). RLS still
-- decides afterwards whether the caller may write the row.
alter function private.validate_setting() security definer;
