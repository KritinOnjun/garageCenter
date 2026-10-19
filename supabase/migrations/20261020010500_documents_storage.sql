-- Phase 2 · Documents (scans/photos per job) and the private Storage bucket.
--
-- Files live in Storage, never in the database. Path:
--   {vehicle_id}/{job_id}/{doc_type}/{uuid}.{ext}
-- The original file name (often Thai) is kept only in documents.file_name,
-- because Supabase Storage rejects many non-ASCII object keys.
-- Upload flow (Phase 4): browser uploads straight to Storage, then inserts the row.

create type public.document_type as enum (
  'intake_form', 'work_order', 'repair_list', 'invoice_scan', 'photo', 'other'
);

create table public.documents (
  id            uuid primary key default gen_random_uuid(),
  job_id        uuid not null references public.jobs (id),
  doc_type      public.document_type not null,
  storage_path  text not null unique,
  file_name     text not null check (char_length(btrim(file_name)) between 1 and 255),
  mime_type     text not null check (mime_type in (
                  'application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic')),
  size_bytes    bigint not null check (size_bytes between 1 and 20971520),
  -- Soft delete keeps a record of who removed a scan.
  deleted_at    timestamptz,
  deleted_by    uuid references public.profiles (id) on delete set null,
  -- created_by = uploaded by.
  created_at    timestamptz not null default now(),
  created_by    uuid references public.profiles (id) on delete set null,
  updated_at    timestamptz not null default now(),
  updated_by    uuid references public.profiles (id) on delete set null
);

comment on table public.documents is 'Scans/photos per job; files in Storage bucket job-documents. created_by = uploader.';

create index documents_job_idx on public.documents (job_id, doc_type) where deleted_at is null;

create trigger documents_stamp
  before insert or update on public.documents
  for each row execute function private.stamp_row();

-- The storage path must belong to this job and doc type; only deletion fields may change.
create function private.documents_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_vehicle_id uuid;
begin
  if tg_op = 'INSERT' then
    select vehicle_id into v_vehicle_id from public.jobs where id = new.job_id;
    if new.storage_path !~ (
         '^' || v_vehicle_id || '/' || new.job_id || '/' || new.doc_type
         || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|png|webp|heic)$') then
      raise exception using errcode = '23514', message = 'document_path_invalid';
    end if;
  else
    if (new.job_id, new.doc_type, new.storage_path, new.file_name, new.mime_type, new.size_bytes)
       is distinct from
       (old.job_id, old.doc_type, old.storage_path, old.file_name, old.mime_type, old.size_bytes) then
      raise exception using errcode = '23514', message = 'document_immutable';
    end if;
    if new.deleted_at is not null and old.deleted_at is null then
      new.deleted_by := coalesce(auth.uid(), new.deleted_by);
    elsif new.deleted_at is null then
      new.deleted_by := null;
    end if;
  end if;
  return new;
end;
$$;

create trigger documents_before_write
  before insert or update on public.documents
  for each row execute function private.documents_before_write();

alter table public.documents enable row level security;

create policy "documents_select" on public.documents
  for select to authenticated using ((select public.is_active_user()));
create policy "documents_insert" on public.documents
  for insert to authenticated with check ((select public.is_active_user()));
create policy "documents_update" on public.documents
  for update to authenticated
  using ((select public.is_active_user())) with check ((select public.is_active_user()));
create policy "documents_delete_owner" on public.documents
  for delete to authenticated using ((select public.is_owner()));

-- ---------------------------------------------------------------------------
-- Storage bucket: private, 20 MB, PDF + images. Read through short-lived signed URLs.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'job-documents', 'job-documents', false, 20971520,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do nothing;

-- True when an object name is a valid document path for a live job.
create function private.is_valid_document_object(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  parts text[];
begin
  if object_name !~ (
       '^[0-9a-f-]{36}/[0-9a-f-]{36}/(intake_form|work_order|repair_list|invoice_scan|photo|other)'
       || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|png|webp|heic)$') then
    return false;
  end if;
  parts := string_to_array(object_name, '/');
  return exists (
    select 1 from public.jobs j
    where j.id = parts[2]::uuid and j.vehicle_id = parts[1]::uuid and j.deleted_at is null
  );
exception
  when invalid_text_representation then
    return false;
end;
$$;

grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public, authenticated;
grant execute on function private.is_valid_document_object(text) to authenticated;

create policy "job_documents_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'job-documents' and (select public.is_active_user()));

-- New files only (no overwrite: there is no update policy), at a valid path.
create policy "job_documents_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'job-documents'
    and (select public.is_active_user())
    and private.is_valid_document_object(name)
  );

create policy "job_documents_delete_owner" on storage.objects
  for delete to authenticated
  using (bucket_id = 'job-documents' and (select public.is_owner()));
