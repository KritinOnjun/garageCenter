-- Phase 7: the last active owner can't be demoted or deactivated.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

-- Work only with our own users: deactivate every existing owner first is not allowed
-- by the rule itself, so check against the seeded owner plus a second one.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-0000000000e1', 'second_owner@garage.local', '{"display_name":"O2"}');
update profiles set role = 'owner' where id = '00000000-0000-4000-8000-0000000000e1';

-- Demote every other owner, leaving only our second owner.
select lives_ok($$ update profiles set role = 'staff' where role = 'owner' and id <> '00000000-0000-4000-8000-0000000000e1' $$,
  'other owners can be demoted while one active owner remains');
select throws_ok($$ update profiles set role = 'staff' where id = '00000000-0000-4000-8000-0000000000e1' $$,
  'P0001', 'last_owner', 'the last owner cannot be demoted');
select throws_ok($$ update profiles set is_active = false where id = '00000000-0000-4000-8000-0000000000e1' $$,
  'P0001', 'last_owner', 'the last owner cannot be deactivated');
select lives_ok($$ update profiles set display_name = 'เจ้าของ' where id = '00000000-0000-4000-8000-0000000000e1' $$,
  'other changes to the last owner are fine');

-- Deactivating ends the user's sessions; other users keep theirs.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-0000000000e2', 'leaver@garage.local', '{"display_name":"L"}');
insert into auth.sessions (id, user_id) values
  ('00000000-0000-4000-8000-00000000a0e2', '00000000-0000-4000-8000-0000000000e2'),
  ('00000000-0000-4000-8000-00000000a0e1', '00000000-0000-4000-8000-0000000000e1');
update profiles set display_name = 'Leaver' where id = '00000000-0000-4000-8000-0000000000e2';
select is((select count(*)::int from auth.sessions where user_id = '00000000-0000-4000-8000-0000000000e2'), 1,
  'other profile changes keep the sessions');
update profiles set is_active = false where id = '00000000-0000-4000-8000-0000000000e2';
select is((select count(*)::int from auth.sessions where user_id = '00000000-0000-4000-8000-0000000000e2'), 0,
  'deactivating deletes the user''s sessions');
select is((select count(*)::int from auth.sessions where user_id = '00000000-0000-4000-8000-0000000000e1'), 1,
  'other users stay signed in');

select * from finish();
rollback;
