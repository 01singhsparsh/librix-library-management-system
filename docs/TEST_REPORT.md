# LIBRIX – Test execution report

Honest status as of 5 Nov 2026. A test is marked **Pass** only if it was executed and the actual result recorded.

## What was executed

| Evidence | Method | Result |
|---|---|---|
| Typecheck | `tsc -b --noEmit` | 0 errors |
| Production build | `vite build` | succeeds |
| Control audit (source scan) | every `<button>` (63) and internal `<Link>` (39) | all buttons have a handler/submit; all links resolve to real routes |
| Layout smoke test | headless Chromium on `/`, `/login`, `/use-case-diagram`, phone width | no page errors, no horizontal overflow |
| **Database-level functional test** | one transaction on the real database creating 3 temporary users, calling the real RPCs under `SET ROLE authenticated` with real JWT claims, then rolled back | 15 / 15 checks passed (below) |

### Database-level checks (all passed)
signup trigger creates profile + student role · `total_copies` trigger · `request_borrow` holds the copy · second student cannot take the last copy
(`NO_COPY_AVAILABLE`) · reserve unavailable book · duplicate reservation rejected (`ALREADY_RESERVED`) · student cannot call `issue_book`
(`FORBIDDEN`) · student cannot insert into `user_roles` (RLS) · student cannot call `admin_set_role` · issue sets due date = now + 14 days ·
RLS hides other members' loans (0 rows) · late return 3 days × 0.50 = **1.50** fine · return promotes first reservation to *ready* and notifies ·
record fine payment · renew extends due date · audit log written.

## Register state in the application
34 cases. **10 Pass** (TC-09, 10, 17, 20, 23, 24, 26, 27, 28, 29 – each recorded as "database-level run, UI not exercised"), **24 Not run**.

## NOT executed (be upfront with the examiner)
* No browser end-to-end run against the live backend: the build sandbox could not reach `supabase.co`. Registration, login, password reset,
  every button click and every form submission in the real UI are **untested by execution**.
* True simultaneous two-session concurrency (TC-18) was not run; only the sequential analogue.
* Mobile layouts were checked for overflow on the landing page only.
* Supabase security/performance advisors were not run.
