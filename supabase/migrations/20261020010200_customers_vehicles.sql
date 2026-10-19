-- Phase 2 · Customers and vehicles.
-- (search_text uses || instead of concat_ws(), which is not immutable.)

-- ---------------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------------
create table public.customers (
  id          uuid primary key default gen_random_uuid(),
  full_name   text not null check (char_length(btrim(full_name)) between 1 and 200),
  address     text check (char_length(address) <= 1000),
  phone_1     text not null check (public.normalize_phone(phone_1) is not null),
  phone_2     text,
  -- Company customers (fleets) need these on tax invoices.
  tax_id      text check (tax_id ~ '^\d{13}$'),
  tax_branch  text check (char_length(tax_branch) <= 100),
  note        text check (char_length(note) <= 2000),
  -- Digits only, for duplicate checks and phone search ("081-234-5678" = "0812345678").
  phone_1_digits text generated always as (public.normalize_phone(phone_1)) stored,
  phone_2_digits text generated always as (public.normalize_phone(phone_2)) stored,
  search_text text generated always as (
    public.normalize_search_text(
      coalesce(full_name, '')
      || ' ' || coalesce(address, '')
      || ' ' || coalesce(public.normalize_phone(phone_1), '')
      || ' ' || coalesce(public.normalize_phone(phone_2), '')
      || ' ' || coalesce(tax_id, ''))
  ) stored,
  deleted_at  timestamptz,
  created_at  timestamptz not null default now(),
  created_by  uuid references public.profiles (id) on delete set null,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references public.profiles (id) on delete set null
);

comment on table public.customers is 'Customers (soft-deleted via deleted_at).';

create trigger customers_stamp
  before insert or update on public.customers
  for each row execute function private.stamp_row();

create index customers_phone_1_digits_idx on public.customers (phone_1_digits) where deleted_at is null;
create index customers_phone_2_digits_idx on public.customers (phone_2_digits) where deleted_at is null;
create index customers_updated_at_idx on public.customers (updated_at desc) where deleted_at is null;

-- ---------------------------------------------------------------------------
-- Vehicles
-- ---------------------------------------------------------------------------
-- normal: regular plate; red: dealer red plate (ป้ายแดง), reused across cars so
-- not unique; none: new car without a plate yet.
create type public.plate_type as enum ('normal', 'red', 'none');

create table public.vehicles (
  id             uuid primary key default gen_random_uuid(),
  customer_id    uuid not null references public.customers (id),
  brand          text not null check (char_length(btrim(brand)) between 1 and 60),
  model          text not null check (char_length(btrim(model)) between 1 and 100),
  year           integer check (year between 1950 and 2100),
  color          text check (char_length(color) <= 60),
  vin            text check (vin ~ '^[A-Z0-9]{5,30}$'),
  plate_type     public.plate_type not null default 'normal',
  plate_number   text check (char_length(btrim(plate_number)) between 1 and 20),
  plate_province text references public.provinces (name_th) on update cascade,
  note           text check (char_length(note) <= 2000),
  plate_compact  text generated always as (public.normalize_plate(plate_number)) stored,
  search_text    text generated always as (
    public.normalize_search_text(
      coalesce(brand, '')
      || ' ' || coalesce(model, '')
      || ' ' || coalesce(color, '')
      || ' ' || coalesce(vin, '')
      || ' ' || coalesce(plate_number, '')
      || ' ' || coalesce(public.normalize_plate(plate_number), '')
      || ' ' || coalesce(plate_province, ''))
  ) stored,
  deleted_at     timestamptz,
  created_at     timestamptz not null default now(),
  created_by     uuid references public.profiles (id) on delete set null,
  updated_at     timestamptz not null default now(),
  updated_by     uuid references public.profiles (id) on delete set null,
  constraint vehicles_plate_required check (
    plate_type = 'none' or (plate_number is not null and plate_province is not null)
  )
);

comment on table public.vehicles is 'Vehicles; customer_id is the current owner (soft-deleted via deleted_at).';
comment on column public.vehicles.vin is 'เลขตัวถัง, stored upper-case without spaces.';

-- Plates are unique per province among live, regular-plate vehicles.
create unique index vehicles_plate_unique
  on public.vehicles (plate_compact, plate_province)
  where deleted_at is null and plate_type = 'normal';
create unique index vehicles_vin_unique
  on public.vehicles (vin)
  where vin is not null and deleted_at is null;
create index vehicles_customer_id_idx on public.vehicles (customer_id);
create index vehicles_updated_at_idx on public.vehicles (updated_at desc) where deleted_at is null;

-- security definer: calls into the private schema, which API roles can't use.
create function private.vehicles_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.vin := public.normalize_vin(new.vin);
  new.plate_number := nullif(btrim(regexp_replace(public.normalize_thai(new.plate_number), '\s+', ' ', 'g')), '');
  new.brand := btrim(new.brand);
  new.model := btrim(new.model);
  if new.year is not null and new.year > private.bangkok_year() + 1 then
    raise exception using
      errcode = '23514',
      message = 'vehicle_year_out_of_range',
      detail = format('Year %s is later than next year.', new.year);
  end if;
  return new;
end;
$$;

create trigger vehicles_before_write
  before insert or update on public.vehicles
  for each row execute function private.vehicles_before_write();

create trigger vehicles_stamp
  before insert or update on public.vehicles
  for each row execute function private.stamp_row();

-- Ownership changes (vehicle transfers), for the vehicle history timeline.
create table public.vehicle_owner_changes (
  id                uuid primary key default gen_random_uuid(),
  vehicle_id        uuid not null references public.vehicles (id) on delete cascade,
  from_customer_id  uuid references public.customers (id),
  to_customer_id    uuid not null references public.customers (id),
  changed_at        timestamptz not null default now(),
  changed_by        uuid references public.profiles (id) on delete set null
);

create index vehicle_owner_changes_vehicle_idx on public.vehicle_owner_changes (vehicle_id, changed_at desc);

create function private.record_vehicle_owner_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.vehicle_owner_changes (vehicle_id, from_customer_id, to_customer_id, changed_by)
  values (new.id, old.customer_id, new.customer_id, auth.uid());
  return null;
end;
$$;

create trigger vehicles_owner_change
  after update of customer_id on public.vehicles
  for each row
  when (old.customer_id is distinct from new.customer_id)
  execute function private.record_vehicle_owner_change();

-- ---------------------------------------------------------------------------
-- RLS: any active user reads and writes; only the owner hard-deletes.
-- ---------------------------------------------------------------------------
alter table public.customers enable row level security;
alter table public.vehicles enable row level security;
alter table public.vehicle_owner_changes enable row level security;

create policy "customers_select" on public.customers
  for select to authenticated using ((select public.is_active_user()));
create policy "customers_insert" on public.customers
  for insert to authenticated with check ((select public.is_active_user()));
create policy "customers_update" on public.customers
  for update to authenticated
  using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "customers_delete_owner" on public.customers
  for delete to authenticated using ((select public.is_owner()));

create policy "vehicles_select" on public.vehicles
  for select to authenticated using ((select public.is_active_user()));
create policy "vehicles_insert" on public.vehicles
  for insert to authenticated with check ((select public.is_active_user()));
create policy "vehicles_update" on public.vehicles
  for update to authenticated
  using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "vehicles_delete_owner" on public.vehicles
  for delete to authenticated using ((select public.is_owner()));

revoke insert, update, delete on public.vehicle_owner_changes from authenticated;
create policy "vehicle_owner_changes_select" on public.vehicle_owner_changes
  for select to authenticated using ((select public.is_active_user()));
