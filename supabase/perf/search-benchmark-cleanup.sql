-- Removes the rows added by search-benchmark-load.sql (triggers off: no history/numbering side effects).
begin;
set local session_replication_role = replica;
delete from public.invoices where invoice_number like 'BENCH-%';
delete from public.jobs where job_number like 'BENCH-%';
-- Benchmark VINs are 'MRB' + 14 digits (bench vehicles may belong to seed customers).
delete from public.vehicles where vin ~ '^MRB[0-9]{14}$';
delete from public.customers where note = 'bench';
commit;
