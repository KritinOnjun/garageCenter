# Garage Manager (ระบบอู่ซ่อมรถ)

Web app for a small car repair garage in Thailand: customers, vehicles, repair jobs,
documents and invoices, in Thai and English. Spec: [garage-app-prompt.md](garage-app-prompt.md).

**Status:** Phase 6 (dashboard + global search) done — login, database, customers & vehicles, jobs,
handwritten bills, the dashboard and the top-bar search. Phase 7 (settings, user management, deploy)
completes this README.

## Stack

Next.js 16 (App Router, Cache Components, `src/proxy.ts`) · TypeScript strict · Tailwind CSS v4 ·
shadcn/ui (Base UI) · next-intl · Supabase (Postgres, Auth, Storage) · Zod · react-hook-form ·
TanStack Query · Vitest · Playwright · pnpm.

## Local setup

Requirements: Node 22.12+, pnpm, Docker (running).

```bash
pnpm install
pnpm db:start          # local Supabase in Docker (ports 55320–55329, see supabase/config.toml)
pnpm db:status         # prints API_URL, PUBLISHABLE_KEY, SECRET_KEY
cp .env.example .env.local   # paste the three values from db:status
pnpm db:reset          # migrations + Thai sample data + test users owner / staff
pnpm dev               # http://localhost:3000 → redirects to /th
```

The local stack uses its own ports (553xx) so it can run next to other Supabase projects.
Supabase Studio (database UI) is at http://127.0.0.1:55323.

### Environment variables

| Variable                               | Where           | Purpose                                                              |
| -------------------------------------- | --------------- | -------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | browser+server  | Supabase API URL                                                     |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | browser+server  | Public key; access is limited by Row Level Security                  |
| `SUPABASE_SECRET_KEY`                  | **server only** | Bypasses RLS. Used by the `user:*` scripts (and Settings in Phase 7) |

## Users

Everyone signs in with a **username + password** — no email needed. Give each worker their
own account (never a shared login) so jobs, edits and uploads record who did them.
Public sign-up is disabled; the owner creates every account:

```bash
pnpm user:create --username <username> --password <min 8 chars> --name '<display name>' --role owner|staff
pnpm user:set-password --username <username> --password <new password>   # forgotten password
```

- Usernames: 3–32 characters, `a–z 0–9 . _ -`, case-insensitive. The display name can be Thai.
- Supabase Auth needs an email, so `somchai` is stored as `somchai@garage.local` behind the
  scenes (`src/lib/auth/username.ts`). That address is never shown and never mailed: accounts
  are created already confirmed, so no SMTP setup is needed.
- New users always start as `staff` (database trigger); the script then sets the role with the
  secret key. Nobody can change their own role or username (column privileges + RLS).

## Database

Schema changes live only in `supabase/migrations/` (never edit the database through the dashboard).

```bash
pnpm exec supabase migration new <name>   # create a migration file (don't pipe its output: it reads stdin)
pnpm db:reset                             # re-create the local DB: migrations + seed + test users
pnpm db:types                             # regenerate src/types/database.ts after a schema change
pnpm db:test                              # pgTAP database tests (supabase/tests)
pnpm db:bench                             # search benchmark at 50k jobs (supabase/perf)
```

`pnpm db:reset` loads `supabase/seed.sql` (20 Thai customers incl. a fleet company, 26
vehicles, ~18 months of history, cars in the shop, unpaid bills, service-due reminders) and
creates the test users `owner` / `owner-pass-2026` and `staff` / `staff-pass-2026`.

### Data model

