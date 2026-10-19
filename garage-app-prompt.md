# Build: Garage Management Web App (EN / TH)

You are building a web app for a small car repair garage in Thailand. It replaces paper records. The owner uses it on a PC/laptop in a browser. Build it **in phases** (see bottom). Finish and verify each phase before starting the next, and stop after each phase to summarize what was done and what I need to do (e.g. create Supabase project, paste keys).

---

## 1. Tech stack (do not substitute without asking)

- **Next.js 15 (App Router) + TypeScript (strict)**
- **Tailwind CSS** + **shadcn/ui** components
- **Supabase**: PostgreSQL, Auth (email + password), Storage, Edge Functions / pg_cron
- **next-intl** for i18n (English + Thai)
- **Zod** for validation, **react-hook-form** for forms
- **TanStack Query** for data fetching/caching
- Supabase SQL migrations in `supabase/migrations/` (use the Supabase CLI; never edit the DB only through the dashboard)
- Generated DB types: `supabase gen types typescript` → `src/types/database.ts`
- Deploy target: Vercel
- Package manager: pnpm

---

## 2. Theme & design

- **Primary brand color: `#27B7F5`** (light sky blue).
- Generate a full 50–950 scale from it and register it in Tailwind as `brand` and as the shadcn `--primary` CSS variable.
- **Accessibility rule:** white text on `#27B7F5` has a contrast of only ~2.3:1 (fails WCAG AA). Therefore:
  - Primary buttons: `#27B7F5` background with **dark text** (`slate-900`), OR use a darker shade (`brand-700`, roughly `#0B7FB5`) as the background with white text. Pick one and apply consistently. Verify ≥ 4.5:1 for text.
  - Use `#27B7F5` for accents, active nav items, focus rings, header bar, badges, links (use `brand-700` for link text).
- Clean, practical, high-density "office software" look. Large readable text (base 16px), big click targets — the user is not technical.
- Light mode only for now.
- Fonts: **IBM Plex Sans Thai** (covers both Thai and Latin) via `next/font/google`. Ensure Thai text line-height is ≥ 1.6 so vowels/tone marks are not clipped.
- Layout: left sidebar nav + top bar (search box, language switcher, user menu). Responsive down to 1024px laptops; must not break on tablet.

---

## 3. Internationalization (EN + TH)

- Locales: `th` (default) and `en`. Routes: `/th/...` and `/en/...` using next-intl middleware.
- Language switcher (ไทย / English) in the top bar; remember the choice in a cookie.
- **All UI strings** live in `messages/th.json` and `messages/en.json`. No hard-coded user-facing strings in components. Keys must be identical in both files — add a script `pnpm i18n:check` that fails if any key is missing in either file.
- Write natural Thai, not machine-literal Thai. Use common garage terminology (e.g. ใบรับรถ, ใบสั่งงาน, ใบรายการซ่อม, บิลค่าซ่อม, เลขตัวถัง, ทะเบียนรถ, เลขไมล์).
- Dates: in `th` locale display **Buddhist Era** (e.g. 16 ต.ค. 2569); in `en` display Gregorian (16 Oct 2026). Always store in DB as ISO / `timestamptz` (Gregorian, UTC). Timezone for display: `Asia/Bangkok`.
- Currency: THB, formatted with `Intl.NumberFormat` (฿1,250.00).
- Validation error messages must also be translated.

---

## 4. Data model (PostgreSQL)

Use `uuid` primary keys (`gen_random_uuid()`), `created_at` / `updated_at timestamptz` on every table (with an update trigger), and soft delete via `deleted_at` on customers, vehicles and jobs.

### `customers`
- `full_name` text, required
- `address` text
- `phone_1` text, required
- `phone_2` text
- `note` text

