-- Phase 2 · Invoices (บิลค่าซ่อม), invoice lines, payments.
--
-- Invoices are written only through public.issue_invoice / public.void_invoice:
-- totals are computed here from job_items, never taken from the client.
-- At issue time the invoice keeps a copy of the lines and of the customer,
-- vehicle and shop details, so editing a customer later never changes an old bill.

create type public.invoice_status as enum ('issued', 'void');
create type public.payment_status as enum ('unpaid', 'partial', 'paid');
create type public.payment_method as enum ('cash', 'transfer', 'promptpay', 'card', 'other');

create table public.invoices (
  id                 uuid primary key default gen_random_uuid(),
  job_id             uuid not null references public.jobs (id),
  invoice_number     text not null unique,
  status             public.invoice_status not null default 'issued',
  subtotal           numeric(12, 2) not null check (subtotal >= 0),
  discount           numeric(12, 2) not null default 0 check (discount >= 0 and discount <= subtotal),
  vat_rate           numeric(5, 2) not null default 0 check (vat_rate between 0 and 30),
  vat_inclusive      boolean not null default false,
  vat_amount         numeric(12, 2) not null default 0 check (vat_amount >= 0),
  total              numeric(12, 2) not null check (total >= 0),
  payment_status     public.payment_status not null default 'unpaid',
  paid_amount        numeric(12, 2) not null default 0 check (paid_amount >= 0 and paid_amount <= total),
  issued_at          timestamptz not null default now(),
  paid_at            timestamptz,
  -- Copy of customer / vehicle / job / shop details at issue time (for printing).
  snapshot           jsonb not null,
  voided_at          timestamptz,
  voided_by          uuid references public.profiles (id) on delete set null,
  void_reason        text check (char_length(void_reason) <= 500),
  created_at         timestamptz not null default now(),
  created_by         uuid references public.profiles (id) on delete set null,
  updated_at         timestamptz not null default now(),
  updated_by         uuid references public.profiles (id) on delete set null,
  constraint invoices_void_fields check ((status = 'void') = (voided_at is not null))
);

comment on table public.invoices is 'Issued bills. Written only via issue_invoice / void_invoice and payment triggers.';

-- One live invoice per job; a voided invoice can be replaced by a new one.
create unique index invoices_one_issued_per_job on public.invoices (job_id) where status = 'issued';
create index invoices_job_idx on public.invoices (job_id);
create index invoices_unpaid_idx on public.invoices (issued_at desc)
  where status = 'issued' and payment_status <> 'paid';

create trigger invoices_stamp
  before insert or update on public.invoices
  for each row execute function private.stamp_row();

create table public.invoice_items (
  id          uuid primary key default gen_random_uuid(),
  invoice_id  uuid not null references public.invoices (id) on delete cascade,
  type        public.job_item_type not null,
  description text not null,
  quantity    numeric(10, 2) not null,
  unit_price  numeric(12, 2) not null,
  line_total  numeric(14, 2) not null,
  sort_order  integer not null
);

create index invoice_items_invoice_idx on public.invoice_items (invoice_id, sort_order);

create table public.payments (
  id          uuid primary key default gen_random_uuid(),
  invoice_id  uuid not null references public.invoices (id),
  amount      numeric(12, 2) not null check (amount > 0),
  method      public.payment_method not null default 'cash',
  paid_at     timestamptz not null default now(),
  note        text check (char_length(note) <= 500),
  created_at  timestamptz not null default now(),
  created_by  uuid references public.profiles (id) on delete set null,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references public.profiles (id) on delete set null
);

create index payments_invoice_idx on public.payments (invoice_id, paid_at);

create trigger payments_stamp
  before insert or update on public.payments
  for each row execute function private.stamp_row();

-- ---------------------------------------------------------------------------
-- Issue an invoice for a job.
-- ---------------------------------------------------------------------------
create function private.issue_invoice(
  p_job_id        uuid,
  p_discount      numeric,
  p_vat_rate      numeric,
  p_vat_inclusive boolean,
  p_issued_at     timestamptz default now()
)
returns public.invoices
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job      public.jobs;
  v_vehicle  public.vehicles;
  v_customer public.customers;
  v_shop     public.shop_settings;
  v_subtotal numeric(12, 2);
  v_discount numeric(12, 2) := coalesce(p_discount, 0);
  v_net      numeric(12, 2);
  v_vat      numeric(12, 2);
  v_total    numeric(12, 2);
  v_invoice  public.invoices;
