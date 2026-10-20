-- Phase 2 · Shared helpers: extensions, privileges, text normalization,
-- audit stamping (who created / last changed a row) and document numbers.

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
-- The API never needs TRUNCATE / REFERENCES / TRIGGER, and TRUNCATE bypasses RLS.
alter default privileges for role postgres in schema public
  revoke truncate, references, trigger on tables from authenticated;
revoke truncate, references, trigger on public.profiles from authenticated;

-- Internal objects (counters, trigger functions) live in `private`, which the
-- API roles cannot see or call.
create schema private;
revoke all on schema private from public;

-- ---------------------------------------------------------------------------
-- Text normalization (mirrored in src/lib/normalize.ts; keep them in sync).
-- Immutable so they can be used in generated columns and indexes.
-- ---------------------------------------------------------------------------

-- Unicode NFC, Thai digits → 0-9, and the common สระอำ mistyping: ำ typed as
-- nikhahit + sara aa (ํ + า), possibly with a tone mark between them or after ำ.
create function public.normalize_thai(input text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select regexp_replace(
           regexp_replace(
             translate(normalize(input, nfc), '๐๑๒๓๔๕๖๗๘๙', '0123456789'),
             'ํ([่-๋]?)า', '\1' || chr(3635), 'g'),
           'ำ([่-๋])', '\1' || chr(3635), 'g');
$$;

-- For search: normalized, lower-case, single spaces, NULL when empty.
create function public.normalize_search_text(input text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select nullif(btrim(regexp_replace(lower(public.normalize_thai(input)), '\s+', ' ', 'g')), '');
$$;

-- Phone numbers: digits only; +66 / 66 country code → leading 0.
-- "+66 81-234-5678" → "0812345678", "02-123 4567" → "021234567".
-- A typed "+66" always means the country code, also for a partial number
-- ("+66 81 234" → "081234"), so searching part of a number works.
create function public.normalize_phone(input text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select nullif(
           case
             when public.normalize_thai(input) ~ '^\s*\+\s*66'
               then '0' || substr(regexp_replace(public.normalize_thai(input), '\D', '', 'g'), 3)
             else regexp_replace(
                    regexp_replace(public.normalize_thai(input), '\D', '', 'g'),
                    '^66(\d{8,9})$', '0\1')
           end,
           '');
$$;

-- Plates: no spaces / dashes / dots, so "1กข 1234", "1กข-1234" and "1 กข 1234" are equal.
create function public.normalize_plate(input text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select nullif(upper(regexp_replace(public.normalize_thai(input), '[\s.\-]', '', 'g')), '');
$$;

-- VIN (เลขตัวถัง): upper-case, no spaces or dashes.
create function public.normalize_vin(input text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select nullif(upper(regexp_replace(public.normalize_thai(input), '[\s\-]', '', 'g')), '');
$$;

-- Escape LIKE wildcards in user input.
create function public.escape_like(input text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select replace(replace(replace(input, '\', '\\'), '%', '\%'), '_', '\_');
$$;

-- The calendar year in Bangkok right now (vehicle year validation).
create function private.bangkok_year()
returns integer
language sql
stable
set search_path = ''
as $$
  select extract(year from (now() at time zone 'Asia/Bangkok'))::integer;
$$;

-- ---------------------------------------------------------------------------
-- Audit stamping: created_at/by and updated_at/by on every business table.
-- The signed-in user always wins over whatever the client sent; seeds and
-- admin scripts (no auth.uid()) may set the columns themselves.
-- ---------------------------------------------------------------------------
create function private.stamp_row()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    if actor is not null then
      new.created_at := now();
      new.created_by := actor;
    else
      new.created_at := coalesce(new.created_at, now());
    end if;
    new.updated_at := new.created_at;
    new.updated_by := new.created_by;
  else
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    new.updated_at := now();
    new.updated_by := coalesce(actor, new.updated_by);
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Document numbers: PREFIX-YYYYMM-0001, restarting every month (Bangkok time).
-- A counter row per (prefix, month) is incremented under a row lock, so numbers
-- are unique under concurrency and gap-free: a rolled-back insert also rolls
-- back its increment (unlike a sequence).
-- ---------------------------------------------------------------------------
create table private.document_counters (
  prefix     text not null,
  period     text not null check (period ~ '^\d{6}$'),
  last_value integer not null check (last_value > 0),
  primary key (prefix, period)
);

create function private.next_document_number(p_prefix text, p_at timestamptz)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_period text := to_char(coalesce(p_at, now()) at time zone 'Asia/Bangkok', 'YYYYMM');
  v_value  integer;
begin
  insert into private.document_counters as c (prefix, period, last_value)
  values (p_prefix, v_period, 1)
  on conflict (prefix, period) do update set last_value = c.last_value + 1
  returning c.last_value into v_value;

  -- lpad() would truncate 5-digit values, so only pad below 10000.
  return p_prefix || '-' || v_period || '-'
    || case when v_value < 10000 then lpad(v_value::text, 4, '0') else v_value::text end;
end;
$$;
