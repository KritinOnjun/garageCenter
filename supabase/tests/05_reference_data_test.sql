-- Reference data: provinces are Thai only, brands are English only.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

select is((select count(*)::int from public.provinces), 77, '77 provinces');
select columns_are('public', 'provinces', array['id', 'name_th', 'sort_order'], 'provinces have Thai names only');
select is((select count(*)::int from public.provinces where name_th !~ '^[\u0E00-\u0E7F ]+$'), 0,
  'every province name is Thai');
select is((select name_th from public.provinces order by sort_order limit 1), 'กรุงเทพมหานคร', 'Bangkok is listed first');

select columns_are('public', 'vehicle_brands', array['name_en', 'aliases', 'sort_order'],
  'brands have English names only (aliases are search-only)');
select is((select count(*)::int from public.vehicle_brands where name_en ~ '[\u0E00-\u0E7F]'), 0,
  'no brand name contains Thai');

select * from finish();
rollback;
