-- Phase 4 · Database support for the intake flow and job screens.

-- ---------------------------------------------------------------------------
-- Vehicle filter: also match the OWNER's name / phone, so at intake typing the
-- customer's phone finds their car (and the vehicle list gets the same).
-- ---------------------------------------------------------------------------
create or replace function public.filter_vehicles(q text)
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
  v_phone   text;
  v_brands  text[];
  p_text    text;
  p_compact text;
begin
  if v_q is null then
    return query select * from public.vehicles v where v.deleted_at is null;
    return;
  end if;
  v_compact := regexp_replace(v_q, '[\s.\-/()+]', '', 'g');
  p_text := '%' || public.escape_like(v_q) || '%';
  p_compact := case when v_compact <> v_q then '%' || public.escape_like(v_compact) || '%' end;
  if q ~ '^[\s0-9๐-๙+().\-]+$' then
    v_phone := public.normalize_phone(q);
  end if;

  select coalesce(array_agg(b.name_en), '{}') into v_brands
  from public.vehicle_brands b
  where exists (select 1 from unnest(b.aliases) a where public.normalize_search_text(a) like p_text);

  return query
  select v.* from public.vehicles v
  where v.deleted_at is null
    and (v.search_text like p_text
         or (p_compact is not null and v.search_text like p_compact)
         or v.brand = any (v_brands)
         or exists (
           select 1 from public.customers c
           where c.id = v.customer_id
             and (c.search_text like p_text
                  or (v_phone is not null and c.search_text like '%' || v_phone || '%'))));
end;
$$;

-- ---------------------------------------------------------------------------
-- Job filter for the jobs list: job number / complaint / inspection, the
-- vehicle (plate, VIN, brand, model), the customer (name, phone) or invoice number.
-- ---------------------------------------------------------------------------
create function public.filter_jobs(q text)
returns setof public.jobs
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
  p_text    text;
  p_compact text;
begin
  if v_q is null then
    return query select * from public.jobs j where j.deleted_at is null;
    return;
  end if;
  v_compact := regexp_replace(v_q, '[\s.\-/()+]', '', 'g');
  p_text := '%' || public.escape_like(v_q) || '%';
  p_compact := case when v_compact <> v_q then '%' || public.escape_like(v_compact) || '%' end;
  if q ~ '^[\s0-9๐-๙+().\-]+$' then
    v_phone := public.normalize_phone(q);
  end if;

  return query
  select j.* from public.jobs j
  where j.deleted_at is null
    and (j.search_text like p_text
         or (p_compact is not null and j.search_text like p_compact)
         or exists (
           select 1 from public.vehicles v
           where v.id = j.vehicle_id
             and (v.search_text like p_text or (p_compact is not null and v.search_text like p_compact)))
         or exists (
           select 1 from public.customers c
           where c.id = j.customer_id
             and (c.search_text like p_text
                  or (v_phone is not null and c.search_text like '%' || v_phone || '%')))
         or exists (
           select 1 from public.invoices i
           where i.job_id = j.id and lower(i.invoice_number) like p_text));
end;
$$;

revoke execute on function public.filter_jobs(text) from public, anon;
grant execute on function public.filter_jobs(text) to authenticated;

-- Total of the repair items (for lists; money stays numeric).
create function public.job_items_total(j public.jobs)
returns numeric
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(i.line_total), 0) from public.job_items i where i.job_id = j.id;
$$;

revoke execute on function public.job_items_total(public.jobs) from public, anon;
grant execute on function public.job_items_total(public.jobs) to authenticated;

-- ---------------------------------------------------------------------------
-- Save the whole repair list of a job in ONE transaction: rows in p_items are
-- updated (by id) or inserted, in that order (sort_order = position); rows not
-- in p_items are deleted. Unchanged rows are not touched, so saving an
-- invoiced job without changes doesn't trip the invoice lock.
--   p_items: [{ "id"?: uuid, "type", "description", "quantity", "unit_price" }, …]
-- ---------------------------------------------------------------------------
create function public.save_job_items(p_job_id uuid, p_items jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_item     jsonb;
  v_position integer := 0;
  v_keep     uuid[] := '{}';
  v_id       uuid;
begin
  -- Lock the job: two people saving the same list are applied one after the other.
  perform 1 from public.jobs where id = p_job_id and deleted_at is null for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'job_not_found';
  end if;

  for v_item in select value from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    v_position := v_position + 1;
    v_id := nullif(v_item ->> 'id', '')::uuid;

    if v_id is not null and exists (select 1 from public.job_items where id = v_id and job_id = p_job_id) then
      update public.job_items
      set type = (v_item ->> 'type')::public.job_item_type,
          description = v_item ->> 'description',
          quantity = (v_item ->> 'quantity')::numeric,
          unit_price = (v_item ->> 'unit_price')::numeric,
          sort_order = v_position
      where id = v_id
        and (type, description, quantity, unit_price, sort_order) is distinct from (
          (v_item ->> 'type')::public.job_item_type, v_item ->> 'description',
          (v_item ->> 'quantity')::numeric, (v_item ->> 'unit_price')::numeric, v_position);
    else
      insert into public.job_items (job_id, type, description, quantity, unit_price, sort_order)
      values (
        p_job_id, (v_item ->> 'type')::public.job_item_type, v_item ->> 'description',
        (v_item ->> 'quantity')::numeric, (v_item ->> 'unit_price')::numeric, v_position)
      returning id into v_id;
    end if;
    v_keep := v_keep || v_id;
  end loop;

  delete from public.job_items where job_id = p_job_id and id <> all (v_keep);
end;
$$;

revoke execute on function public.save_job_items(uuid, jsonb) from public, anon;
grant execute on function public.save_job_items(uuid, jsonb) to authenticated;

-- Jobs list sorted by status then date.
create index jobs_status_received_idx on public.jobs (status, received_at desc) where deleted_at is null;

-- The vehicle's job that is still open (in the shop), as an embeddable relation:
-- .select('*, open_job(id, job_number, status)'). Used to warn at intake.
create function public.open_job(v public.vehicles)
returns setof public.jobs
rows 1
language sql
stable
set search_path = ''
as $$
  select * from public.jobs j
  where j.vehicle_id = v.id and j.deleted_at is null and j.status not in ('delivered', 'cancelled')
  order by j.received_at desc
  limit 1;
$$;

revoke execute on function public.open_job(public.vehicles) from public, anon;
grant execute on function public.open_job(public.vehicles) to authenticated;

-- Check a car in. job_number and customer_id (the vehicle's current owner) are
-- filled by the jobs trigger, so the API never has to send placeholders.
create function public.create_job(p_vehicle_id uuid, p_mileage_in integer, p_customer_complaint text default null)
returns public.jobs
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_job public.jobs;
begin
  insert into public.jobs (vehicle_id, mileage_in, customer_complaint)
  values (p_vehicle_id, p_mileage_in, p_customer_complaint)
  returning * into v_job;
  return v_job;
end;
$$;

revoke execute on function public.create_job(uuid, integer, text) from public, anon;
grant execute on function public.create_job(uuid, integer, text) to authenticated;
