-- Phase 5: handwritten bills (record_bill), bills filter, balance, search by paper number.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000f', 'p5_staff@garage.local', '{"display_name":"S"}');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000f","role":"authenticated"}', true);

insert into public.customers (id, full_name, phone_1) values
  ('00000000-0000-4000-8000-0000000000a1', 'ลูกค้า บิลมือเขียน', '086-555-7070');
insert into public.vehicles (id, customer_id, brand, model, plate_number, plate_province) values
  ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000a1', 'Ford', 'Ranger', '5ทด 5757', 'ตาก');
insert into public.jobs (id, vehicle_id, mileage_in, received_at) values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000b1', 5000, now() - interval '3 days'),
  ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000b1', 6000, now() - interval '1 day');
insert into public.job_items (job_id, description, quantity, unit_price) values
  ('00000000-0000-4000-8000-0000000000c1', 'ผ้าเบรก', 1, 1500);

set local role authenticated;

-- A bill can be recorded with the amount as written (here: after a discount, less than the items).
select lives_ok($$ select record_bill('00000000-0000-4000-8000-0000000000c1', 1400, ' 7/042 ',
                                      (now() at time zone 'Asia/Bangkok')::date - 1, 'ลด 100 บาท') $$,
  'record a handwritten bill');
select results_eq(
  $$ select total, subtotal, discount, vat_amount, paper_number, note, payment_status::text
     from invoices where job_id = '00000000-0000-4000-8000-0000000000c1' $$,
  $$ values (1400.00::numeric, 1400.00::numeric, 0.00::numeric, 0.00::numeric, '7/042', 'ลด 100 บาท', 'unpaid') $$,
  'stored as written: total, trimmed paper number, note');
select matches((select invoice_number from invoices where job_id = '00000000-0000-4000-8000-0000000000c1'),
  '^INV-\d{6}-\d{4}$', 'the system still assigns its own number');
select is((select (issued_at at time zone 'Asia/Bangkok')::time from invoices
           where job_id = '00000000-0000-4000-8000-0000000000c1'), '12:00'::time,
  'a past date is stored at noon Bangkok time');
select is((select snapshot ->> 'items_total' from invoices where job_id = '00000000-0000-4000-8000-0000000000c1'),
  '1500.00', 'snapshot keeps the repair-items total for reference');
select is((select count(*)::int from invoice_items ii join invoices i on i.id = ii.invoice_id
           where i.job_id = '00000000-0000-4000-8000-0000000000c1'), 1, 'repair list is copied');

-- A job without repair items can still get a bill (the paper bill is what counts).
select lives_ok($$ select record_bill('00000000-0000-4000-8000-0000000000c2', 350) $$,
  'bill without repair items');

select throws_ok($$ select record_bill('00000000-0000-4000-8000-0000000000c1', 1) $$, 'P0001', 'job_already_invoiced',
  'one live bill per job');
select throws_ok($$ select record_bill(gen_random_uuid(), 1) $$, 'P0002', 'job_not_found', 'unknown job');
select throws_ok($$ select record_bill('00000000-0000-4000-8000-0000000000c2', -1) $$, 'P0001', null,
  'already billed (checked before the amount)');

-- Validation on a fresh job
insert into jobs (id, vehicle_id, mileage_in) values ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000b1', 7000);
select throws_ok($$ select record_bill('00000000-0000-4000-8000-0000000000c3', -1) $$, '22023', 'bill_total_invalid', 'negative total');
select throws_ok($$ select record_bill('00000000-0000-4000-8000-0000000000c3', 10.005) $$, '22023', 'bill_total_invalid', 'more than 2 decimals');
select throws_ok($$ select record_bill('00000000-0000-4000-8000-0000000000c3', 10, null,
                    (now() at time zone 'Asia/Bangkok')::date + 1) $$, '22023', 'bill_date_invalid', 'future date');

-- Payments and balance
select lives_ok($$ insert into payments (invoice_id, amount, method)
  select id, 400, 'transfer' from invoices where job_id = '00000000-0000-4000-8000-0000000000c1' $$, 'partial payment');
select is((select balance(i) from invoices i where job_id = '00000000-0000-4000-8000-0000000000c1'), 1000.00::numeric,
  'balance = total − paid');
select is((select payment_status::text from invoices where job_id = '00000000-0000-4000-8000-0000000000c1'), 'partial',
  'payment status follows payments');

-- Bills filter + global search by the paper number
select is((select count(*)::int from filter_invoices('7/042')), 1, 'filter_invoices by paper number');
select is((select count(*)::int from filter_invoices('5ทด5757')), 2, 'filter_invoices by plate');
select is((select count(*)::int from filter_invoices('0865557070')), 2, 'filter_invoices by customer phone');
select is((select matched_text from search_all('7/042') where kind = 'job'), '7/042',
  'global search finds the job by its paper bill number');

reset role;
select throws_ok($$ set local role anon; select * from filter_invoices('x') $$, '42501', null, 'anon cannot list bills');

select * from finish();
rollback;
