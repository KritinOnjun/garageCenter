-- Vehicles (plates, VIN, transfers) and jobs (numbering, status, reminders, history).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

insert into public.customers (id, full_name, phone_1) values
  ('00000000-0000-4000-8000-0000000000a1', 'เจ้าของ เดิม', '0810000001'),
  ('00000000-0000-4000-8000-0000000000a2', 'เจ้าของ ใหม่', '0810000002');

-- Vehicles ------------------------------------------------------------------
insert into public.vehicles (id, customer_id, brand, model, vin, plate_number, plate_province)
values ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000a1',
        ' Toyota ', 'Vios', ' mr0 abc 12345 ', ' 9กก   9999 ', 'กรุงเทพมหานคร');

select is((select vin from public.vehicles where id = '00000000-0000-4000-8000-0000000000b1'), 'MR0ABC12345',
  'VIN is stored upper-case without spaces');
select is((select plate_number from public.vehicles where id = '00000000-0000-4000-8000-0000000000b1'), '9กก 9999',
  'plate spacing is tidied');
select is((select brand from public.vehicles where id = '00000000-0000-4000-8000-0000000000b1'), 'Toyota',
  'brand is trimmed');

select throws_ok($$ insert into public.vehicles (customer_id, brand, model, plate_number, plate_province)
  values ('00000000-0000-4000-8000-0000000000a2', 'Honda', 'City', '9กก9999', 'กรุงเทพมหานคร') $$,
  '23505', null, 'same plate + province (different spacing) is rejected');
select lives_ok($$ insert into public.vehicles (customer_id, brand, model, plate_number, plate_province)
  values ('00000000-0000-4000-8000-0000000000a2', 'Honda', 'City', '9กก 9999', 'นนทบุรี') $$,
  'same plate in another province is allowed');
select lives_ok($$ insert into public.vehicles (customer_id, brand, model, plate_type, plate_number, plate_province)
  values ('00000000-0000-4000-8000-0000000000a1', 'BYD', 'Dolphin', 'red', 'ก 1234', 'กรุงเทพมหานคร'),
         ('00000000-0000-4000-8000-0000000000a2', 'MG', '4', 'red', 'ก 1234', 'กรุงเทพมหานคร') $$,
  'dealer red plates may repeat');
select lives_ok($$ insert into public.vehicles (customer_id, brand, model, plate_type)
  values ('00000000-0000-4000-8000-0000000000a1', 'Tesla', 'Model 3', 'none') $$,
  'a new car without a plate is allowed');
select throws_ok($$ insert into public.vehicles (customer_id, brand, model)
  values ('00000000-0000-4000-8000-0000000000a1', 'Honda', 'Jazz') $$,
  '23514', null, 'a normal plate needs number and province');
select throws_ok($$ insert into public.vehicles (customer_id, brand, model, plate_type, vin)
  values ('00000000-0000-4000-8000-0000000000a2', 'Toyota', 'Yaris', 'none', 'MR0ABC12345') $$,
  '23505', null, 'duplicate VIN is rejected');
select throws_ok($$ insert into public.vehicles (customer_id, brand, model, plate_type, year)
  values ('00000000-0000-4000-8000-0000000000a2', 'Toyota', 'Yaris', 'none', extract(year from now())::int + 2) $$,
  '23514', 'vehicle_year_out_of_range', 'year after next year is rejected');

update public.vehicles set deleted_at = now() where id = '00000000-0000-4000-8000-0000000000b1';
select lives_ok($$ insert into public.vehicles (customer_id, brand, model, vin, plate_number, plate_province)
  values ('00000000-0000-4000-8000-0000000000a2', 'Toyota', 'Vios', 'MR0ABC12345', '9กก 9999', 'กรุงเทพมหานคร') $$,
  'plate and VIN of a soft-deleted vehicle can be reused');
update public.vehicles set deleted_at = null, plate_number = '9กก 9998', vin = null
  where id = '00000000-0000-4000-8000-0000000000b1';

update public.vehicles set customer_id = '00000000-0000-4000-8000-0000000000a2'
  where id = '00000000-0000-4000-8000-0000000000b1';