| Table                                                      | Notes                                                                                                                      |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `customers`                                                | soft delete; `phone_*_digits` for duplicate checks; `tax_id`/`tax_branch` for companies                                    |
| `vehicles`                                                 | current owner; `plate_type` normal / red (ป้ายแดง) / none; plate unique per province, VIN unique                           |
| `vehicle_owner_changes`                                    | written by trigger when a vehicle is transferred                                                                           |
| `jobs`                                                     | one per visit; `JOB-YYYYMM-0001`; status times, service reminder; soft delete                                              |
| `job_status_history`                                       | written by trigger on every status change                                                                                  |
| `job_items`                                                | repair lines; `line_total` computed; locked while the job has a live invoice                                               |
| `invoices` / `invoice_items`                               | written only by `issue_invoice()` / `void_invoice()`; copy of lines + customer/vehicle/shop                                |
| `payments`                                                 | cash / transfer / PromptPay / card; keep `paid_amount` / `payment_status` current                                          |
| `documents`                                                | scans per job; files in Storage bucket `job-documents`; soft delete                                                        |
| `profiles`, `shop_settings`, `provinces`, `vehicle_brands` | users, invoice header, 77 provinces (Thai names only), brands (English names only; Thai spellings are search-only aliases) |

Rules enforced **in the database**, so no screen can get them wrong:

