# LIBRIX – Architecture

```
Browser (React SPA, Vite)
   │  supabase-js with the PUBLIC publishable key only
   ▼
Supabase
 ├─ Auth ............ email/password, sessions, password reset
 ├─ PostgREST ....... table/view reads & simple writes, every request filtered by Row Level Security
 └─ PostgreSQL
     ├─ tables (14) + view books_catalogue
     ├─ RLS policies on every table
     └─ SECURITY DEFINER RPC functions for all critical transactions
```

## Why circulation is in database functions
`request_borrow`, `issue_book`, `reject_borrow`, `return_book`, `renew_book`, `reserve_book`, `cancel_reservation`,
`calculate_fines`, `record_fine_payment`, `waive_fine` run **inside one transaction**, lock the rows they change
(`FOR UPDATE`, `FOR UPDATE SKIP LOCKED` when picking a copy), validate the caller's role and limits **server-side**, write
`audit_logs` and `notifications`, and cannot be bypassed from the browser. Two students requesting the last copy cannot both win.

## Security model
* RLS is enabled on every table. Members read only their own loans, reservations, fines, notifications, preferences.
* Staff (`librarian`, `admin`) read operational data; only `admin` reads `audit_logs` or changes settings and roles.
* `user_roles` has no INSERT/UPDATE policy; roles change only through `admin_set_role()`, which checks `has_role(auth.uid(),'admin')`.
* No secret ever reaches the browser: only the publishable key is used; `.env` is git-ignored.
* Route guards (`RequireAuth`, `RequireRole`) are a **usability** layer; the real enforcement is RLS and the function checks.

## Frontend structure
`src/pages` (one file per area), `src/components` (shell, guards, UI kit, UML SVG), `src/lib` (Supabase client, auth context,
types, query helpers, the UML model in `usecases.ts`), `src/hooks` (async loading hook).

The UML model (`src/lib/usecases.ts`) is the **single source of truth** for the interactive diagram, the SVG, the PNG and the PlantUML.
