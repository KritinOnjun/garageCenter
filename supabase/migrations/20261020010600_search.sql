-- Phase 2 · Global search ("search from any detail").
--
-- Thai has no spaces between words, so full-text search (tsvector) can't split
-- it. Instead every searchable table has a normalized search_text column with a
-- trigram (pg_trgm) GIN index, and queries use LIKE '%term%'. Checked on this
-- Postgres: trigrams are extracted from Thai words, combining marks included.
--
-- Speed: a broad term ("แอร์", "JOB-2026") can match tens of thousands of rows,
-- so each kind first takes at most 100 of the most recent matches, plus any
-- EXACT identifier match (plate, phone, VIN, job / invoice number) found through
-- its own index — and only those candidates are ranked. Benchmark:
-- supabase/perf/search-benchmark.sql (`pnpm db:bench`), target < 300 ms at 50k jobs.

create index customers_search_trgm on public.customers
  using gin (search_text extensions.gin_trgm_ops) where deleted_at is null;
create index vehicles_search_trgm on public.vehicles
  using gin (search_text extensions.gin_trgm_ops) where deleted_at is null;
create index jobs_search_trgm on public.jobs
  using gin (search_text extensions.gin_trgm_ops) where deleted_at is null;
create index invoices_number_trgm on public.invoices
  using gin (lower(invoice_number) extensions.gin_trgm_ops);
-- Brand-alias matches ("โตโยต้า" → Toyota) are exact matches on the canonical brand.
create index vehicles_brand_idx on public.vehicles (brand, updated_at desc) where deleted_at is null;
-- Most recent matching invoices first.
create index invoices_issued_at_idx on public.invoices (issued_at desc);

-- Fail loudly if a database ever can't build trigrams from Thai (e.g. a
-- different ctype): search would still be correct, but slow.
do $$
begin
  if coalesce(array_length(extensions.show_trgm('ที่อยู่'), 1), 0) = 0 then
    raise warning 'pg_trgm extracts no trigrams from Thai text on this database: search will not use indexes';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- search_all(q, max_results): up to max_results customers, vehicles and jobs.
--   kind           'customer' | 'vehicle' | 'job'
--   matched_field  column that matched (for highlighting), matched_text its value
--   meta           display data for the result row (UI formats/translates it)
--   rank           higher is better: exact identifier > prefix > substring
-- Runs as the caller, so RLS applies. Queries shorter than 2 characters return nothing.
-- ---------------------------------------------------------------------------
create function public.search_all(q text, max_results integer default 8)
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
  where public.normalize_search_text(b.name_th) like p_text
     or exists (select 1 from unnest(b.aliases) a where public.normalize_search_text(a) like p_text);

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
    (select i.job_id, i.invoice_number from public.invoices i
     where lower(i.invoice_number) like p_text
        or (p_compact is not null and lower(i.invoice_number) like p_compact)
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

comment on function public.search_all(text, integer) is
  'Global search across customers, vehicles and jobs (trigram LIKE on normalized text). RLS applies.';

revoke execute on function public.search_all(text, integer) from public, anon;
grant execute on function public.search_all(text, integer) to authenticated;