### `vehicles`
- `customer_id` → customers (current owner)
- `brand` text (e.g. Toyota), required
- `model` text (e.g. Vios), required
- `year` int (Gregorian, validate 1950–current+1)
- `color` text
- `vin` text (เลขตัวถัง), unique when not null, store uppercase, strip spaces
- `plate_number` text (e.g. "1กข 1234"), required
- `plate_province` text (Thai province — plates are only unique together with province). Provide a dropdown of all 77 Thai provinces (Thai + English names) from a seed table `provinces`.
- unique index on (`plate_number`, `plate_province`) where not deleted
- `note` text

### `jobs` (one per visit / repair)
- `job_number` text, human-readable, auto-generated, format `JOB-YYYYMM-0001` (resets monthly), unique
- `vehicle_id` → vehicles, required
- `customer_id` → customers (snapshot of who brought it in this time)
- `received_at` timestamptz (default now)
- `mileage_in` int (เลขไมล์), required, must be ≥ 0; show a warning (not error) if lower than the previous job's mileage for this vehicle
- `customer_complaint` text (อาการที่ลูกค้าแจ้งซ่อม)
- `inspection_report` text (รายงานการตรวจเช็ค)
- `status` enum: `received`, `inspecting`, `waiting_parts`, `in_progress`, `completed`, `delivered`, `cancelled`
- `completed_at`, `delivered_at` timestamptz
- `next_service_date` date (nullable)
- `next_service_mileage` int (nullable)
- `reminder_status` enum: `none`, `pending`, `notified`, `done` (default `none`; becomes `pending` when either next_service field is set)

### `job_items` (repair list lines)
- `job_id` → jobs
- `type` enum: `part`, `labor`, `other`
- `description` text, required
- `quantity` numeric(10,2) default 1
- `unit_price` numeric(12,2) default 0
- `line_total` generated column = quantity × unit_price
- `sort_order` int

### `invoices` (บิลค่าซ่อม)
- `job_id` → jobs (one invoice per job for now, unique)
- `invoice_number` text, format `INV-YYYYMM-0001`, unique
- `subtotal`, `discount`, `vat_rate` (default 0, allow 7), `vat_amount`, `total` numeric(12,2) — compute server-side from job_items, never trust the client
- `payment_status` enum: `unpaid`, `partial`, `paid`
- `paid_amount` numeric(12,2)
- `issued_at`, `paid_at` timestamptz

### `documents` (scans)
- `job_id` → jobs
- `doc_type` enum: `intake_form` (ใบรับรถ / สภาพรถตอนเข้า), `work_order` (ใบสั่งงาน), `repair_list` (ใบรายการซ่อม), `invoice_scan`, `photo`, `other`
- `storage_path` text (path in Supabase Storage — **files are NOT stored in the DB**)
- `file_name`, `mime_type`, `size_bytes`
- `uploaded_by` → auth.users

### `profiles`
- `id` = auth.users.id
- `display_name`, `role` enum: `owner`, `staff`

### Storage
- Private bucket `job-documents`. Path: `{vehicle_id}/{job_id}/{doc_type}/{uuid}-{filename}`
- Allowed types: PDF, JPEG, PNG, HEIC/WebP. Max 20 MB per file.
- Compress images client-side to max 2000px longest side before upload.
- Access only via signed URLs (short expiry).

### Security
- Enable **Row Level Security on every table**. Policy: any authenticated user with a profile can read/write; only `owner` can hard-delete or manage users. No anonymous access at all.
- Disable public sign-up; the owner creates staff accounts.

---

## 5. Search (critical feature)

Requirement: "search from any detail". One global search box in the top bar.

- Thai has no spaces between words, so **do NOT rely on Postgres full-text search (`tsvector`)**. Use the **`pg_trgm`** extension with GIN trigram indexes and `ILIKE '%term%'` / `similarity()`.
- Search across: customer name, phone_1, phone_2 (normalize: strip dashes/spaces from both stored and searched values), address, vehicle brand, model, color, VIN, plate_number (normalize spaces), plate_province, job_number, invoice_number, customer_complaint, inspection_report.
- Implement as a Postgres function `search_all(q text, limit int)` called via RPC, returning grouped results: customers, vehicles, jobs — with the matched field highlighted in the UI.
- Debounce input 250ms, minimum 2 characters, keyboard navigable results (↑ ↓ Enter), `/` shortcut focuses search.
- Must return in < 300ms with 50k jobs (seed a perf test dataset to verify).