select results_eq(
  $$ select from_customer_id, to_customer_id from public.vehicle_owner_changes
     where vehicle_id = '00000000-0000-4000-8000-0000000000b1' $$,
  $$ values ('00000000-0000-4000-8000-0000000000a1'::uuid, '00000000-0000-4000-8000-0000000000a2'::uuid) $$,
  'an owner transfer is recorded');

-- Jobs ----------------------------------------------------------------------
insert into public.jobs (id, vehicle_id, received_at, mileage_in, job_number, next_service_date)
values ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000b1',
        '2031-03-31T17:30:00Z', 50000, 'CLIENT-CHOSEN', '2031-09-30');

select matches((select job_number from public.jobs where id = '00000000-0000-4000-8000-0000000000c1'),
  '^JOB-203104-\d{4}$', 'job number is assigned by the database, in the Bangkok month (Apr 1 00:30)');
select is((select customer_id from public.jobs where id = '00000000-0000-4000-8000-0000000000c1'),
  '00000000-0000-4000-8000-0000000000a2'::uuid, 'customer defaults to the current owner');
select is((select reminder_status::text from public.jobs where id = '00000000-0000-4000-8000-0000000000c1'),
  'pending', 'setting a next-service date makes the reminder pending');

update public.jobs set job_number = 'HACK' where id = '00000000-0000-4000-8000-0000000000c1';
select matches((select job_number from public.jobs where id = '00000000-0000-4000-8000-0000000000c1'),
  '^JOB-', 'job number cannot be changed');
select throws_ok($$ update public.jobs set vehicle_id = (select id from public.vehicles where plate_type = 'none' limit 1)
  where id = '00000000-0000-4000-8000-0000000000c1' $$, '23514', 'job_vehicle_immutable',
  'a job cannot move to another vehicle');

update public.jobs set status = 'completed' where id = '00000000-0000-4000-8000-0000000000c1';
select isnt((select completed_at from public.jobs where id = '00000000-0000-4000-8000-0000000000c1'), null,
  'completed_at is set');
update public.jobs set status = 'delivered' where id = '00000000-0000-4000-8000-0000000000c1';
select isnt((select delivered_at from public.jobs where id = '00000000-0000-4000-8000-0000000000c1'), null,
  'delivered_at is set');
update public.jobs set status = 'in_progress' where id = '00000000-0000-4000-8000-0000000000c1';
select is((select (completed_at, delivered_at)::text from public.jobs where id = '00000000-0000-4000-8000-0000000000c1'),
  '(,)', 'moving back to in progress clears completed/delivered times');
select is((select array_agg(to_status::text order by id) from public.job_status_history
           where job_id = '00000000-0000-4000-8000-0000000000c1'),
  array['received', 'completed', 'delivered', 'in_progress'], 'every status change is in the history');

update public.jobs set reminder_status = 'notified' where id = '00000000-0000-4000-8000-0000000000c1';
select is((select reminder_status::text from public.jobs where id = '00000000-0000-4000-8000-0000000000c1'),
  'notified', '"mark as contacted" sticks');
update public.jobs set next_service_date = '2031-10-15' where id = '00000000-0000-4000-8000-0000000000c1';
select is((select reminder_status::text from public.jobs where id = '00000000-0000-4000-8000-0000000000c1'),
  'pending', 'a new next-service date makes it pending again');

insert into public.jobs (vehicle_id, received_at, mileage_in)
values ('00000000-0000-4000-8000-0000000000b1', '2031-09-25T03:00:00Z', 59000);
select is((select reminder_status::text from public.jobs where id = '00000000-0000-4000-8000-0000000000c1'),
  'done', 'when the car comes back, the earlier reminder is done');

update public.jobs set next_service_date = null, next_service_mileage = null
  where id = '00000000-0000-4000-8000-0000000000c1';
select is((select reminder_status::text from public.jobs where id = '00000000-0000-4000-8000-0000000000c1'),
  'none', 'clearing next service clears the reminder');

select throws_ok($$ insert into public.jobs (vehicle_id, mileage_in)
  values ('00000000-0000-4000-8000-0000000000b1', -1) $$, '23514', null, 'negative mileage is rejected');

select * from finish();
rollback;
