-- RLS, privileges and role rules.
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

-- Structure ---------------------------------------------------------------
select is(
  (select array_agg(c.relname::text order by c.relname) from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and not c.relrowsecurity),
  null, 'every table in public has RLS enabled');

select is(
  (select array_agg(c.relname::text order by c.relname) from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
     and (has_table_privilege('anon', c.oid, 'select') or has_table_privilege('anon', c.oid, 'insert')
          or has_table_privilege('anon', c.oid, 'update') or has_table_privilege('anon', c.oid, 'delete'))),
  null, 'anon has no privilege on any table');

select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p
   where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')
     and p.prorettype <> 'trigger'::regtype),
  null, 'anon cannot execute any public function');

select is(
  (select array_agg(c.relname::text order by c.relname) from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind = 'r'
     and has_table_privilege('authenticated', c.oid, 'truncate')),
  null, 'authenticated cannot TRUNCATE (bypasses RLS)');

select ok(not has_schema_privilege('anon', 'private', 'usage'), 'anon cannot use the private schema');
select ok(not has_function_privilege('authenticated', 'private.next_document_number(text, timestamptz)', 'execute'),
  'authenticated cannot burn document numbers directly');

-- Users ---------------------------------------------------------------------
select pg_temp.make_user('tap_owner', 'owner') as owner_id \gset
select pg_temp.make_user('tap_staff') as staff_id \gset
select pg_temp.make_user('tap_former') as former_id \gset
update public.profiles set is_active = false where id = :'former_id';

insert into public.customers (id, full_name, phone_1)
values ('00000000-0000-4000-8000-000000000001', 'ลูกค้า ทดสอบ', '081-000-0001');

-- Staff ---------------------------------------------------------------------
select pg_temp.act_as(:'staff_id');
set local role authenticated;

select isnt_empty($$ select 1 from public.customers $$, 'staff can read customers');
select lives_ok($$ insert into public.customers (full_name, phone_1) values ('ลูกค้าใหม่', '0899999999') $$,
  'staff can create a customer');
select is((select created_by from public.customers where phone_1 = '0899999999'), :'staff_id'::uuid,
  'created_by is the signed-in staff member');
select lives_ok($$ update public.customers set note = 'โทรก่อนมารับรถ'
                   where id = '00000000-0000-4000-8000-000000000001' $$, 'staff can edit a customer');
select is((select updated_by from public.customers where id = '00000000-0000-4000-8000-000000000001'),
  :'staff_id'::uuid, 'updated_by is the staff member who edited');
select is_empty($$ delete from public.customers where id = '00000000-0000-4000-8000-000000000001' returning id $$,
  'staff cannot hard-delete a customer');
select throws_ok($$ update public.profiles set role = 'owner' where id = auth.uid() $$, '42501', null,
  'staff cannot make themselves owner');
select throws_ok($$ update public.profiles set username = 'boss' where id = auth.uid() $$, '42501', null,
  'staff cannot rename their login');
select lives_ok($$ update public.profiles set display_name = 'TAP Staff' where id = auth.uid() $$,
  'staff can change their display name');
select is_empty($$ update public.profiles set display_name = 'hacked' where role = 'owner' returning id $$,
  'staff cannot edit the owner profile');
select is_empty($$ update public.shop_settings set shop_name = 'hacked' returning id $$,
  'staff cannot edit shop settings');
select throws_ok($$ insert into public.job_status_history (job_id, to_status) values (gen_random_uuid(), 'received') $$,
  '42501', null, 'staff cannot write status history');
select throws_ok($$ insert into public.invoices (job_id, invoice_number, subtotal, total, snapshot)
                    values (gen_random_uuid(), 'X', 0, 0, '{}') $$, '42501', null,
  'staff cannot insert invoices directly');
select throws_ok($$ select public.void_invoice(gen_random_uuid(), 'x') $$, '42501', 'not_allowed',
  'staff cannot void invoices');
reset role;

-- Deactivated user ------------------------------------------------------------
select pg_temp.act_as(:'former_id');
set local role authenticated;
select is_empty($$ select 1 from public.customers $$, 'a deactivated user reads nothing');
select is((select count(*)::int from public.profiles), 1, 'a deactivated user still sees their own profile');
select throws_ok($$ insert into public.customers (full_name, phone_1) values ('x', '0811111111') $$, '42501', null,
  'a deactivated user cannot write');
reset role;

-- Owner ---------------------------------------------------------------------
select pg_temp.act_as(:'owner_id');
set local role authenticated;
select isnt_empty($$ delete from public.customers where id = '00000000-0000-4000-8000-000000000001' returning id $$,
  'owner can hard-delete a customer');
select lives_ok($$ update public.shop_settings set shop_name = 'อู่ทดสอบ' $$, 'owner can edit shop settings');
reset role;

select * from finish();
rollback;
