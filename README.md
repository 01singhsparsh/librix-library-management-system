# LIBRIX – Intelligent Library Management System

University library management system built for the *Agile Software Development* project topic
**"Develop a Use Case Diagram for a Library Management System"**.

React + TypeScript + Tailwind frontend · Supabase (PostgreSQL, Auth, Row Level Security, RPC functions) backend.

## What is in this repository

| Path | Purpose |
|---|---|
| `src/` | The application (Vite + React + TypeScript + Tailwind, Recharts, Lucide) |
| `supabase/migrations/` | Full database: schema, RLS policies, atomic RPC functions, seed catalogue, Agile + test register seed |
| `docs/uml/` | Use case diagram as **SVG**, **PNG** and editable **PlantUML** |
| `docs/ER_DIAGRAM.md` | Entity relationship diagram (Mermaid) and integrity rules |
| `docs/ARCHITECTURE.md` | Architecture and security model |
| `docs/EVALUATION.md` | Critical evaluator's report (UML, actors, implementation, DB, Agile, tests, readiness) |
| `docs/TEST_REPORT.md` | What was actually executed, and what was not |
| `docs/VIVA_GUIDE.md` | Demo sequence and likely examiner questions |
| `docs/PROMOTE_ROLES.sql` | How to create the first librarian / administrator |

## Roles
`student` (default on sign-up), `librarian`, `admin`. Roles live in `user_roles`, never on the profile, and are checked by
`has_role()` / `is_staff()` security-definer functions. Nobody becomes admin automatically and **no demo passwords exist in the code**.

## Setup

1. **Supabase project** – create one (or use Lovable Cloud). Run, in order, in the SQL editor:
   `supabase/migrations/20261103000001_core_schema_and_seed.sql`, `…0002_agile_and_test_seed.sql`, `…0003_test_cases_seed.sql`.
2. **Auth settings** – Authentication → URL configuration: add your deployed URL and `http://localhost:5173` to *Redirect URLs*
   (needed for password reset). Decide whether *Confirm email* is on; with it on, sign-ups must click the emailed link.
3. **Environment** – `cp .env.example .env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`
   (the public/anon key only – never the service-role key).
4. `npm install && npm run dev` (development) or `npm run build` (production, output in `dist/`).
5. Register in the app, then promote yourself using `docs/PROMOTE_ROLES.sql`.
6. Deploy `dist/` to Vercel (a `vercel.json` SPA rewrite is included) and set the same two environment variables.

## Scripts
`npm run dev` · `npm run build` (typecheck + bundle) · `npm run typecheck` · `npm run preview` 

## Known limitations
See `docs/EVALUATION.md` §10. In short: no payment gateway (payments are recorded manually); no scheduled job for due-soon
reminders; browser-level end-to-end tests were not executed; the bundle is a single 1 MB chunk.
