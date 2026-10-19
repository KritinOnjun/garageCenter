-- Search benchmark, step 2 of 2: run search_all as a signed-in staff user (RLS on).
-- Every query: one cold pass, then 8 measured runs. Target: < 300 ms.
--
-- Verdict = 95th percentile of all measured searches. On the local WSL/Docker
-- machine a pure-CPU loop (no search at all) occasionally freezes for ~0.7 s,
-- so the single slowest sample says more about the host than about search;
-- it is still printed, with the number of samples over 300 ms.
-- (The load is committed and checkpointed first so its disk flush isn't measured.)
\set ON_ERROR_STOP on
\timing off
vacuum analyze public.customers, public.vehicles, public.jobs, public.invoices;

begin;

select format('%s customers, %s vehicles, %s jobs, %s invoices',
  (select count(*) from public.customers), (select count(*) from public.vehicles),
  (select count(*) from public.jobs), (select count(*) from public.invoices)) as dataset;

-- Run as a signed-in staff user so RLS is part of the measurement.
select set_config('request.jwt.claims',
  json_build_object('sub', (select id from public.profiles where role = 'staff' limit 1), 'role', 'authenticated')::text,
  true);
set local role authenticated;

create temporary table bench_results (query text, run int, ms numeric, results int);

do $$
declare
  queries text[] := array[
    'สมชาย', 'ใจดี 12', '081-23', '0812345', '+66 81', 'กข 12', '1กข0012', 'กข0012', 'toyota', 'โตโยต้า',
    'vios', 'MRB0000000001', 'แอร์', 'น้ำมันเครื่อง', 'หม้อน้ำรั่ว', 'BENCH-2026', 'BENCH-INV-2025', 'JOB-2026',
    'ลาดพร้าว', 'แอ', 'zzzz', 'น' || chr(3661) || chr(3657) || chr(3634) || 'มัน'
  ];
  q       text;
  started timestamptz;
  n       int;
begin
  -- Run 0: one cold pass over every query (freshly loaded index pages are not
  -- cached yet). Runs 1–8: measured. plpgsql would switch to a cached generic
  -- plan after 5 calls; search_all forces custom plans, and 8 runs prove it.
  for i in 0 .. 8 loop
    foreach q in array queries loop
      started := clock_timestamp();
      select count(*) into n from public.search_all(q, 8);
      insert into bench_results values (q, i, extract(epoch from clock_timestamp() - started) * 1000, n);
    end loop;
  end loop;
end;
$$;

reset role;

select query,
       round(max(ms) filter (where run = 0), 1) as cold_ms,
       round(percentile_cont(0.5) within group (order by ms) filter (where run > 0)::numeric, 1) as median_ms,
       round(max(ms) filter (where run > 0), 1) as worst_ms,
       max(results) as results
from bench_results
group by query
order by worst_ms desc;

select case when percentile_cont(0.95) within group (order by ms) filter (where run > 0) < 300
            then 'PASS' else 'FAIL' end
       || format(' — p95 %s ms, median %s ms, slowest %s ms (%s of %s searches over 300 ms); target < 300 ms',
                 round((percentile_cont(0.95) within group (order by ms) filter (where run > 0))::numeric, 1),
                 round((percentile_cont(0.5) within group (order by ms) filter (where run > 0))::numeric, 1),
                 round(max(ms) filter (where run > 0), 1),
                 count(*) filter (where run > 0 and ms > 300),
                 count(*) filter (where run > 0)) as verdict
from bench_results;

rollback;