- **Who did it:** `created_by` / `updated_by` are stamped from the signed-in user on every
  business table (the client can't fake them); status changes and transfers are logged.
- **Access:** RLS on every table, nothing for anonymous users. Any active user reads and writes;
  only the owner hard-deletes, voids invoices, deletes payments or edits shop settings.
  Deactivated users see nothing.
- **Numbers:** `JOB-` / `INV-YYYYMM-0001` from a locked counter in **Bangkok** month — unique
  under concurrency, no gaps, never chosen by the client.
- **Money:** `numeric`; invoice totals are computed by `issue_invoice()` from the repair items
  (VAT added on top, or extracted when prices include VAT — `shop_settings.prices_include_vat`).
- **Storage:** private bucket, 20 MB, PDF/JPEG/PNG/WebP/HEIC, path
  `{vehicle_id}/{job_id}/{doc_type}/{uuid}.{ext}` checked against the job; no overwrites;
  only the owner deletes files. (Thai file names are kept in `documents.file_name` — Storage
  rejects non-ASCII keys.)

### Search

`search_all(q, max_results)` (RPC) searches customers, vehicles and jobs, returning the matched
field for highlighting. Thai has no spaces between words, so it uses `pg_trgm` trigram indexes on
a normalized `search_text` column instead of full-text search. Normalization (SQL in
`core_helpers` migration, mirrored in `src/lib/normalize.ts`) fixes ำ typed as ํ + า, Thai
digits, `+66` phones and plate spacing. Brand aliases make "โตโยต้า" find Toyota.
Benchmark (`pnpm db:bench`, 50k jobs, RLS on): p95 ≈ 95 ms, median ≈ 60 ms; through the API
40–130 ms. Re-check on the production region before go-live.

## Scripts

| Command                     | What it does                                                            |
| --------------------------- | ----------------------------------------------------------------------- |
| `pnpm dev`                  | Dev server                                                              |
| `pnpm build`                | Production build (fails on Cache Components / Suspense mistakes)        |
| `pnpm check`                | lint + typecheck + i18n check + unit tests                              |
| `pnpm i18n:check`           | Fails if `messages/th.json` and `en.json` differ in keys / placeholders |
| `pnpm test`                 | Vitest unit tests (`tests/unit`)                                        |
| `pnpm db:test`              | pgTAP database tests (`supabase/tests`)                                 |
| `pnpm exec playwright test` | Browser tests (`tests/e2e`); needs local Supabase + test users          |
| `pnpm format`               | Prettier                                                                |

The e2e tests use the test users from `pnpm db:reset` (or `pnpm db:dev-users`);
override with `E2E_*` env vars.

## Project layout

```
messages/{th,en}.json      all UI text (no literal strings in JSX — enforced by ESLint)
scripts/                   i18n-check, user scripts, dev users, search benchmark
supabase/                  config.toml, migrations/, seed.sql, tests/ (pgTAP), perf/ (benchmark)
src/proxy.ts               locale redirect → session refresh → login redirect
src/app/[locale]/          root layout; (auth)/login; (app)/ signed-in pages
src/components/ui/         shadcn components (enlarged for 16px text / big targets)
src/components/layout/     top bar, sidebar, language switcher, user menu, search box
src/features/<domain>/     schemas, Server Actions, domain components
src/i18n/                  next-intl routing / request config / navigation
src/lib/                   supabase clients, auth (DAL), formatters, normalize, validation helpers
tests/unit, tests/e2e      Vitest, Playwright
```

## Conventions

- **Auth:** `src/proxy.ts` only redirects early. Every page reads data through
  `requireUser()` / `requireOwner()` (`src/lib/auth/session.ts`), every Server Action
  re-checks the user, and Row Level Security is the final guard.
- **Cache Components:** anything that reads the session (cookies) must sit inside `<Suspense>`;
  the rest of the page is prerendered.
- **i18n:** Thai is the default (`/th`); the language choice is remembered in the `NEXT_LOCALE`
  cookie for a year. Zod schemas emit translation keys (`vmsg()`), the UI translates them.
- **Dates:** stored as UTC `timestamptz`, shown in Asia/Bangkok — Buddhist Era in Thai
  (16 ต.ค. 2569), Gregorian in English (16 Oct 2026). Use `src/lib/format/date.ts`.
- **Money:** `numeric` in the DB; client math in integer satang (`src/lib/format/money.ts`).
- **Colours:** `#27B7F5` (brand-500) is a fill with dark text only; brand-600 for focus rings,
  brand-700 for links. `tests/unit/theme-contrast.test.ts` enforces WCAG contrast.
- **Forms:** one Zod schema per form, used by the browser and re-checked by the Server Action.
  Forms send the **raw input** (`form.getValues()`), not the transformed output, because the
  server parses it again with the same schema. Server Actions return `ActionResult`
  (`src/lib/action-result.ts`): error keys, never text; database errors are mapped in
  `src/lib/db-errors.ts`.
- **Kept-alive pages:** Cache Components keeps recently visited pages mounted (hidden). Forms reset
  after a successful save; e2e tests find fields by role (`getByRole`), which skips hidden pages.
- **Ordering an RPC result** (e.g. `filter_customers`) by a column requires selecting that column.
- **Uploads:** the browser prepares files (`src/lib/uploads/prepare.ts`: HEIC → JPEG with the
  lazily loaded `heic-to` decoder, photos scaled to ≤ 2000 px), uploads them straight to the private
  `job-documents` bucket, then a Server Action records the row. Server Actions never carry files.
  `heic-to` bundles libheif (LGPL-3.0), loaded unmodified as a separate chunk.
- **Repair items:** totals are integer satang on screen (`src/features/jobs/totals.ts`) and computed
  again by the database (`line_total`, `save_job_items()`), using the same rounding.
- **Bills are handwritten** on paper; the app only records them (`record_bill()`): the total as
  written (pre-filled from the repair items), the bill-book number, date, note and an optional photo
  (`invoice_scan` document). No printing and no VAT calculation. The system still assigns its own
  `INV-YYYYMM-0001`. Payments keep `paid_amount` / `payment_status` current; the owner can void a
  bill (the number is never reused) and record a corrected one.
- **Single-row RPCs** (`create_job`, `record_bill`): don't call `.single()` on them — supabase-js
  then types the result as `never`, which compiles but hides mistakes.
- **Dashboard** (`src/features/dashboard`): today's counts are Bangkok days (`dashboard_summary()`).
  "Service due soon" (`service_due()`) lists reminders due within 14 days or **up to 90 days
  overdue**; older ones (customers who never came back) are hidden. "Mark as contacted" records the time.
- **Global search** (top bar): `/api/search` → `search_all()`; results grouped, matches highlighted
  with the same rules as the database (`src/features/search/highlight.ts`), keyboard ↑ ↓ Enter Esc,
  `/` and Ctrl+K focus it. A typed `+66` always means the country code, also for part of a number.
- `pnpm db:types` only replaces `src/types/database.ts` when generation succeeds (it used to write
  the error message into the file when the database was down).
