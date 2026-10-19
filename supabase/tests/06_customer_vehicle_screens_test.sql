-- Phase 3: list filters, computed columns, delete guards and create_vehicle.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-4000-8000-00000000000f', 'p3_staff@garage.local', '{"display_name":"S"}');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000f","role":"authenticated"}', true);

insert into public.customers (id, full_name, phone_1, phone_2) values
  ('00000000-0000-4000-8000-0000000000a1', 'ลูกค้า ตัวกรองพิเศษ', '089-555-1212', null),
  ('00000000-0000-4000-8000-0000000000a2', 'ลูกค้า ไม่มีรถพิเศษ', '089-555-3434', '02-999-8888');
insert into public.vehicles (id, customer_id, brand, model, plate_number, plate_province) values
  ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000a1', 'Mitsubishi', 'Xpander', '5ฮฮ 5151', 'ตราด');
insert into public.jobs (vehicle_id, mileage_in, received_at) values
  ('00000000-0000-4000-8000-0000000000b1', 12000, '2030-01-10T03:00:00Z'),
  ('00000000-0000-4000-8000-0000000000b1', 15000, '2030-06-10T03:00:00Z');
insert into public.jobs (vehicle_id, mileage_in, received_at, status) values
  ('00000000-0000-4000-8000-0000000000b1', 99999, '2030-07-01T03:00:00Z', 'cancelled');

set local role authenticated;

-- Filters
select is((select count(*)::int from filter_customers('ตัวกรองพิเศษ')), 1, 'filter_customers by name');
select is((select count(*)::int from filter_customers('0895551212')), 1, 'filter_customers by phone without dashes');
select is((select count(*)::int from filter_customers('+66 89 555 1212')), 1, 'filter_customers by +66 phone');
select is((select count(*)::int from filter_customers('9998888')), 1, 'filter_customers by second phone');
select is((select count(*)::int from filter_customers(null)), (select count(*)::int from customers where deleted_at is null),
  'filter_customers(null) returns every live customer');
select is((select count(*)::int from filter_vehicles('5ฮฮ5151')), 1, 'filter_vehicles by plate without the space');
select is((select count(*)::int from filter_vehicles('มิตซู') where id = '00000000-0000-4000-8000-0000000000b1'), 1,
  'filter_vehicles by Thai brand alias');

-- Computed columns
select is((select vehicle_count(c) from customers c where c.id = '00000000-0000-4000-8000-0000000000a1'), 1::bigint,
  'vehicle_count');
select is((select customer_last_visit_at(c) from customers c where c.id = '00000000-0000-4000-8000-0000000000a1'),
  '2030-07-01T03:00:00Z'::timestamptz, 'customer_last_visit_at');
select is((select vehicle_last_mileage(v) from vehicles v where v.id = '00000000-0000-4000-8000-0000000000b1'), 15000,
  'vehicle_last_mileage ignores cancelled visits');

-- Guards
select throws_ok($$ update customers set deleted_at = now() where id = '00000000-0000-4000-8000-0000000000a1' $$,
  'P0001', 'customer_has_vehicles', 'a customer with a vehicle cannot be deleted');
select lives_ok($$ update customers set deleted_at = now() where id = '00000000-0000-4000-8000-0000000000a2' $$,
  'a customer without vehicles can be deleted');
select throws_ok($$ update vehicles set customer_id = '00000000-0000-4000-8000-0000000000a2'
                    where id = '00000000-0000-4000-8000-0000000000b1' $$,
  'P0001', 'customer_deleted', 'a vehicle cannot be transferred to a deleted customer');

-- create_vehicle: both rows in one transaction
select isnt(
  create_vehicle('{"brand":"Honda","model":"Jazz","plate_number":"6ฮฮ 6161","plate_province":"ตราด"}',
                 '{"full_name":"เจ้าของ ใหม่ทดสอบ","phone_1":"0861112222"}'),
  null, 'create_vehicle with a new owner');
select is((select c.full_name from vehicles v join customers c on c.id = v.customer_id where v.plate_number = '6ฮฮ 6161'),
  'เจ้าของ ใหม่ทดสอบ', 'the vehicle belongs to the new owner');
select throws_ok(
  $$ select create_vehicle('{"brand":"Honda","model":"City","plate_number":"6ฮฮ6161","plate_province":"ตราด"}',
                           '{"full_name":"ไม่ควรถูกสร้าง","phone_1":"0863334444"}') $$,
  '23505', null, 'duplicate plate fails');
select is((select count(*)::int from customers where full_name = 'ไม่ควรถูกสร้าง'), 0,
  'the new owner of a failed create_vehicle is rolled back');

reset role;
select throws_ok($$ set local role anon; select * from filter_customers('x') $$, '42501', null, 'anon cannot filter');

select * from finish();
rollback;
