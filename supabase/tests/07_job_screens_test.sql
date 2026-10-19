-- Phase 4: vehicle search by owner, job filter, items total, save_job_items.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-4000-8000-00000000000f', 'p4_staff@garage.local', '{"display_name":"S"}');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000f","role":"authenticated"}', true);

insert into public.customers (id, full_name, phone_1) values
  ('00000000-0000-4000-8000-0000000000a1', 'เจ้าของ งานพิเศษสี่', '087-444-4141');
insert into public.vehicles (id, customer_id, brand, model, plate_number, plate_province) values
  ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000a1', 'Nissan', 'Kicks', '4ฮฮ 4141', 'ตรัง');
insert into public.jobs (id, vehicle_id, mileage_in, customer_complaint) values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000b1', 4000, 'ไฟเลี้ยวกระพริบเร็วผิดปกติ');

set local role authenticated;

-- Vehicle search by owner
select is((select count(*)::int from filter_vehicles('0874444141')), 1, 'filter_vehicles finds a car by its owner''s phone');
select is((select count(*)::int from filter_vehicles('งานพิเศษสี่')), 1, 'filter_vehicles finds a car by its owner''s name');

-- Job filter
select is((select count(*)::int from filter_jobs('กระพริบเร็ว')), 1, 'filter_jobs by complaint');
select is((select count(*)::int from filter_jobs('4ฮฮ4141')), 1, 'filter_jobs by plate without the space');
select is((select count(*)::int from filter_jobs('087-444-4141')), 1, 'filter_jobs by customer phone');
select is((select count(*)::int from filter_jobs('งานพิเศษสี่')), 1, 'filter_jobs by customer name');

-- save_job_items: insert, order, total
select lives_ok($$ select save_job_items('00000000-0000-4000-8000-0000000000c1', '[
  {"type":"part","description":"รีเลย์ไฟเลี้ยว","quantity":1,"unit_price":350},
  {"type":"labor","description":"ค่าแรงตรวจระบบไฟ","quantity":1.5,"unit_price":300}]') $$, 'save new items');
select is((select array_agg(description order by sort_order) from job_items where job_id = '00000000-0000-4000-8000-0000000000c1'),
  array['รีเลย์ไฟเลี้ยว', 'ค่าแรงตรวจระบบไฟ'], 'items keep the given order');
select is((select job_items_total(j) from jobs j where j.id = '00000000-0000-4000-8000-0000000000c1'), 800.00::numeric,
  'job_items_total');

-- Reorder + edit + delete + insert in one call
select save_job_items('00000000-0000-4000-8000-0000000000c1', jsonb_build_array(
  jsonb_build_object('id', (select id from job_items where description = 'ค่าแรงตรวจระบบไฟ'),
    'type', 'labor', 'description', 'ค่าแรงตรวจระบบไฟ', 'quantity', 2, 'unit_price', 300),
  jsonb_build_object('type', 'other', 'description', 'น้ำยาทำความสะอาดขั้วไฟ', 'quantity', 1, 'unit_price', 80)));
select is((select array_agg(description || ':' || line_total order by sort_order) from job_items
           where job_id = '00000000-0000-4000-8000-0000000000c1'),
  array['ค่าแรงตรวจระบบไฟ:600.00', 'น้ำยาทำความสะอาดขั้วไฟ:80.00'],
  'edited, reordered, removed and added in one save');

-- Locked by invoice; an unchanged save still works
select public.issue_invoice('00000000-0000-4000-8000-0000000000c1', 0, 0, false);
select lives_ok(format($$ select save_job_items('00000000-0000-4000-8000-0000000000c1', %L) $$,
  (select jsonb_agg(jsonb_build_object('id', id, 'type', type, 'description', description,
                                       'quantity', quantity, 'unit_price', unit_price) order by sort_order)
   from job_items where job_id = '00000000-0000-4000-8000-0000000000c1')),
  'saving an invoiced job without changes is allowed');
select throws_ok($$ select save_job_items('00000000-0000-4000-8000-0000000000c1', '[]') $$,
  'P0001', 'job_items_locked_by_invoice', 'changing items of an invoiced job is refused');

select throws_ok($$ select save_job_items(gen_random_uuid(), '[]') $$, 'P0002', 'job_not_found', 'unknown job');

reset role;
select * from finish();
rollback;
