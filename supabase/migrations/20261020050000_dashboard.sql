-- Phase 6 · Dashboard: service-due reminders and today's summary.

-- When a reminder is marked "contacted", remember when (shown on the dashboard).
alter table public.jobs add column reminder_notified_at timestamptz;

create function private.jobs_reminder_notified_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.reminder_status = 'notified' and (tg_op = 'INSERT' or old.reminder_status is distinct from 'notified') then
    new.reminder_notified_at := now();
  elsif new.reminder_status <> 'notified' then
    new.reminder_notified_at := null;
  end if;
  return new;
end;
$$;

-- Runs after jobs_before_write (alphabetical order), which may reset reminder_status.
create trigger jobs_reminder_notified_at
  before insert or update on public.jobs
  for each row execute function private.jobs_reminder_notified_at();

-- ---------------------------------------------------------------------------
-- Service due: open reminders (pending / contacted) whose next-service date is
-- within p_days_ahead days, or overdue by at most p_days_overdue days (older
-- ones are customers who never came back: not shown). Days are Bangkok days.
-- At most one row per vehicle (its latest reminder). RLS applies.
-- ---------------------------------------------------------------------------
create function public.service_due(p_days_ahead integer default 14, p_days_overdue integer default 90)
returns table (
  job_id               uuid,
  vehicle_id           uuid,
  customer_id          uuid,
  next_service_date    date,
  next_service_mileage integer,
  days_until           integer,
  reminder_status      public.reminder_status,
  reminder_notified_at timestamptz,
  plate_type           public.plate_type,
  plate_number         text,
  plate_province       text,
  brand                text,
  model                text,
  customer_name        text,
  phone_1              text,
  last_mileage         integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  with today as (select (now() at time zone 'Asia/Bangkok')::date as d)
  select distinct on (j.vehicle_id)
         j.id, j.vehicle_id, c.id, j.next_service_date, j.next_service_mileage,
         (j.next_service_date - today.d)::integer,
         j.reminder_status, j.reminder_notified_at,
         v.plate_type, v.plate_number, v.plate_province, v.brand, v.model,
         c.full_name, c.phone_1, j.mileage_in
  from public.jobs j
  cross join today
  join public.vehicles v on v.id = j.vehicle_id and v.deleted_at is null
  join public.customers c on c.id = v.customer_id
  where j.deleted_at is null
    and j.reminder_status in ('pending', 'notified')
    and j.next_service_date is not null
    and j.next_service_date between today.d - p_days_overdue and today.d + p_days_ahead
  order by j.vehicle_id, j.received_at desc;
$$;

revoke execute on function public.service_due(integer, integer) from public, anon;
grant execute on function public.service_due(integer, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- Today's numbers for the dashboard (Bangkok day), in one round trip.
-- ---------------------------------------------------------------------------
create function public.dashboard_summary()
returns table (
  received_today  integer,
  completed_today integer,
  delivered_today integer,
  in_shop         jsonb,   -- {"received": 2, "inspecting": 1, …} for cars still in the shop
  unpaid_count    integer,
  unpaid_total    numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  with bounds as (
    select (date_trunc('day', now() at time zone 'Asia/Bangkok')) at time zone 'Asia/Bangkok' as day_start
  )
  select
    (select count(*)::integer from public.jobs j, bounds b
      where j.deleted_at is null and j.received_at >= b.day_start),
    (select count(*)::integer from public.jobs j, bounds b
      where j.deleted_at is null and j.completed_at >= b.day_start),
    (select count(*)::integer from public.jobs j, bounds b
      where j.deleted_at is null and j.delivered_at >= b.day_start),
    (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) from (
       select j.status, count(*)::integer as n from public.jobs j
       where j.deleted_at is null and j.status not in ('delivered', 'cancelled')
       group by j.status) s),
    (select count(*)::integer from public.invoices i where i.status = 'issued' and i.payment_status <> 'paid'),
    (select coalesce(sum(i.total - i.paid_amount), 0) from public.invoices i
      where i.status = 'issued' and i.payment_status <> 'paid');
$$;

revoke execute on function public.dashboard_summary() from public, anon;
grant execute on function public.dashboard_summary() to authenticated;
