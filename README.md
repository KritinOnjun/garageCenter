# Garage Manager (ระบบอู่ซ่อมรถ)

Web app for a small car repair garage in Thailand: customers, vehicles, repair jobs,
documents and invoices, in Thai and English. Spec: [garage-app-prompt.md](garage-app-prompt.md).

**Status:** all 7 phases done — login, database, customers & vehicles, jobs, handwritten bills,
dashboard, global search, settings and user management. Next: [deploy](#deploy-to-production)
and go through the [go-live checklist](#go-live-checklist).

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

| Variable                               | Where           | Purpose                                                         |
| -------------------------------------- | --------------- | --------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | browser+server  | Supabase API URL                                                |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | browser+server  | Public key; access is limited by Row Level Security             |
| `SUPABASE_SECRET_KEY`                  | **server only** | Bypasses RLS. Used by Settings → Users and the `user:*` scripts |

## Users

Everyone signs in with a **username + password** — no email needed. Give each worker their
own account (never a shared login) so jobs, edits and uploads record who did them.
Public sign-up is disabled; the owner creates every account in **Settings → Users**
(ตั้งค่า → ผู้ใช้งาน): add a user, edit the name or role, set a new password when someone forgets
theirs, and deactivate people who leave (their name stays on old jobs; they can be reactivated).

The first owner of a new installation is created from the command line (the scripts also work
any time, e.g. if the only owner forgets their password):

```bash
pnpm user:create --username <username> --password <min 8 chars> --name '<display name>' --role owner|staff
pnpm user:set-password --username <username> --password <new password>
```

- Usernames: 3–32 characters, `a–z 0–9 . _ -`, case-insensitive. The display name can be Thai.
- Supabase Auth needs an email, so `somchai` is stored as `somchai@garage.local` behind the
  scenes (`src/lib/auth/username.ts`). That address is never shown and never mailed: accounts
  are created already confirmed, so no SMTP setup is needed.
- New users always start as `staff` (database trigger); Settings / the script then sets the role
  with the secret key. Nobody can change their own role or username (column privileges + RLS).
- There is always at least one active owner: the database refuses to demote or deactivate the
  last one (`profiles_keep_an_owner` trigger), and nobody can deactivate themselves.
- Deactivating a user bans them in Auth, deletes their sessions (trigger) and hides all data from
  them at once (RLS checks `is_active`). An access token already in their browser expires within
  the hour and is refused meanwhile.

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

| Table                                                      | Notes                                                                                                                    |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `customers`                                                | soft delete; `phone_*_digits` for duplicate checks; `tax_id`/`tax_branch` for companies                                  |
| `vehicles`                                                 | current owner; `plate_type` normal / red (ป้ายแดง) / none; plate unique per province, VIN unique                         |
| `vehicle_owner_changes`                                    | written by trigger when a vehicle is transferred                                                                         |
| `jobs`                                                     | one per visit; `JOB-YYYYMM-0001`; status times, service reminder; soft delete                                            |
| `job_status_history`                                       | written by trigger on every status change                                                                                |
| `job_items`                                                | repair lines; `line_total` computed; locked while the job has a live invoice                                             |
| `invoices` / `invoice_items`                               | handwritten bills, written only by `record_bill()` / `void_invoice()`; copy of lines + customer/vehicle                  |
| `payments`                                                 | cash / transfer / PromptPay / card; keep `paid_amount` / `payment_status` current                                        |
| `documents`                                                | scans per job; files in Storage bucket `job-documents`; soft delete                                                      |
| `profiles`, `shop_settings`, `provinces`, `vehicle_brands` | users, shop details, 77 provinces (Thai names only), brands (English names only; Thai spellings are search-only aliases) |

Rules enforced **in the database**, so no screen can get them wrong:

- **Who did it:** `created_by` / `updated_by` are stamped from the signed-in user on every
  business table (the client can't fake them); status changes and transfers are logged.
- **Access:** RLS on every table, nothing for anonymous users. Any active user reads and writes;
  only the owner hard-deletes, voids invoices, deletes payments or edits shop settings.
  Deactivated users see nothing.
- **Numbers:** `JOB-` / `INV-YYYYMM-0001` from a locked counter in **Bangkok** month — unique
  under concurrency, no gaps, never chosen by the client.
- **Money:** `numeric`; a bill's total is the amount written on the paper bill (`record_bill()`),
  pre-filled from the repair items. (`issue_invoice()` and the VAT columns from the original spec
  are still in the schema but unused — bills are handwritten.)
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
| `pnpm user:create`          | Create a user (first owner) — see [Users](#users)                       |
| `pnpm user:set-password`    | Set a user's password from the command line                             |
| `pnpm format`               | Prettier                                                                |

The e2e tests use the test users from `pnpm db:reset` (or `pnpm db:dev-users`);
override with `E2E_*` env vars. Run them against a production build, e.g.
`pnpm build && pnpm start -p 3100` and `E2E_BASE_URL=http://localhost:3100 pnpm exec playwright test`.
They add data (jobs, bills, `e2e.*` users) — local only, `pnpm db:reset` clears it.
**Never point them at production.**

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
- **Settings** (`src/features/settings`, owner only): shop details (the shop name shows in the top
  bar) and user management. User management needs the secret key, so it runs only in Server
  Actions after `requireOwner()` (`src/lib/supabase/admin.ts` is `server-only`).

## Deploy to production

Production = a **Supabase** project + a **Vercel** project, both in **Singapore** (closest to
Thailand). Free tiers work for trying it out; see [Costs and backups](#costs-and-backups) before
real use.

### 1. Supabase project

1. [supabase.com](https://supabase.com) → New project. Region **Southeast Asia (Singapore)**,
   a strong database password (keep it in a password manager).
2. Link it and push the schema (migrations only — **never** run `seed.sql` against production):

   ```bash
   pnpm exec supabase login
   pnpm exec supabase link --project-ref <project-ref>   # asks for the database password
   pnpm exec supabase db push                            # applies supabase/migrations/
   ```

   This also creates the private `job-documents` Storage bucket (20 MB per file).

3. Dashboard → **Authentication → Sign In / Providers**:
   - **Allow new users to sign up: off** (only the owner creates accounts).
   - **Email** provider: **on** (usernames sign in through it), **Confirm email**: either —
     accounts are created already confirmed, so no email is ever sent.
   - Minimum password length: **8** (matches the app).
4. Dashboard → **Project Settings → API Keys**: copy the project URL, the **publishable** key and a
   **secret** key.

`supabase/config.toml` only configures the local stack; the dashboard settings above are what count
in the cloud.

### 2. First owner

From your PC, with the production values in the environment (not in `.env.local`, which is for the
local stack):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co SUPABASE_SECRET_KEY=sb_secret_… \
  pnpm user:create --username <owner> --password '<min 8 chars>' --name '<ชื่อ>' --role owner
```

If this fails with an "invalid email" error, Supabase is rejecting the hidden
`@garage.local` placeholder (see the checklist): change `USERNAME_EMAIL_DOMAIN` in
`src/lib/auth/username.ts` to a domain you control (e.g. `users.<your-shop-domain>`) before anyone
signs in. Nothing is ever sent to it.

Everyone else is then added by the owner in **Settings → Users**.

### 3. Vercel project

1. [vercel.com](https://vercel.com) → Add New → Project → import this Git repository
   (framework Next.js, package manager pnpm — detected automatically).
2. **Environment Variables** (Production, and Preview if you use it):

   | Name                                   | Value                                 |
   | -------------------------------------- | ------------------------------------- |
   | `NEXT_PUBLIC_SUPABASE_URL`             | `https://<project-ref>.supabase.co`   |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…`                    |
   | `SUPABASE_SECRET_KEY`                  | `sb_secret_…` — mark it **Sensitive** |

   Never give the secret key a `NEXT_PUBLIC_` prefix.

3. Deploy. `vercel.json` pins the server functions to **`sin1`** (Singapore), next to the database.
4. Optional: Settings → Domains for your own domain. No Supabase URL settings are needed (the app
   sends no emails and uses no OAuth redirects).

### Updating production

Commit migrations with the code, then **`supabase db push` first, deploy second** (new code may
need the new schema). Migrations must stay backwards compatible for the minute in between.
Run `pnpm check`, `pnpm db:test` and the e2e tests locally before pushing.

### Go-live checklist

- [ ] Supabase project and Vercel functions are both in **Singapore** (Supabase: Project Settings →
      General; Vercel: Project → Settings → Functions shows `sin1`).
- [ ] `supabase db push` applied every migration (`pnpm exec supabase migration list` shows local =
      remote).
- [ ] Sign-ups disabled; Email provider enabled; minimum password length 8.
- [ ] **`@garage.local` works on the cloud:** `pnpm user:create` for the first owner succeeded and the
      owner can sign in on the deployed site. Then add a test staff user in Settings, sign in as them,
      deactivate them and check the sign-in is refused.
- [ ] Staff cannot open `/th/settings` (they land on the dashboard).
- [ ] The three env vars are set on Vercel; `SUPABASE_SECRET_KEY` is marked Sensitive and has no
      `NEXT_PUBLIC_` prefix.
- [ ] Upload a photo from a phone (incl. an iPhone HEIC) to a test job, open it, then delete the test
      job as the owner.
- [ ] Search feels instant on the deployed site (type a plate and a phone number). For numbers,
      run the benchmark on a **separate staging project** in the same region — it loads 50k fake jobs,
      never run it on production. After `supabase db push` and one `pnpm user:create … --role staff`
      there:
      `psql "$STAGING_DB_URL" -f supabase/perf/search-benchmark-load.sql -f supabase/perf/search-benchmark-run.sql -f supabase/perf/search-benchmark-cleanup.sql`
      (target: p95 under 300 ms).
- [ ] Shop details filled in under Settings (the name shows in the top bar).
- [ ] Backups decided (below) and the database password + secret key stored safely.

### Costs and backups

- **Supabase Free** pauses a project after 7 days without activity (e.g. a long holiday) and has
  no downloadable backups; 500 MB database, 1 GB file storage (scans add up).
  **Pro** (about US$25/month) never pauses, keeps 7 days of daily backups and includes 8 GB
  database / 100 GB storage — recommended once the shop relies on it. Point-in-time recovery is a
  paid add-on.
- Extra safety on any plan: a periodic `pnpm exec supabase db dump --linked -f backup.sql`
  (schema) and `--data-only` dump, kept off-site. Storage files are not in database dumps.
- **Vercel Hobby** is for non-commercial use; a business should use **Pro**.

### Service reminders over LINE (future)

Not built. Extension point: a daily job at 08:00 Bangkok time (Vercel Cron `0 1 * * *` UTC, or
Supabase `pg_cron` + an Edge Function) calls `service_due()` and sends each customer a message
through the **LINE Messaging API** (an official account; LINE Notify was discontinued in 2025),
then sets `jobs.reminder_notified_at` like "Mark as contacted" does. Customers would first have to
add the shop's LINE account and be linked to their customer record.

## Known gaps

- No offline mode: the shop needs internet (a phone hotspot works).
- Bills are recorded, not printed; there is no VAT calculation or e-Tax invoice.
- Dark mode and a mobile-first layout are not done (designed for a PC; usable on a tablet).
- No audit-log screen: who created/changed each record is stored (`created_by` / `updated_by`,
  status history) and shown for documents and payments, but there is no page listing all changes.
- Users are listed up to 1,000 (plenty for one garage).