begin
  -- Lock the job so two people can't invoice it at the same time.
  select * into v_job from public.jobs where id = p_job_id and deleted_at is null for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'job_not_found';
  end if;
  if v_job.status = 'cancelled' then
    raise exception using errcode = 'P0001', message = 'job_cancelled';
  end if;
  if exists (select 1 from public.invoices where job_id = p_job_id and status = 'issued') then
    raise exception using errcode = 'P0001', message = 'job_already_invoiced';
  end if;

  if not exists (select 1 from public.job_items where job_id = p_job_id) then
    raise exception using errcode = 'P0001', message = 'job_has_no_items';
  end if;
  select sum(line_total) into v_subtotal from public.job_items where job_id = p_job_id;

  if v_discount < 0 or v_discount > v_subtotal then
    raise exception using errcode = '22023', message = 'invoice_discount_out_of_range';
  end if;
  if p_vat_rate is null or p_vat_rate < 0 or p_vat_rate > 30 then
    raise exception using errcode = '22023', message = 'invoice_vat_rate_out_of_range';
  end if;

  v_net := v_subtotal - v_discount;
  if p_vat_inclusive then
    -- Prices already include VAT: extract it.
    v_total := v_net;
    v_vat := round(v_net * p_vat_rate / (100 + p_vat_rate), 2);
  else
    -- VAT is added on top.
    v_vat := round(v_net * p_vat_rate / 100, 2);
    v_total := v_net + v_vat;
  end if;

  select * into v_vehicle from public.vehicles where id = v_job.vehicle_id;
  select * into v_customer from public.customers where id = v_job.customer_id;
  select * into v_shop from public.shop_settings;

  insert into public.invoices (
    job_id, invoice_number, subtotal, discount, vat_rate, vat_inclusive, vat_amount, total,
    issued_at, snapshot
  )
  values (
    p_job_id,
    private.next_document_number('INV', p_issued_at),
    v_subtotal, v_discount, p_vat_rate, p_vat_inclusive, v_vat, v_total,
    p_issued_at,
    jsonb_build_object(
      'customer', jsonb_build_object(
        'full_name', v_customer.full_name, 'address', v_customer.address,
        'phone_1', v_customer.phone_1, 'phone_2', v_customer.phone_2,
        'tax_id', v_customer.tax_id, 'tax_branch', v_customer.tax_branch),
      'vehicle', jsonb_build_object(
        'brand', v_vehicle.brand, 'model', v_vehicle.model, 'year', v_vehicle.year,
        'color', v_vehicle.color, 'vin', v_vehicle.vin, 'plate_type', v_vehicle.plate_type,
        'plate_number', v_vehicle.plate_number, 'plate_province', v_vehicle.plate_province),
      'job', jsonb_build_object(
        'job_number', v_job.job_number, 'received_at', v_job.received_at,
        'mileage_in', v_job.mileage_in),
      'shop', to_jsonb(v_shop) - array['id', 'created_at', 'created_by', 'updated_at', 'updated_by']
    )
  )
  returning * into v_invoice;

  insert into public.invoice_items (invoice_id, type, description, quantity, unit_price, line_total, sort_order)
  select v_invoice.id, type, description, quantity, unit_price, line_total,
         row_number() over (order by sort_order, created_at, id)
  from public.job_items
  where job_id = p_job_id;

  return v_invoice;
end;
$$;

-- API: issue an invoice. VAT rate / mode default to the shop settings.
create function public.issue_invoice(
  p_job_id        uuid,
  p_discount      numeric default 0,
  p_vat_rate      numeric default null,
  p_vat_inclusive boolean default null
)
returns public.invoices
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop public.shop_settings;
begin
  if not public.is_active_user() then
    raise exception using errcode = '42501', message = 'not_allowed';
  end if;
  select * into v_shop from public.shop_settings;
  return private.issue_invoice(
    p_job_id,
    p_discount,
    coalesce(p_vat_rate, v_shop.default_vat_rate),
    coalesce(p_vat_inclusive, v_shop.prices_include_vat)
  );
end;
$$;

