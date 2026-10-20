-- Phase 7 · Settings: never remove the last active owner (the shop would lock
-- itself out of user management). Applies to every path, including the secret key.

create function private.profiles_keep_an_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'owner' and old.is_active
     and (new.role <> 'owner' or not new.is_active)
     and not exists (
       select 1 from public.profiles p
       where p.id <> old.id and p.role = 'owner' and p.is_active
     ) then
    raise exception using errcode = 'P0001', message = 'last_owner';
  end if;
  return new;
end;
$$;

create trigger profiles_keep_an_owner
  before update of role, is_active on public.profiles
  for each row execute function private.profiles_keep_an_owner();

-- A deactivated user is signed out everywhere: their sessions (and, by cascade,
-- refresh tokens) are deleted, so reactivating them later doesn't bring an old
-- session back to life. Access tokens already issued expire within the hour and
-- are refused meanwhile because the profile is inactive.
create function private.profiles_end_sessions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from auth.sessions where user_id = new.id;
  return null;
end;
$$;

create trigger profiles_end_sessions
  after update of is_active on public.profiles
  for each row
  when (old.is_active and not new.is_active)
  execute function private.profiles_end_sessions();
