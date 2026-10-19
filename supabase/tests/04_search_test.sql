-- search_all: matching rules, normalization, ranking and access.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-4000-8000-00000000000f', 'search_staff@garage.local', '{"display_name":"S"}');
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-00000000000f","role":"authenticated"}', true);

insert into public.customers (id, full_name, phone_1, phone_2, address) values
  ('00000000-0000-4000-8000-0000000000a1', 'ทดสอบ ค้นหาเจอ', '081-777-1234', '02-111-2222', 'ซอยทดสอบ 99'),
  ('00000000-0000-4000-8000-0000000000a2', 'ลูกค้า ลบแล้ว', '081-777-9999', null, null);
update public.customers set deleted_at = now() where id = '00000000-0000-4000-8000-0000000000a2';
insert into public.vehicles (id, customer_id, brand, model, vin, plate_number, plate_province) values
  ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000a1', 'Mercedes-Benz', 'C200',
   'WDD2050421R999999', '7ฮฮ 7979', 'ภูเก็ต');
insert into public.jobs (id, vehicle_id, mileage_in, customer_complaint) values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000b1', 1000,
   'ทำสีลายช้างคำราม รองพื้นกันสนิม 100% ทั้งคัน');

set local role authenticated;

select is((select matched_field from search_all('ค้นหาเจอ') where kind = 'customer'), 'full_name', 'finds by name');
select is((select id from search_all('0817771234') where kind = 'customer' limit 1),
  '00000000-0000-4000-8000-0000000000a1'::uuid, 'finds by phone without dashes');
select is((select matched_field from search_all('+66 81 777 1234') where kind = 'customer' limit 1), 'phone_1',
  'finds by +66 phone');
select is((select rank from search_all('081-777-1234') where kind = 'customer' limit 1) >= 3, true,
  'an exact phone match ranks first');
select is((select matched_field from search_all('2111') where kind = 'customer' limit 1), 'phone_2',
  'finds by second phone');
select is_empty($$ select 1 from search_all('ลบแล้ว') $$, 'soft-deleted customers are not found');

select is((select matched_field from search_all('7ฮฮ7979') where kind = 'vehicle'), 'plate_number',
  'finds a plate typed without the space');
select is((select matched_field from search_all('ฮฮ 79') where kind = 'vehicle'), 'plate_number',
  'finds a partial plate');
select is((select matched_field from search_all('wdd205') where kind = 'vehicle'), 'vin', 'finds by VIN (any case)');
select is((select matched_field from search_all('เบนซ์') where kind = 'vehicle'), 'brand',
  'Thai brand alias finds Mercedes-Benz');
select is((select matched_field from search_all('โตโยต้า') where kind = 'vehicle' limit 1), 'brand',
  'Thai brand name (search-only alias) finds Toyota');
select is((select matched_field from search_all('ภูเก็ต') where kind = 'vehicle'), 'plate_province',
  'finds by province');
select is((select meta ->> 'customer_name' from search_all('7ฮฮ7979') where kind = 'vehicle'), 'ทดสอบ ค้นหาเจอ',
  'vehicle results include the owner name');

-- "ทำสีลายช้าง" typed with ำ as nikhahit + sara aa (ํ + า).
select is((select matched_field from search_all('ท' || chr(3661) || chr(3634) || 'สีลายช้าง')
           where kind = 'job' and id = '00000000-0000-4000-8000-0000000000c1'), 'customer_complaint',
  'mistyped สระอำ still finds the complaint');
select is((select matched_field from search_all((select job_number from jobs
           where id = '00000000-0000-4000-8000-0000000000c1')) where kind = 'job'), 'job_number',
  'finds by exact job number');
select is((select count(*)::int from search_all('100%') where kind = 'job'), 1,
  '% in the query is literal, not a wildcard');
select is_empty($$ select 1 from search_all('ท') $$, 'one-character queries return nothing');
select is_empty($$ select 1 from search_all('   ') $$, 'blank queries return nothing');

reset role;
select throws_ok($$ set local role anon; select * from search_all('ทดสอบ') $$, '42501', null,
  'anon cannot search');

select * from finish();
rollback;
