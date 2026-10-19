-- Invoice totals, VAT, locking, voiding and payments.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

create function pg_temp.make_user(p_username text, p_role public.user_role default 'staff')
returns uuid language plpgsql as $$
declare v_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, email, raw_user_meta_data)
  values (v_id, p_username || '@garage.local', jsonb_build_object('display_name', p_username));
  update public.profiles set role = p_role where id = v_id;
  return v_id;
end $$;
create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

select pg_temp.make_user('inv_owner', 'owner') as owner_id \gset
select pg_temp.make_user('inv_staff') as staff_id \gset

insert into public.customers (id, full_name, phone_1, address)
values ('00000000-0000-4000-8000-0000000000a1', 'ลูกค้า บิล', '0810000001', 'ที่อยู่เดิม');
insert into public.vehicles (id, customer_id, brand, model, plate_number, plate_province)
values ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000a1', 'Honda', 'City', '1กก 1111', 'กรุงเทพมหานคร');
insert into public.jobs (id, vehicle_id, mileage_in) values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000b1', 10000),
  ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000b1', 11000),
  ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000b1', 12000);
insert into public.job_items (job_id, type, description, quantity, unit_price, sort_order) values
  ('00000000-0000-4000-8000-0000000000c1', 'part', 'น้ำยาแอร์', 1.5, 333.33, 1),
  ('00000000-0000-4000-8000-0000000000c1', 'labor', 'ค่าแรง', 1, 500.50, 2),
  ('00000000-0000-4000-8000-0000000000c2', 'part', 'กรองอากาศ', 1, 1070, 1);

select is((select sum(line_total) from public.job_items where job_id = '00000000-0000-4000-8000-0000000000c1'),
  1000.50, 'line totals are rounded to satang (1.5 × 333.33 = 500.00)');

select pg_temp.act_as(:'staff_id');
set local role authenticated;

select throws_ok($$ select public.issue_invoice('00000000-0000-4000-8000-0000000000c3') $$, 'P0001', 'job_has_no_items',
  'a job without items cannot be invoiced');
select throws_ok($$ select public.issue_invoice('00000000-0000-4000-8000-0000000000c1', 2000) $$, '22023',
  'invoice_discount_out_of_range', 'discount larger than the subtotal is rejected');

-- VAT added on top: (1000.50 − 0.50) × 7% = 70.00 → total 1070.00
select public.issue_invoice('00000000-0000-4000-8000-0000000000c1', 0.50, 7, false) as inv \gset
select results_eq(
  $$ select subtotal, discount, vat_amount, total, payment_status::text from public.invoices
     where job_id = '00000000-0000-4000-8000-0000000000c1' $$,
  $$ values (1000.50::numeric, 0.50::numeric, 70.00::numeric, 1070.00::numeric, 'unpaid') $$,
  'VAT added on top of (subtotal − discount)');
select matches((select invoice_number from public.invoices where job_id = '00000000-0000-4000-8000-0000000000c1'),
  '^INV-\d{6}-\d{4}$', 'invoice number format');
select is((select count(*)::int from public.invoice_items i join public.invoices v on v.id = i.invoice_id
           where v.job_id = '00000000-0000-4000-8000-0000000000c1'), 2, 'invoice keeps a copy of the lines');

-- VAT already included in prices: 1070 incl. 7% → VAT 70.00, total 1070.00
select results_eq(
  $$ select vat_amount, total from public.issue_invoice('00000000-0000-4000-8000-0000000000c2', 0, 7, true) $$,
  $$ values (70.00::numeric, 1070.00::numeric) $$, 'VAT extracted from VAT-inclusive prices');

select throws_ok($$ select public.issue_invoice('00000000-0000-4000-8000-0000000000c1') $$, 'P0001',
  'job_already_invoiced', 'a job cannot have two live invoices');
select throws_ok($$ update public.job_items set unit_price = 1 where job_id = '00000000-0000-4000-8000-0000000000c1' $$,
  'P0001', 'job_items_locked_by_invoice', 'items are locked while invoiced');
select throws_ok($$ insert into public.job_items (job_id, description) values ('00000000-0000-4000-8000-0000000000c1', 'x') $$,
  'P0001', 'job_items_locked_by_invoice', 'no new items while invoiced');

reset role;
update public.customers set address = 'ที่อยู่ใหม่' where id = '00000000-0000-4000-8000-0000000000a1';
select is((select snapshot -> 'customer' ->> 'address' from public.invoices
           where job_id = '00000000-0000-4000-8000-0000000000c1'), 'ที่อยู่เดิม',
  'editing the customer later does not change the issued invoice');
select pg_temp.act_as(:'staff_id');
set local role authenticated;

-- Payments
select throws_ok(format($$ insert into public.payments (invoice_id, amount) values (%L, 1070.01) $$,
  (select id from public.invoices where job_id = '00000000-0000-4000-8000-0000000000c1')),
  'P0001', 'payment_exceeds_balance', 'cannot pay more than the balance');
select lives_ok(format($$ insert into public.payments (invoice_id, amount, method) values (%L, 500, 'cash') $$,
  (select id from public.invoices where job_id = '00000000-0000-4000-8000-0000000000c1')), 'deposit');
select results_eq($$ select payment_status::text, paid_amount from public.invoices
                     where job_id = '00000000-0000-4000-8000-0000000000c1' $$,
  $$ values ('partial', 500.00::numeric) $$, 'partial payment');
select lives_ok(format($$ insert into public.payments (invoice_id, amount, method) values (%L, 570, 'promptpay') $$,
  (select id from public.invoices where job_id = '00000000-0000-4000-8000-0000000000c1')), 'rest of the payment');
select results_eq($$ select payment_status::text, paid_amount, paid_at is not null from public.invoices
                     where job_id = '00000000-0000-4000-8000-0000000000c1' $$,
  $$ values ('paid', 1070.00::numeric, true) $$, 'fully paid');
select is_empty(format($$ delete from public.payments where invoice_id = %L returning id $$,
  (select id from public.invoices where job_id = '00000000-0000-4000-8000-0000000000c1')),
  'staff cannot delete payments');
reset role;

-- Owner: void and re-issue
select pg_temp.act_as(:'owner_id');
set local role authenticated;
select throws_ok(format($$ select public.void_invoice(%L, '  ') $$,
  (select id from public.invoices where job_id = '00000000-0000-4000-8000-0000000000c1')),
  '22023', 'void_reason_required', 'voiding needs a reason');
select lives_ok(format($$ select public.void_invoice(%L, 'แก้ไขรายการ') $$,
  (select id from public.invoices where job_id = '00000000-0000-4000-8000-0000000000c1')), 'owner voids the invoice');
select lives_ok($$ update public.job_items set unit_price = 400 where job_id = '00000000-0000-4000-8000-0000000000c1'
                   and type = 'labor' $$, 'items are editable again after voiding');
select isnt((select invoice_number from public.issue_invoice('00000000-0000-4000-8000-0000000000c1', 0, 0, false)),
  (select invoice_number from public.invoices where job_id = '00000000-0000-4000-8000-0000000000c1' and status = 'void'),
  'a re-issued invoice gets a new number');
select throws_ok(format($$ insert into public.payments (invoice_id, amount) values (%L, 1) $$,
  (select id from public.invoices where job_id = '00000000-0000-4000-8000-0000000000c1' and status = 'void')),
  'P0001', 'invoice_is_void', 'no payments on a void invoice');
reset role;

select * from finish();
rollback;
