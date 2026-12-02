-- =============================================================================
-- H1 · Admins change a user's company and active flag with their own identity (audited),
-- instead of through the service role. Column grants cannot be limited per user, so a
-- trigger rejects these two columns unless the caller is an admin (or a server role).
-- =============================================================================

grant update (organization_id, is_active) on public.profiles to authenticated;

create function private.guard_profile_admin_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.organization_id is distinct from old.organization_id or new.is_active is distinct from old.is_active)
     and current_user = 'authenticated'
     and not private.has_role('admin') then
    raise exception 'Solo un administrador puede cambiar la empresa o el estado de un usuario.'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

revoke execute on function private.guard_profile_admin_columns() from public, anon, authenticated;

create trigger profiles_guard_admin_columns before update on public.profiles
  for each row execute function private.guard_profile_admin_columns();
