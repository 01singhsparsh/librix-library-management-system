# LIBRIX – Evaluator's report

**Topic:** Develop a Use Case Diagram for a Library Management System · **Subject:** Agile Software Development
**Reviewed:** 5 Nov 2026. Written to be critical: the strengths are real, and so are the gaps.

## 1. Verdict

A strong, unusually rigorous submission **provided you demonstrate it honestly**. The use case model is correct and traceable to real code,
the database design is above typical coursework, and the Agile and test records are truthful. The main weakness is *evidence*: most of the
user-interface behaviour has not been executed against the live backend, and 24 of 34 test cases are Not run. Close that gap before the viva.

| Criterion | Assessment | Indicative band* |
|---|---|---|
| UML correctness | Correct notation, justified relationships, boundary, generalisation. Minor overlap (Manage Books) acknowledged | Very good – excellent |
| Actor relationships | Student, Librarian, Administrator→Librarian generalisation matches the `is_staff()` implementation | Very good |
| Functional implementation | Every use case maps to a route/RPC; DB logic executed and passing; UI path not executed | Good (pending UI test run) |
| Database design | Normalised, constrained, RLS, atomic row-locked functions, audit trail | Excellent |
| Agile documentation | 34 stories, 4 sprints, DoD, ceremonies, honest planned-vs-actual metrics. All stories still *To do*, no sprint dates | Good |
| Test evidence | Register is honest; 10 Pass with true evidence; 24 Not run; no UI/e2e evidence | Fair – good |
| Presentation readiness | Strong visual identity, exports, viva script. No deployed URL or demo accounts yet | Good once deployed |

\*My judgement, not a marking scheme: your institution's rubric decides.

## 2. UML correctness (the core of the topic)
**Correct:** labelled system boundary containing only use cases; actors outside; ellipses with verb-phrase names; solid association lines;
dashed open-arrow `«include»`/`«extend»` drawn from the dependent use case towards the target (include: Borrow → Check Availability,
Accept Return → Calculate Fine; extend: Reserve → Borrow with the condition `[no copy available]`); hollow-triangle actor generalisation.

**Why each relationship is justified (examiners will ask):**
* *Borrow «include» Check Availability* – `request_borrow` always locks an available copy first; mandatory sub-behaviour.
* *Accept Return «include» Calculate Fine* – `return_book` always evaluates lateness; mandatory.
* *Reserve «extend» Borrow* – optional, only when the borrow flow finds no copy. (Direction is a classic trap: the arrow points to the **base** use case.)
* *Administrator → Librarian generalisation* – an admin can do everything a librarian can (`is_staff()` includes admin).
* *No «include Login»* – authentication is a precondition, not a sub-behaviour; twenty arrows would add noise.

**Weaknesses to acknowledge:**
1. *Manage Books* (admin) overlaps *Add/Update/Delete Book* (librarian). Kept because the brief lists it; same screen in the code.
2. *Check Availability* is both an actor-initiated use case and an included one. Legal UML, but be ready to explain.
3. Staff can also borrow (the database only requires a signed-in user); the diagram shows the intended primary roles, not every permitted action.
4. A use case diagram shows *what*, not *order*. The student-request → librarian-issue hand-off is described in preconditions, not drawn.

## 3. Implementation vs diagram (traceability)
All 28 distinct use cases map to a route and/or database function (table on the `/use-case-diagram` page). Two gaps were found by this review and **fixed**:
*View Borrowing History* had no page (added `/history`) and *Manage Categories* had no screen (added `/admin/categories`).

## 4. Database design
Strengths: 14 tables + 1 view, PK/FK/unique/check constraints, partial unique indexes (one open loan per copy; one active reservation per
member per book), triggers for `updated_at` and `total_copies`, `ON DELETE RESTRICT` protecting history, roles in a separate table,
RLS everywhere, row-locked security-definer functions, audit logging.
Open points: the Supabase security/performance advisors were not run; no pg_cron job exists (see §9).

## 5. Agile documentation
34 stories (133 planned points) in the required "As a… I want… so that…" form with priority, points, acceptance criteria, status; four sprints with
goal, tasks, deliverables, acceptance criteria and Definition of Done; ceremonies defined as process (explicitly *not* a log of meetings);
velocity/burndown label **Planned** vs **Actual** and Actual is computed only from stories really marked Done.
Weakness: every story is *To do*, so Actual is 0 % and the burndown is flat. That is honest but looks unfinished.
**Do not** bulk-mark Done to improve the picture; mark a story Done only after you have demonstrated it. Sprint dates are empty for the same reason: enter real dates.

## 6. Test evidence
See `TEST_REPORT.md`. Real: typecheck, build, control audit, layout smoke test, 15 database-level checks (10 recorded as Pass in the register).
Missing: browser end-to-end, true concurrency, auth/password-reset flows, mobile beyond the landing page.

## 7. Presentation readiness
Visual identity (navy / ivory / muted gold, serif display type) is consistent across all 27+ routes; every page has loading, empty and error states.
Not ready: no deployed URL and no demo accounts yet (by design: you create them, see §10).

## 8. Issues found during this review – fixed
1. No screen for *Manage Categories* → added.  2. No *Borrowing history* page → added.  3. Backend notification links used `/books/:id` → redirect added.
4. Fine-recalculation message read the wrong result key → corrected.  5. Diagram text too small beside its side panel and labels crossed by lines → full-width diagram, floating detail card, label halo.
6. Agile workspace and test register were empty → seeded truthfully (all To do / Not run).

## 9. Open risks (not fixed)
* **No automatic reminders.** Overdue marking and fine accrual run when staff press *Recalculate overdue fines*; "upcoming due date" notifications are not generated. A `pg_cron` job calling `calculate_fines` plus a due-soon notifier would close Module G.
* **Two codebases.** The Lovable project holds the Cloud backend and only an early landing page; the full application lives in this repository (the Lovable workspace ran out of credits, so it could not be extended there). Present the repository as the product.
* **Book covers** are hot-linked from Open Library; a few show scans with library stamps or inconsistent editions. Replace with uploaded images before a public release.
* **Email.** Confirmation and password-reset mail depend on your Supabase email settings and redirect-URL allow-list.
* **Bundle** is one ~1 MB chunk; route-level code splitting is a straightforward later improvement.
* Fines cannot be paid online by design (no gateway); a member with unpaid fines cannot borrow.

## 10. Before the viva – checklist
1. Run the three migrations on your Supabase project.  2. Deploy and set the two env vars.  3. Register three accounts; promote one librarian and one admin with `docs/PROMOTE_ROLES.sql`.
4. Execute the real UI path once end-to-end and record results in the Testing dashboard (Pass **or** Fail).  5. Mark only demonstrated stories Done; add real sprint dates.
6. Export the SVG/PNG/PlantUML and keep them on the desktop in case the network fails.