---

## 6. Pages / features

1. **Login** (email + password), translated.
2. **Dashboard**
   - Cars currently in the shop grouped by status
   - Today's received / completed counts
   - **Service due soon**: vehicles whose `next_service_date` is within 14 days or overdue (with "mark as contacted" button that sets `reminder_status = notified`)
   - Unpaid invoices total
3. **Customers**: list (search, paginate), create/edit, detail page showing their vehicles and job history.
4. **Vehicles**: list, create/edit (can create a new customer inline), detail page = **full car history timeline** (every job, mileage, items, documents, bills), newest first. Allow transferring a vehicle to a different owner.
5. **New job (intake) flow** — the most-used screen, optimize for speed:
   - Step 1: search existing vehicle by plate/VIN/phone → or create new vehicle + customer
   - Step 2: mileage, customer complaint, upload intake scans (drag & drop, multiple files)
   - Step 3: save → go to job detail
6. **Job detail**: status changer, inspection report, editable repair items table (add/remove/reorder rows, live totals), document uploads per type with thumbnail/PDF preview, set next service date/mileage, generate invoice.
7. **Invoice**: printable A4 page (print CSS, hide nav), bilingual-ready (prints in the current UI language), shop name/address/phone/tax ID from a `shop_settings` table, totals, VAT optional. "Print" and "Save as PDF" (browser print).
8. **Settings** (owner only): shop info, user management (create staff, reset password), VAT default.

---

## 7. Service reminders

- Phase 1 (MVP): the dashboard "Service due soon" list only. No external messages.
- Phase 2 (later, do NOT build now, just leave a clean extension point): daily scheduled job (pg_cron or Supabase scheduled Edge Function) at 08:00 Asia/Bangkok that marks due vehicles and sends a message via **LINE Messaging API** (note: LINE Notify is discontinued — do not use it).

---

## 8. Code quality rules

- Server-side data access via Supabase server client in Server Components / Server Actions; never expose the service-role key to the browser.
- All forms: Zod schema shared between client and server.
- Money: use numeric in DB, never JS float math for totals — compute in SQL or use integer satang.
- Every list page: pagination (25 per page), loading skeletons, empty states, error states — all translated.
- Confirm dialogs before deleting anything.
- Toast notifications for save success/failure.
- ESLint + Prettier, no `any`.
- Tests: Vitest for utils (number/date/plate/phone normalization, job number generation), Playwright for the main flow (login → new job → add items → invoice → print page renders) in both `th` and `en`.
- `README.md`: setup steps, env vars, how to run migrations, how to create the first owner user, how to deploy to Vercel.
- `.env.example` with all required variables.
- Seed script (`supabase/seed.sql`) with ~20 realistic Thai customers, vehicles (Toyota, Honda, Isuzu, Mitsubishi, Nissan, Mazda…), and jobs.

---

## 9. Build phases

**Phase 1 – Foundation**: project scaffold, Tailwind theme with `#27B7F5` scale, shadcn setup, fonts, next-intl with th/en + switcher, layout shell (sidebar, top bar), Supabase client setup, auth/login, protected routes.

**Phase 2 – Database**: all migrations (tables, enums, triggers, number generators, RLS, storage bucket + policies, pg_trgm + indexes, `search_all` function, provinces seed), generated types, seed data.

**Phase 3 – Customers & Vehicles**: CRUD pages, vehicle history page.

**Phase 4 – Jobs**: intake flow, job detail, repair items, document upload/preview, status changes.

**Phase 5 – Invoices & printing**.

**Phase 6 – Global search + Dashboard + service-due list**.

**Phase 7 – Settings, user management, tests, README, deploy checklist.**

Before writing code for Phase 1, show me the planned folder structure and list anything in this spec you think is wrong, risky, or missing. Ask questions only if something is genuinely ambiguous; otherwise make a sensible choice and note it.
