-- Staff sign in with a username instead of an email.
-- Supabase Auth still needs an email per account, so the app maps a username to
-- "<username>@garage.local" (src/lib/auth/username.ts). That address never receives
-- mail; accounts are created already confirmed. The username is the email's local part.

alter table public.profiles add column username text;

update public.profiles p
set username = lower(split_part(u.email, '@', 1))
from auth.users u
where u.id = p.id;

alter table public.profiles
  alter column username set not null,
  -- Keep in sync with USERNAME_PATTERN in src/lib/auth/username.ts.
  add constraint profiles_username_format check (username ~ '^[a-z0-9][a-z0-9._-]{2,31}$'),
  add constraint profiles_username_key unique (username);

comment on column public.profiles.username is
  'Login name (local part of the auth email). Changed only server-side, together with auth.users.email.';

-- Users still may only update their own display_name (column grant in the first migration),
-- so nobody can rename their own login.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  login_name text := lower(split_part(new.email, '@', 1));
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    login_name,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), login_name)
  );
  return new;
end;
$$;
