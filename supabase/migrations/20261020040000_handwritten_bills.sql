-- Phase 5 · Bills are handwritten on paper: the app RECORDS them (no printing, no VAT).
--
-- record_bill() stores the amount as written (pre-filled in the UI from the repair
-- items), the number from the paper bill book (optional), the date and a note.
-- The system still assigns its own INV-YYYYMM-0001 so every bill is findable.
-- Payments, the repair-items lock and voiding work as before.

alter table public.invoices
  add column paper_number text check (char_length(btrim(paper_number)) between 1 and 50),
  add column note text check (char_length(note) <= 1000);

comment on column public.invoices.paper_number is 'Number written on the paper bill (bill book), as typed. Not unique: books can repeat.';

create index invoices_paper_number_trgm on public.invoices
  using gin (lower(paper_number) extensions.gin_trgm_ops) where paper_number is not null;

-- Customer / vehicle / job details at the time of the bill (shared by issue/record).
create function private.bill_snapshot(p_job public.jobs)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'customer', (select jsonb_build_object(
        'full_name', c.full_name, 'address', c.address, 'phone_1', c.phone_1, 'phone_2', c.phone_2,
        'tax_id', c.tax_id, 'tax_branch', c.tax_branch)
      from public.customers c where c.id = p_job.customer_id),
    'vehicle', (select jsonb_build_object(
        'brand', v.brand, 'model', v.model, 'year', v.year, 'color', v.color, 'vin', v.vin,
        'plate_type', v.plate_type, 'plate_number', v.plate_number, 'plate_province', v.plate_province)
      from public.vehicles v where v.id = p_job.vehicle_id),
    'job', jsonb_build_object(
      'job_number', p_job.job_number, 'received_at', p_job.received_at, 'mileage_in', p_job.mileage_in),
    'items_total', (select coalesce(sum(i.line_total), 0) from public.job_items i where i.job_id = p_job.id)
  );
$$;

-- Record the handwritten bill of a job. p_issued_on: the date on the paper bill
-- (Bangkok); today keeps the current time, other days are stored at 12:00 Bangkok.
create function public.record_bill(
  p_job_id       uuid,
  p_total        numeric,
  p_paper_number text default null,
  p_issued_on    date default null,
  p_note         text default null
)
returns public.invoices
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job       public.jobs;
  v_today     date := (now() at time zone 'Asia/Bangkok')::date;
  v_issued_at timestamptz;
  v_invoice   public.invoices;
begin
  if not public.is_active_user() then
    raise exception using errcode = '42501', message = 'not_allowed';
  end if;

  select * into v_job from public.jobs where id = p_job_id and deleted_at is null for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'job_not_found';
  end if;
  if v_job.status = 'cancelled' then
    raise exception using errcode = 'P0001', message = 'job_cancelled';
  end if;
  if exists (select 1 from public.invoices where job_id = p_job_id and status = 'issued') then
    raise exception using errcode = 'P0001', message = 'job_already_invoiced';
  end if;
  if p_total is null or p_total < 0 or p_total > 9999999999.99 or p_total <> round(p_total, 2) then
    raise exception using errcode = '22023', message = 'bill_total_invalid';
  end if;
  if p_issued_on is not null and (p_issued_on > v_today or p_issued_on < v_job.received_at::date - 1) then
    raise exception using errcode = '22023', message = 'bill_date_invalid';
  end if;

  v_issued_at := case
    when p_issued_on is null or p_issued_on = v_today then now()
    else (p_issued_on + time '12:00') at time zone 'Asia/Bangkok'
  end;

  insert into public.invoices (
    job_id, invoice_number, subtotal, discount, vat_rate, vat_inclusive, vat_amount, total,
    issued_at, snapshot, paper_number, note
  )
  values (
    p_job_id, private.next_document_number('INV', v_issued_at),
    p_total, 0, 0, false, 0, p_total,
    v_issued_at, private.bill_snapshot(v_job),
    nullif(btrim(p_paper_number), ''), nullif(btrim(p_note), '')
  )
  returning * into v_invoice;

  -- Keep a copy of the repair list as it was when the bill was written.
  insert into public.invoice_items (invoice_id, type, description, quantity, unit_price, line_total, sort_order)
  select v_invoice.id, type, description, quantity, unit_price, line_total,
         row_number() over (order by sort_order, created_at, id)
  from public.job_items where job_id = p_job_id;

  return v_invoice;
