-- Phase 2 · Jobs (one per visit), repair items, status history.

create type public.job_status as enum (
  'received', 'inspecting', 'waiting_parts', 'in_progress', 'completed', 'delivered', 'cancelled'
);
create type public.reminder_status as enum ('none', 'pending', 'notified', 'done');
create type public.job_item_type as enum ('part', 'labor', 'other');

-- ---------------------------------------------------------------------------
-- Jobs
-- ---------------------------------------------------------------------------
create table public.jobs (
  id                   uuid primary key default gen_random_uuid(),
  -- JOB-YYYYMM-0001, assigned by trigger (Bangkok month of received_at).
  job_number           text not null unique,
  vehicle_id           uuid not null references public.vehicles (id),
  -- Who brought the car in this time (defaults to the vehicle's current owner).
  customer_id          uuid not null references public.customers (id),
  received_at          timestamptz not null default now(),
  mileage_in           integer not null check (mileage_in between 0 and 9999999),
  customer_complaint   text check (char_length(customer_complaint) <= 5000),
  inspection_report    text check (char_length(inspection_report) <= 10000),
  status               public.job_status not null default 'received',
  completed_at         timestamptz,
  delivered_at         timestamptz,
  next_service_date    date,
  next_service_mileage integer check (next_service_mileage between 1 and 9999999),
  reminder_status      public.reminder_status not null default 'none',
  search_text          text generated always as (
    public.normalize_search_text(
      coalesce(job_number, '')
      || ' ' || coalesce(customer_complaint, '')
      || ' ' || coalesce(inspection_report, ''))
  ) stored,
  deleted_at           timestamptz,
  created_at           timestamptz not null default now(),
  created_by           uuid references public.profiles (id) on delete set null,
  updated_at           timestamptz not null default now(),
  updated_by           uuid references public.profiles (id) on delete set null
);

comment on table public.jobs is 'One row per visit/repair (soft-deleted via deleted_at).';
comment on column public.jobs.reminder_status is
  'none → pending when a next-service date/mileage is set → notified (contacted) → done (car came back).';

create index jobs_vehicle_received_idx on public.jobs (vehicle_id, received_at desc) where deleted_at is null;
create index jobs_customer_idx on public.jobs (customer_id) where deleted_at is null;
create index jobs_status_idx on public.jobs (status) where deleted_at is null;
create index jobs_received_at_idx on public.jobs (received_at desc) where deleted_at is null;
create index jobs_service_due_idx on public.jobs (next_service_date)
  where deleted_at is null and reminder_status in ('pending', 'notified');

-- security definer: calls into the private schema, which API roles can't use.
create function private.jobs_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.received_at := coalesce(new.received_at, now());
    new.job_number := private.next_document_number('JOB', new.received_at);
    if new.customer_id is null then
      select v.customer_id into new.customer_id from public.vehicles v where v.id = new.vehicle_id;
    end if;
  else
    new.job_number := old.job_number;
    -- Documents are stored under the vehicle id, so a job can't move to another vehicle.
    if new.vehicle_id is distinct from old.vehicle_id then
      raise exception using errcode = '23514', message = 'job_vehicle_immutable';
    end if;
  end if;

  -- Status timestamps.
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    if new.status in ('completed', 'delivered') then
      new.completed_at := coalesce(new.completed_at, now());
    end if;
    if new.status = 'delivered' then
      new.delivered_at := coalesce(new.delivered_at, now());
    end if;
    if new.status in ('received', 'inspecting', 'waiting_parts', 'in_progress') then
      new.completed_at := null;
      new.delivered_at := null;
    elsif new.status = 'completed' then
      new.delivered_at := null;
    end if;
  end if;

  -- Service reminder: pending as soon as a next-service date or mileage is set
  -- (again pending if it changes); none when both are cleared.
  if new.next_service_date is null and new.next_service_mileage is null then
    new.reminder_status := 'none';
  elsif new.reminder_status = 'none'
     or (tg_op = 'UPDATE'
         and (new.next_service_date, new.next_service_mileage)
             is distinct from (old.next_service_date, old.next_service_mileage)
         and new.reminder_status is not distinct from old.reminder_status) then
    new.reminder_status := 'pending';
  end if;

  return new;
end;
$$;

create trigger jobs_before_write
  before insert or update on public.jobs
  for each row execute function private.jobs_before_write();

create trigger jobs_stamp
  before insert or update on public.jobs
  for each row execute function private.stamp_row();

-- When the car comes back, earlier reminders for it are done.
create function private.close_previous_reminders()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- deleted_at is null: lets this use the partial index jobs_vehicle_received_idx
  -- (without it, every new job scanned the whole table).
  update public.jobs
  set reminder_status = 'done'
  where vehicle_id = new.vehicle_id
    and deleted_at is null
    and id <> new.id
    and reminder_status in ('pending', 'notified')
    and received_at <= new.received_at;
  return null;
end;
$$;

create trigger jobs_close_previous_reminders
  after insert on public.jobs
  for each row execute function private.close_previous_reminders();

-- ---------------------------------------------------------------------------
-- Status history (who moved a job to which status, and when)
-- ---------------------------------------------------------------------------
create table public.job_status_history (
  id          bigint generated always as identity primary key,
  job_id      uuid not null references public.jobs (id) on delete cascade,
  from_status public.job_status,
  to_status   public.job_status not null,
  changed_at  timestamptz not null default now(),
  changed_by  uuid references public.profiles (id) on delete set null
);

create index job_status_history_job_idx on public.job_status_history (job_id, changed_at);

create function private.record_job_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.job_status_history (job_id, from_status, to_status, changed_at, changed_by)
  values (
    new.id,
    case when tg_op = 'UPDATE' then old.status end,
    new.status,
    case when tg_op = 'INSERT' then new.received_at else now() end,
    coalesce(auth.uid(), new.updated_by)
  );
  return null;
end;
$$;

create trigger jobs_status_history_insert
  after insert on public.jobs
  for each row execute function private.record_job_status();
create trigger jobs_status_history_update
  after update of status on public.jobs
  for each row when (old.status is distinct from new.status)
  execute function private.record_job_status();

-- ---------------------------------------------------------------------------
-- Job items (repair list lines). Money is numeric; line_total is computed here.
-- ---------------------------------------------------------------------------
create table public.job_items (
  id          uuid primary key default gen_random_uuid(),
  job_id      uuid not null references public.jobs (id) on delete cascade,
  type        public.job_item_type not null default 'part',
  description text not null check (char_length(btrim(description)) between 1 and 500),
  quantity    numeric(10, 2) not null default 1 check (quantity > 0),
  unit_price  numeric(12, 2) not null default 0 check (unit_price >= 0),
  line_total  numeric(14, 2) generated always as (round(quantity * unit_price, 2)) stored,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  created_by  uuid references public.profiles (id) on delete set null,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references public.profiles (id) on delete set null
);

create index job_items_job_idx on public.job_items (job_id, sort_order);

create trigger job_items_stamp
  before insert or update on public.job_items
  for each row execute function private.stamp_row();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.jobs enable row level security;
alter table public.job_status_history enable row level security;
alter table public.job_items enable row level security;

create policy "jobs_select" on public.jobs
  for select to authenticated using ((select public.is_active_user()));
create policy "jobs_insert" on public.jobs
  for insert to authenticated with check ((select public.is_active_user()));
create policy "jobs_update" on public.jobs
  for update to authenticated
  using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "jobs_delete_owner" on public.jobs
  for delete to authenticated using ((select public.is_owner()));

revoke insert, update, delete on public.job_status_history from authenticated;
create policy "job_status_history_select" on public.job_status_history
  for select to authenticated using ((select public.is_active_user()));

-- Removing a line from the repair list is normal editing, so staff may delete items.
create policy "job_items_select" on public.job_items
  for select to authenticated using ((select public.is_active_user()));
create policy "job_items_insert" on public.job_items
  for insert to authenticated with check ((select public.is_active_user()));
create policy "job_items_update" on public.job_items
  for update to authenticated
  using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "job_items_delete" on public.job_items
  for delete to authenticated using ((select public.is_active_user()));
