-- Phase 3 · Database support for the customer and vehicle screens.

-- ---------------------------------------------------------------------------
-- List filters: same matching rules as search_all (normalized text, phones
-- with or without dashes / +66, plates with or without spaces, brand aliases).
-- Set-returning, so the API can page and count:
--   supabase.rpc('filter_customers', { q }, { count: 'exact' }).order(...).range(...)
-- ---------------------------------------------------------------------------
create function public.filter_customers(q text)
returns setof public.customers
language plpgsql
stable
security invoker
set search_path = ''
set plan_cache_mode = force_custom_plan
as $$
declare
  v_q       text := public.normalize_search_text(q);
  v_compact text;
  v_phone   text;
begin
  if v_q is null then
    return query select * from public.customers c where c.deleted_at is null;
    return;
  end if;
  v_compact := regexp_replace(v_q, '[\s.\-/()+]', '', 'g');
  if q ~ '^[\s0-9๐-๙+().\-]+$' then
    v_phone := public.normalize_phone(q);
  end if;

  return query
  select c.* from public.customers c
  where c.deleted_at is null
    and (c.search_text like '%' || public.escape_like(v_q) || '%'
         or (v_compact <> v_q and c.search_text like '%' || public.escape_like(v_compact) || '%')
         or (v_phone is not null and c.search_text like '%' || v_phone || '%'));
end;
$$;

create function public.filter_vehicles(q text)
returns setof public.vehicles
language plpgsql
stable
security invoker
set search_path = ''
set plan_cache_mode = force_custom_plan
as $$
declare
  v_q       text := public.normalize_search_text(q);
  v_compact text;
  v_brands  text[];
begin
  if v_q is null then
    return query select * from public.vehicles v where v.deleted_at is null;
    return;
  end if;
  v_compact := regexp_replace(v_q, '[\s.\-/()+]', '', 'g');

  select coalesce(array_agg(b.name_en), '{}') into v_brands
  from public.vehicle_brands b
  where exists (select 1 from unnest(b.aliases) a
                where public.normalize_search_text(a) like '%' || public.escape_like(v_q) || '%');

  return query
  select v.* from public.vehicles v
  where v.deleted_at is null
    and (v.search_text like '%' || public.escape_like(v_q) || '%'
         or (v_compact <> v_q and v.search_text like '%' || public.escape_like(v_compact) || '%')
         or v.brand = any (v_brands));
end;
$$;

revoke execute on function public.filter_customers(text), public.filter_vehicles(text) from public, anon;
grant execute on function public.filter_customers(text), public.filter_vehicles(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Computed columns for the list tables (PostgREST "computed fields": select
-- them like columns, e.g. .select('*, vehicle_count')). RLS applies.
-- ---------------------------------------------------------------------------
create function public.vehicle_count(c public.customers)
returns bigint
language sql
stable
set search_path = ''
as $$
  select count(*) from public.vehicles v where v.customer_id = c.id and v.deleted_at is null;
$$;

create function public.customer_last_visit_at(c public.customers)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select max(j.received_at) from public.jobs j where j.customer_id = c.id and j.deleted_at is null;
$$;

create function public.vehicle_last_visit_at(v public.vehicles)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select max(j.received_at) from public.jobs j where j.vehicle_id = v.id and j.deleted_at is null;
$$;

-- Latest recorded mileage (also used to warn at intake when a new reading is lower).
create function public.vehicle_last_mileage(v public.vehicles)
returns integer
language sql
stable
set search_path = ''
as $$
  select j.mileage_in from public.jobs j
  where j.vehicle_id = v.id and j.deleted_at is null and j.status <> 'cancelled'
  order by j.received_at desc
  limit 1;
$$;

revoke execute on function public.vehicle_count(public.customers), public.customer_last_visit_at(public.customers),
  public.vehicle_last_visit_at(public.vehicles), public.vehicle_last_mileage(public.vehicles) from public, anon;
grant execute on function public.vehicle_count(public.customers), public.customer_last_visit_at(public.customers),
  public.vehicle_last_visit_at(public.vehicles), public.vehicle_last_mileage(public.vehicles) to authenticated;

-- Sorting the customer list by name in Thai order.
create index customers_full_name_idx on public.customers (full_name) where deleted_at is null;

-- ---------------------------------------------------------------------------
-- A customer who still owns a (live) vehicle can't be deleted: transfer or
-- delete the vehicle first, so no vehicle is left without an owner.
-- ---------------------------------------------------------------------------
create function private.customers_guard_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.deleted_at is not null and old.deleted_at is null
     and exists (select 1 from public.vehicles v where v.customer_id = new.id and v.deleted_at is null) then
    raise exception using errcode = 'P0001', message = 'customer_has_vehicles';
  end if;
  return new;
end;
$$;

create trigger customers_guard_delete
  before update of deleted_at on public.customers
  for each row execute function private.customers_guard_delete();

-- A vehicle can only be assigned to a live customer.
create function private.vehicles_guard_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (tg_op = 'INSERT' or new.customer_id is distinct from old.customer_id)
     and exists (select 1 from public.customers c where c.id = new.customer_id and c.deleted_at is not null) then
    raise exception using errcode = 'P0001', message = 'customer_deleted';
  end if;
  return new;
end;
$$;

create trigger vehicles_guard_owner
  before insert or update of customer_id on public.vehicles
  for each row execute function private.vehicles_guard_owner();

-- ---------------------------------------------------------------------------
-- New vehicle, optionally with a new owner, in ONE transaction: if the vehicle
-- fails (e.g. duplicate plate), the new customer is not left behind.
-- Runs as the caller (RLS and audit stamping apply).
-- ---------------------------------------------------------------------------
create function public.create_vehicle(p_vehicle jsonb, p_new_customer jsonb default null)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_customer_id uuid := nullif(p_vehicle ->> 'customer_id', '')::uuid;
  v_vehicle_id  uuid;
begin
  if p_new_customer is not null then
    insert into public.customers (full_name, address, phone_1, phone_2, tax_id, tax_branch, note)
    values (
      p_new_customer ->> 'full_name', p_new_customer ->> 'address',
      p_new_customer ->> 'phone_1', p_new_customer ->> 'phone_2',
      p_new_customer ->> 'tax_id', p_new_customer ->> 'tax_branch', p_new_customer ->> 'note')
    returning id into v_customer_id;
  end if;

  insert into public.vehicles (customer_id, brand, model, year, color, vin, plate_type,
                               plate_number, plate_province, note)
  values (
    v_customer_id, p_vehicle ->> 'brand', p_vehicle ->> 'model',
    (p_vehicle ->> 'year')::integer, p_vehicle ->> 'color', p_vehicle ->> 'vin',
    coalesce(p_vehicle ->> 'plate_type', 'normal')::public.plate_type,
    p_vehicle ->> 'plate_number', p_vehicle ->> 'plate_province', p_vehicle ->> 'note')
  returning id into v_vehicle_id;

  return v_vehicle_id;
end;
$$;

revoke execute on function public.create_vehicle(jsonb, jsonb) from public, anon;
grant execute on function public.create_vehicle(jsonb, jsonb) to authenticated;