end;
$$;

revoke execute on function public.record_bill(uuid, numeric, text, date, text) from public, anon;
grant execute on function public.record_bill(uuid, numeric, text, date, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Bills list: search by system / paper number, customer name or phone, plate, job number.
-- ---------------------------------------------------------------------------
create function public.filter_invoices(q text)
returns setof public.invoices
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
    return query select * from public.invoices;
    return;
  end if;
  v_compact := regexp_replace(v_q, '[\s.\-/()+]', '', 'g');
  p_text := '%' || public.escape_like(v_q) || '%';
  p_compact := case when v_compact <> v_q then '%' || public.escape_like(v_compact) || '%' end;
  if q ~ '^[\s0-9๐-๙+().\-]+$' then
    v_phone := public.normalize_phone(q);
  end if;

  return query
  select i.* from public.invoices i
  join public.jobs j on j.id = i.job_id
  where lower(i.invoice_number) like p_text
     or lower(i.paper_number) like p_text
     or (p_compact is not null and (lower(i.invoice_number) like p_compact or lower(i.paper_number) like p_compact))
     or lower(j.job_number) like p_text
     or exists (select 1 from public.customers c where c.id = j.customer_id
                and (c.search_text like p_text or (v_phone is not null and c.search_text like '%' || v_phone || '%')))
     or exists (select 1 from public.vehicles v where v.id = j.vehicle_id
                and (v.search_text like p_text or (p_compact is not null and v.search_text like p_compact)));
end;
$$;

revoke execute on function public.filter_invoices(text) from public, anon;
grant execute on function public.filter_invoices(text) to authenticated;

-- Outstanding balance (total − paid) for lists and the dashboard.
create function public.balance(i public.invoices)
returns numeric
language sql
stable
set search_path = ''
as $$
  select case when i.status = 'void' then 0 else i.total - i.paid_amount end;
$$;

revoke execute on function public.balance(public.invoices) from public, anon;
grant execute on function public.balance(public.invoices) to authenticated;

-- ---------------------------------------------------------------------------
-- Global search: also find jobs by the paper bill number.
-- ---------------------------------------------------------------------------
create or replace function public.search_all(q text, max_results integer default 8)
returns table (
  kind          text,
  id            uuid,
  title         text,
  matched_field text,
  matched_text  text,
  meta          jsonb,
  rank          real
)
language plpgsql
stable
security invoker
set search_path = ''
-- Always plan for the actual search term. After 5 calls plpgsql may switch to a
-- generic plan that can't see the term's selectivity; for a rare term it then
-- walks every row newest-first ("zzzz": ~0.7 s instead of ~50 ms at 50k jobs).
set plan_cache_mode = force_custom_plan
as $$
declare
  c_pool    constant integer := 100;  -- candidates ranked per kind
  v_limit   integer := least(greatest(coalesce(max_results, 8), 1), 50);
  v_q       text := public.normalize_search_text(q);
  v_compact text;
  v_phone   text;
  v_plate   text := public.normalize_plate(q);
  v_vin     text := public.normalize_vin(q);
  v_number  text := upper(btrim(q));
  p_text    text;
  p_prefix  text;
  p_compact text;
  p_phone   text;
  v_brands  text[];
begin
  if v_q is null or char_length(v_q) < 2 then
    return;
  end if;

  v_compact := regexp_replace(v_q, '[\s.\-/()+]', '', 'g');
  p_text := '%' || public.escape_like(v_q) || '%';
  p_prefix := public.escape_like(v_q) || '%';
  p_compact := case when v_compact <> v_q and char_length(v_compact) >= 2
                    then '%' || public.escape_like(v_compact) || '%' end;
  -- Phone-like input ("081-234 5678", "+66 81…"): compare digits only.
  if q ~ '^[\s0-9๐-๙+().\-]+$' then
    v_phone := public.normalize_phone(q);
    if char_length(v_phone) >= 3 then
      p_phone := '%' || v_phone || '%';
    else
      v_phone := null;
    end if;
  end if;

  -- Brand names typed in Thai or by alias ("โตโยต้า", "เบนซ์") → canonical brand.
  select coalesce(array_agg(b.name_en), '{}') into v_brands
  from public.vehicle_brands b
  where exists (select 1 from unnest(b.aliases) a where public.normalize_search_text(a) like p_text);

  -- Customers ---------------------------------------------------------------
  return query
  with cand as (
    (select c.id from public.customers c
     where c.deleted_at is null
       and (c.search_text like p_text
            or (p_compact is not null and c.search_text like p_compact)
            or (p_phone is not null and c.search_text like p_phone))
     order by c.updated_at desc
     limit c_pool)
    union
    (select c.id from public.customers c
     where c.deleted_at is null and v_phone is not null
       and (c.phone_1_digits = v_phone or c.phone_2_digits = v_phone))
  ), scored as (
    select c.id, c.full_name, c.phone_1, c.phone_2, c.updated_at, m.field, m.value,
      (case
         when m.field in ('phone_1', 'phone_2') and public.normalize_phone(m.value) = v_phone then 3
         when public.normalize_search_text(m.value) like p_prefix then 1
         else 0
       end
       + extensions.similarity(v_q, coalesce(public.normalize_search_text(m.value), '')))::real as score
    from cand
    join public.customers c on c.id = cand.id
    cross join lateral (
      select f.field, f.value from (values
        (1, 'full_name', c.full_name),
        (2, 'phone_1', c.phone_1),
        (3, 'phone_2', c.phone_2),
        (4, 'address', c.address),
        (5, 'tax_id', c.tax_id)
      ) f(priority, field, value)
      where f.value is not null
        and (public.normalize_search_text(f.value) like p_text
             or (p_compact is not null and public.normalize_search_text(f.value) like p_compact)
             or (p_phone is not null and f.field in ('phone_1', 'phone_2')
                 and public.normalize_phone(f.value) like p_phone))
      order by f.priority
      limit 1
    ) m
  )
  select 'customer'::text, s.id, s.full_name, s.field, s.value,
         jsonb_build_object('phone_1', s.phone_1, 'phone_2', s.phone_2),
         s.score
  from scored s
  order by s.score desc, s.updated_at desc
  limit v_limit;

  -- Vehicles ----------------------------------------------------------------
  return query
  with cand as (
    (select v.id from public.vehicles v
     where v.deleted_at is null
       and (v.search_text like p_text or (p_compact is not null and v.search_text like p_compact))
     order by v.updated_at desc
     limit c_pool)
    union
    (select v.id from public.vehicles v
     where v.deleted_at is null and v.brand = any (v_brands)
     order by v.updated_at desc
     limit c_pool)
    union
    (select v.id from public.vehicles v
     where v.deleted_at is null and (v.plate_compact = v_plate or v.vin = v_vin))
  ), scored as (
    select v.id, v.brand, v.model, v.year, v.color, v.plate_type, v.plate_number,
      v.plate_province, v.customer_id, v.updated_at, m.field, m.value,
      (case
         when m.field = 'plate_number' and v.plate_compact = v_plate then 3
         when m.field = 'vin' and v.vin = v_vin then 3
         when m.field = 'plate_number' and v.plate_compact like public.escape_like(v_plate) || '%' then 2
         when public.normalize_search_text(m.value) like p_prefix then 1
         else 0
       end
       + extensions.similarity(v_q, coalesce(public.normalize_search_text(m.value), '')))::real as score
    from cand
    join public.vehicles v on v.id = cand.id
    cross join lateral (
      select f.field, f.value from (values
        (1, 'plate_number', v.plate_number),
        (2, 'vin', v.vin),
        (3, 'brand', v.brand),
        (4, 'model', v.model),
        (5, 'plate_province', v.plate_province),
        (6, 'color', v.color)
      ) f(priority, field, value)
      where f.value is not null
        and (public.normalize_search_text(f.value) like p_text
             or (f.field = 'plate_number'
                 and (lower(v.plate_compact) like p_text
                      or (p_compact is not null and lower(v.plate_compact) like p_compact)))
             or (f.field = 'vin' and p_compact is not null and lower(f.value) like p_compact)
             or (f.field = 'brand' and f.value = any (v_brands)))
      order by f.priority
      limit 1
    ) m
    order by score desc, v.updated_at desc
    limit v_limit
  )
  select 'vehicle'::text, s.id,
         coalesce(s.plate_number, s.brand || ' ' || s.model),
         s.field, s.value,
         jsonb_build_object(
           'brand', s.brand, 'model', s.model, 'year', s.year, 'color', s.color,
           'plate_type', s.plate_type, 'plate_number', s.plate_number,
           'plate_province', s.plate_province, 'customer_name', c.full_name),
         s.score
  from scored s
  join public.customers c on c.id = s.customer_id
  order by s.score desc, s.updated_at desc;

  -- Jobs (incl. invoice numbers) --------------------------------------------
  return query
  with job_cand as (
    (select j.id from public.jobs j
     where j.deleted_at is null
       and (j.search_text like p_text or (p_compact is not null and j.search_text like p_compact))
     order by j.received_at desc
     limit c_pool)
    union
    (select j.id from public.jobs j where j.job_number = v_number and j.deleted_at is null)
  ), invoice_cand as (
    -- System bill number, or the number written on the paper bill (shown as the match).
    (select i.job_id,
            case when lower(i.invoice_number) like p_text
                   or (p_compact is not null and lower(i.invoice_number) like p_compact)
                 then i.invoice_number else i.paper_number end as invoice_number
     from public.invoices i
     where lower(i.invoice_number) like p_text
        or (p_compact is not null and lower(i.invoice_number) like p_compact)
        or lower(i.paper_number) like p_text
        or (p_compact is not null and lower(i.paper_number) like p_compact)
     order by i.issued_at desc
     limit c_pool)
    union
    (select i.job_id, i.invoice_number from public.invoices i where i.invoice_number = v_number)
  ), hits as (
    select j.id, j.job_number, j.customer_complaint, j.inspection_report, j.received_at,
           j.status, j.vehicle_id, j.customer_id, null::text as invoice_number
    from job_cand jc join public.jobs j on j.id = jc.id
    union all
    select j.id, j.job_number, j.customer_complaint, j.inspection_report, j.received_at,
           j.status, j.vehicle_id, j.customer_id, ic.invoice_number
    from invoice_cand ic join public.jobs j on j.id = ic.job_id and j.deleted_at is null
  ), scored as (
    select distinct on (h.id) h.*, m.field, m.value,
      (case
         when m.field in ('job_number', 'invoice_number') and upper(m.value) = v_number then 3
         when m.field in ('job_number', 'invoice_number') then 2
         else 0
       end)::real as score
    from hits h
    cross join lateral (
      select f.field, f.value from (values
        (1, 'invoice_number', h.invoice_number),
        (2, 'job_number', h.job_number),
        (3, 'customer_complaint', h.customer_complaint),
        (4, 'inspection_report', h.inspection_report)
      ) f(priority, field, value)
      where f.value is not null
        and (public.normalize_search_text(f.value) like p_text
             or (p_compact is not null and public.normalize_search_text(f.value) like p_compact))
      order by f.priority
      limit 1
    ) m
    order by h.id, (h.invoice_number is null)
  ), top as (
    select * from scored s order by s.score desc, s.received_at desc limit v_limit
  )
  select 'job'::text, t.id, t.job_number, t.field, t.value,
         jsonb_build_object(
           'status', t.status, 'received_at', t.received_at,
           'plate_number', v.plate_number, 'plate_province', v.plate_province,
           'brand', v.brand, 'model', v.model, 'customer_name', c.full_name,
           'invoice_number', t.invoice_number),
         t.score
  from top t
  join public.vehicles v on v.id = t.vehicle_id
  join public.customers c on c.id = t.customer_id
  order by t.score desc, t.received_at desc;
end;
$$;

