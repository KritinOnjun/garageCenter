-- Foundation: shared helpers, default privileges and user profiles.
-- (profiles is pulled forward from Phase 2 so login, roles and the app shell work in Phase 1.)

-- ---------------------------------------------------------------------------
-- No anonymous access at all: objects created by migrations (role postgres)
-- in the public schema are never granted to `anon`, and functions are not
-- executable by PUBLIC unless granted explicitly.
-- ---------------------------------------------------------------------------
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;
alter default privileges for role postgres in schema public revoke execute on functions from anon;
-- The built-in "PUBLIC may execute functions" default can only be removed globally
-- (per-schema default privileges can add to the global defaults, never remove from them).
alter default privileges for role postgres revoke execute on functions from public;

-- ---------------------------------------------------------------------------
-- updated_at trigger function, reused by every table.
-- ---------------------------------------------------------------------------
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('owner', 'staff');

create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 100),
  role         public.user_role not null default 'staff',
  -- Deactivate former staff instead of deleting them (their name stays on old records).
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

comment on table public.profiles is 'App user profile, one per auth.users row. Role and is_active are changed only server-side with the secret key.';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create the profile when the owner creates an auth user. Every new user starts
-- as staff; promoting to owner is an explicit update with the secret key
-- (scripts/create-user.mts, Settings in Phase 7). Never trust user_metadata for roles.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Role helpers for RLS policies on every table.
-- security definer so policies can read profiles without recursing into its RLS.
-- ---------------------------------------------------------------------------
create function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.is_active
  );
$$;

create function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.is_active and p.role = 'owner'
  );
$$;

grant execute on function public.is_active_user() to authenticated;
grant execute on function public.is_owner() to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;

revoke all on public.profiles from anon;
-- Users may only ever change their own display name; role / is_active go through the secret key.
revoke insert, update, delete on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;

-- Own row is always readable (so the app can tell a deactivated user why they can't sign in);
-- other profiles are readable by active users (names on jobs, uploads, etc.).
create policy "profiles_select" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_active_user()));

create policy "profiles_update_own_or_owner" on public.profiles
  for update to authenticated
  using ((id = (select auth.uid()) and (select public.is_active_user())) or (select public.is_owner()))
  with check ((id = (select auth.uid()) and (select public.is_active_user())) or (select public.is_owner()));
