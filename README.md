# Garage Manager (ระบบอู่ซ่อมรถ)

Web app for a small car repair garage in Thailand: customers, vehicles, repair jobs,
documents and invoices, in Thai and English. Spec: [garage-app-prompt.md](garage-app-prompt.md).

**Status:** Phase 1 (foundation) done — layout shell, Thai/English, login, protected pages.
Customers, vehicles, jobs, invoices and search arrive in Phases 2–6. This README is
completed in Phase 7 (deploy, user management).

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
pnpm user:create --username owner --password 'owner-pass-2026' --name 'สมชาย' --role owner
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

## Database migrations

Schema changes live only in `supabase/migrations/` (never edit the database through the dashboard).

```bash
pnpm exec supabase migration new <name>   # create a migration file
pnpm db:reset                             # re-create the local DB from all migrations (+ seed)
pnpm db:types                             # regenerate src/types/database.ts
```

## Scripts

| Command                     | What it does                                                            |
| --------------------------- | ----------------------------------------------------------------------- |
| `pnpm dev`                  | Dev server                                                              |
| `pnpm build`                | Production build (fails on Cache Components / Suspense mistakes)        |
| `pnpm check`                | lint + typecheck + i18n check + unit tests                              |
| `pnpm i18n:check`           | Fails if `messages/th.json` and `en.json` differ in keys / placeholders |
| `pnpm test`                 | Vitest unit tests (`tests/unit`)                                        |
| `pnpm exec playwright test` | Browser tests (`tests/e2e`); needs local Supabase + test users          |
| `pnpm format`               | Prettier                                                                |

The e2e tests expect two local users (override with `E2E_*` env vars):

```bash
pnpm user:create --username owner --password 'owner-pass-2026' --name 'สมชาย' --role owner
pnpm user:create --username staff --password 'staff-pass-2026' --name 'Somsak' --role staff
```

## Project layout

```
messages/{th,en}.json      all UI text (no literal strings in JSX — enforced by ESLint)
scripts/                   i18n-check, create-user
supabase/                  config.toml, migrations/, seed.sql (Phase 2)
src/proxy.ts               locale redirect → session refresh → login redirect
src/app/[locale]/          root layout; (auth)/login; (app)/ signed-in pages
src/components/ui/         shadcn components (enlarged for 16px text / big targets)
src/components/layout/     top bar, sidebar, language switcher, user menu, search box
src/features/<domain>/     schemas, Server Actions, domain components
src/i18n/                  next-intl routing / request config / navigation
src/lib/                   supabase clients, auth (DAL), formatters, validation helpers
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
