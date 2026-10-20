-- Phase 6: service_due window (14 days ahead, 90 days overdue), contacted time, dashboard_summary.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000f', 'p6_staff@garage.local', '{"display_name":"S"}');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000f","role":"authenticated"}', true);

create function pg_temp.today() returns date language sql as $$ select (now() at time zone 'Asia/Bangkok')::date $$;

insert into public.customers (id, full_name, phone_1) values ('00000000-0000-4000-8000-0000000000a1', 'ลูกค้า นัดเช็คระยะ', '0811110000');
-- One vehicle per case: due in 14 days, in 15 days, 90 days overdue, 91 days overdue, deleted vehicle.
insert into public.vehicles (id, customer_id, brand, model, plate_type)
select ('00000000-0000-4000-8000-0000000000b' || n)::uuid, '00000000-0000-4000-8000-0000000000a1', 'Honda', 'Case ' || n, 'none'
from generate_series(1, 6) n;
insert into public.jobs (id, vehicle_id, mileage_in, received_at, next_service_date, next_service_mileage)
values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000b1', 1000, now() - interval '200 days', pg_temp.today() + 14, 11000),
  ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000b2', 1000, now() - interval '200 days', pg_temp.today() + 15, null),
  ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000b3', 1000, now() - interval '300 days', pg_temp.today() - 90, null),
  ('00000000-0000-4000-8000-0000000000c4', '00000000-0000-4000-8000-0000000000b4', 1000, now() - interval '300 days', pg_temp.today() - 91, null),
  ('00000000-0000-4000-8000-0000000000c5', '00000000-0000-4000-8000-0000000000b5', 1000, now() - interval '100 days', pg_temp.today(), null);
update public.vehicles set deleted_at = now() where id = '00000000-0000-4000-8000-0000000000b5';

set local role authenticated;

create temp view due as select * from service_due() where customer_id = '00000000-0000-4000-8000-0000000000a1';

select is((select array_agg(model order by days_until) from due),
  array['Case 3', 'Case 1'], 'only due within 14 days or overdue up to 90 days (deleted vehicles excluded)');
select is((select days_until from due where model = 'Case 3'), -90, 'days_until is negative when overdue');
select is((select next_service_mileage from due where model = 'Case 1'), 11000, 'next-service mileage included');

-- Mark as contacted: kept on the list, with the time.
update jobs set reminder_status = 'notified' where id = '00000000-0000-4000-8000-0000000000c1';
select is((select reminder_status::text from due where model = 'Case 1'), 'notified', 'contacted reminders stay listed');
select isnt((select reminder_notified_at from due where model = 'Case 1'), null, 'contacted time is recorded');
update jobs set reminder_status = 'pending' where id = '00000000-0000-4000-8000-0000000000c1';
select is((select reminder_notified_at from jobs where id = '00000000-0000-4000-8000-0000000000c1'), null,
  'undoing "contacted" clears the time');

-- The car comes back: the reminder is done and leaves the list.
insert into jobs (vehicle_id, mileage_in) values ('00000000-0000-4000-8000-0000000000b1', 10500);
select is((select count(*)::int from due where model = 'Case 1'), 0, 'a returning car drops off the list');

-- Summary
select ok((select received_today from dashboard_summary()) >= 1, 'received today counts the new job');
select ok((select (in_shop ->> 'received')::int from dashboard_summary()) >= 1, 'in-shop counts by status');

reset role;
select * from finish();
rollback;