-- API: void an invoice (owner only). The number is never reused; the job can be invoiced again.
create function public.void_invoice(p_invoice_id uuid, p_reason text)
returns public.invoices
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice public.invoices;
begin
  if not public.is_owner() then
    raise exception using errcode = '42501', message = 'not_allowed';
  end if;
  if nullif(btrim(p_reason), '') is null then
    raise exception using errcode = '22023', message = 'void_reason_required';
  end if;

  update public.invoices
  set status = 'void', voided_at = now(), voided_by = auth.uid(), void_reason = btrim(p_reason)
  where id = p_invoice_id and status = 'issued'
  returning * into v_invoice;

  if not found then
    raise exception using errcode = 'P0002', message = 'invoice_not_found';
  end if;
  return v_invoice;
end;
$$;

revoke execute on function public.issue_invoice(uuid, numeric, numeric, boolean) from public, anon;
revoke execute on function public.void_invoice(uuid, text) from public, anon;
grant execute on function public.issue_invoice(uuid, numeric, numeric, boolean) to authenticated;
grant execute on function public.void_invoice(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Repair items are locked while the job has a live invoice (void it to edit).
-- ---------------------------------------------------------------------------
create function private.lock_invoiced_job_items()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job_id uuid := case when tg_op = 'DELETE' then old.job_id else new.job_id end;
begin
  if exists (select 1 from public.invoices where job_id = v_job_id and status = 'issued')
     or (tg_op = 'UPDATE' and new.job_id <> old.job_id
         and exists (select 1 from public.invoices where job_id = old.job_id and status = 'issued')) then
    raise exception using errcode = 'P0001', message = 'job_items_locked_by_invoice';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

create trigger job_items_lock_invoiced
  before insert or update or delete on public.job_items
  for each row execute function private.lock_invoiced_job_items();

-- ---------------------------------------------------------------------------
-- Payments keep the invoice's paid_amount / payment_status / paid_at current.
-- ---------------------------------------------------------------------------
create function private.check_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice public.invoices;
begin
  select * into v_invoice from public.invoices where id = new.invoice_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'invoice_not_found';
  end if;
  if v_invoice.status = 'void' then
    raise exception using errcode = 'P0001', message = 'invoice_is_void';
  end if;
  if v_invoice.paid_amount + new.amount > v_invoice.total then
    raise exception using errcode = 'P0001', message = 'payment_exceeds_balance';
  end if;
  return new;
end;
$$;

create trigger payments_check
  before insert on public.payments
  for each row execute function private.check_payment();

create function private.refresh_invoice_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice_id uuid := case when tg_op = 'DELETE' then old.invoice_id else new.invoice_id end;
  v_paid       numeric(12, 2);
  v_last_paid  timestamptz;
begin
  select coalesce(sum(amount), 0), max(paid_at) into v_paid, v_last_paid
  from public.payments where invoice_id = v_invoice_id;

  update public.invoices i
  set paid_amount = v_paid,
      payment_status = case
        when v_paid >= i.total and i.total > 0 then 'paid'::public.payment_status
        when v_paid > 0 then 'partial'::public.payment_status
        when i.total = 0 then 'paid'::public.payment_status
        else 'unpaid'::public.payment_status
      end,
      paid_at = case when v_paid >= i.total then coalesce(v_last_paid, now()) end
  where i.id = v_invoice_id;
  return null;
end;
$$;

create trigger payments_refresh_invoice
  after insert or delete on public.payments
  for each row execute function private.refresh_invoice_payment();

-- A zero-total invoice is paid as soon as it is issued.
create function private.invoice_initial_payment_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.total = 0 then
    new.payment_status := 'paid';
    new.paid_at := new.issued_at;
  end if;
  return new;
end;
$$;

create trigger invoices_initial_payment_status
  before insert on public.invoices
  for each row execute function private.invoice_initial_payment_status();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.payments enable row level security;

revoke insert, update, delete on public.invoices from authenticated;
revoke insert, update, delete on public.invoice_items from authenticated;
-- Payments are recorded by any active user; corrections (delete + re-enter) by the owner.
revoke update on public.payments from authenticated;

create policy "invoices_select" on public.invoices
  for select to authenticated using ((select public.is_active_user()));
create policy "invoice_items_select" on public.invoice_items
  for select to authenticated using ((select public.is_active_user()));

create policy "payments_select" on public.payments
  for select to authenticated using ((select public.is_active_user()));
create policy "payments_insert" on public.payments
  for insert to authenticated with check ((select public.is_active_user()));
create policy "payments_delete_owner" on public.payments
  for delete to authenticated using ((select public.is_owner()));
