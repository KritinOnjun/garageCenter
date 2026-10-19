-- Search benchmark, step 1 of 2: load 10k customers / 15k vehicles / 50k jobs /
-- ~30k invoices and commit. Run everything with `pnpm db:bench` (scripts/db-bench.sh):
--   cleanup → this file → CHECKPOINT → search-benchmark-run.sql → cleanup
\set ON_ERROR_STOP on
\timing off


begin;

select setseed(0.42);

create temporary table bench_words (kind text, word text);
insert into bench_words values
  ('first','สมชาย'),('first','สมศรี'),('first','ประเสริฐ'),('first','วิไล'),('first','ณัฐพล'),('first','อรอุมา'),
  ('first','ธนากร'),('first','กาญจนา'),('first','วีระพงษ์'),('first','พิมพ์ชนก'),('first','สุภาพร'),('first','อนุชา'),
  ('first','ศิริพร'),('first','ชัยวัฒน์'),('first','รัตนา'),('first','ปิยะพงษ์'),('first','จิราพร'),('first','ภานุวัฒน์'),
  ('last','ใจดี'),('last','วงศ์สวัสดิ์'),('last','ศรีสุข'),('last','ทองดี'),('last','แก้วมณี'),('last','พรหมมา'),
  ('last','บุญมา'),('last','สายทอง'),('last','จันทร์เพ็ญ'),('last','ศรีวงศ์'),('last','รุ่งเรือง'),('last','มีสุข'),
  ('area','ลาดพร้าว'),('area','บางนา'),('area','นนทบุรี'),('area','ปทุมธานี'),('area','บางพลี'),('area','รามคำแหง'),
  ('area','บางซื่อ'),('area','ชลบุรี'),('area','บางแค'),('area','ห้วยขวาง'),('area','หลักสี่'),('area','สวนหลวง'),
  ('complaint','แอร์ไม่เย็น'),('complaint','เบรกมีเสียงดัง'),('complaint','เปลี่ยนน้ำมันเครื่อง'),('complaint','ยางรั่ว'),
  ('complaint','ช่วงล่างมีเสียง'),('complaint','สตาร์ทไม่ติด'),('complaint','ไฟหน้าไม่ติด'),('complaint','น้ำมันเครื่องรั่วซึม'),
  ('complaint','หม้อน้ำรั่ว'),('complaint','เกียร์กระตุก'),('complaint','พวงมาลัยสั่น'),('complaint','ไฟเช็คเอนจิ้นโชว์'),
  ('letters','กข'),('letters','ขค'),('letters','กม'),('letters','บธ'),('letters','ฒต'),('letters','กร'),('letters','ผจ'),
  ('letters','กษ'),('letters','ฆฆ'),('letters','กล'),('letters','ฒษ'),('letters','กพ'),('letters','กฉ'),('letters','ขบ');

create temporary table bench_lists as
select array_agg(word) filter (where kind = 'first') as first_names,
       array_agg(word) filter (where kind = 'last') as last_names,
       array_agg(word) filter (where kind = 'area') as areas,
       array_agg(word) filter (where kind = 'complaint') as complaints,
       array_agg(word) filter (where kind = 'letters') as letters
from bench_words;

-- Random element of an array (cheap: no sorting per row).
create function pg_temp.pick(words text[]) returns text language sql volatile as
  $$ select words[1 + floor(random() * array_length(words, 1))::int] $$;

insert into public.customers (full_name, address, phone_1, note)
select pg_temp.pick(l.first_names) || ' ' || pg_temp.pick(l.last_names) || ' ' || g,
       g || '/' || (g % 99) || ' ซอย ' || (g % 120) || ' ' || pg_temp.pick(l.areas),
       '08' || (1 + g % 9) || '-' || lpad((g * 7919 % 1000)::text, 3, '0') || '-' || lpad((g % 10000)::text, 4, '0'),
       'bench'
from generate_series(1, 10000) g
cross join bench_lists l;

create temporary table bench_ids as
select (select array_agg(id) from public.customers) as customers;

insert into public.vehicles (customer_id, brand, model, year, color, vin, plate_number, plate_province)
select ids.customers[1 + floor(random() * array_length(ids.customers, 1))::int],
       m.brand, m.model, 2005 + (g % 21), (array['ขาว','ดำ','เทา','แดง','น้ำเงิน'])[1 + g % 5],
       'MRB' || lpad(g::text, 14, '0'),
       (g % 9 + 1) || pg_temp.pick(l.letters) || ' ' || lpad((g % 9999 + 1)::text, 4, '0'),
       (array['กรุงเทพมหานคร','นนทบุรี','ปทุมธานี','สมุทรปราการ','ชลบุรี','เชียงใหม่'])[1 + (g / 9999) % 6]
from generate_series(1, 15000) g
cross join bench_ids ids
cross join bench_lists l
join (values (0,'Toyota','Vios'),(1,'Honda','City'),(2,'Isuzu','D-Max'),(3,'Mitsubishi','Triton'),
             (4,'Nissan','Almera'),(5,'Mazda','2'),(6,'Ford','Ranger'),(7,'MG','ZS')) m(k, brand, model)
  on m.k = g % 8
on conflict do nothing;

update bench_ids set customers = (select array_agg(id) from public.vehicles);  -- reuse as vehicle ids

-- Bulk load jobs and invoices with triggers off (session_replication_role =
-- replica) and numbers assigned directly. Through the triggers, 50k inserts in
-- ONE transaction re-update the same monthly counter row 50k times, and every
-- lookup walks all its row versions (minutes of load time). Real check-ins are
-- one short transaction each and never hit this.
set local session_replication_role = replica;

insert into public.jobs (job_number, vehicle_id, customer_id, received_at, mileage_in,
                         customer_complaint, inspection_report, status, completed_at, delivered_at)
select 'BENCH-' || to_char(x.received_at at time zone 'Asia/Bangkok', 'YYYYMM') || '-'
         || lpad((row_number() over (partition by to_char(x.received_at at time zone 'Asia/Bangkok', 'YYYYMM')
                                     order by x.received_at))::text, 5, '0'),
       x.vehicle_id, v.customer_id, x.received_at, x.mileage, x.complaint, x.report,
       'delivered', x.received_at + interval '5 hours', x.received_at + interval '1 day'
from (
  select ids.customers[1 + floor(random() * array_length(ids.customers, 1))::int] as vehicle_id,
         now() - (g % 900) * interval '1 day' - (g % 600) * interval '1 minute' as received_at,
         10000 + g as mileage,
         pg_temp.pick(l.complaints) || ' ' || pg_temp.pick(l.complaints) as complaint,
         'ตรวจพบ ' || pg_temp.pick(l.complaints) || ' แนะนำซ่อม ' || g as report
  from generate_series(1, 50000) g
  cross join bench_ids ids
  cross join bench_lists l
) x
join public.vehicles v on v.id = x.vehicle_id;

insert into public.invoices (job_id, invoice_number, subtotal, total, issued_at, snapshot,
                             payment_status, paid_amount)
select j.id,
       'BENCH-INV-' || to_char(j.received_at at time zone 'Asia/Bangkok', 'YYYYMM') || '-'
         || lpad((row_number() over (partition by to_char(j.received_at at time zone 'Asia/Bangkok', 'YYYYMM')
                                     order by j.received_at))::text, 5, '0'),
       1000, 1000, j.completed_at, '{}', 'paid', 1000
from public.jobs j
where j.job_number like 'BENCH-%' and random() < 0.6;

set local session_replication_role = origin;

commit;

