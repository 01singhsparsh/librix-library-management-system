# LIBRIX – Viva demonstration sequence (≈ 10 minutes)

**Preparation (day before).** Three accounts registered: `student`, `librarian`, `admin` (promote via `docs/PROMOTE_ROLES.sql`). Use two browser profiles
so roles are open side by side. Have a pre-made loan history so charts are not empty. Keep the exported SVG/PNG open as a fallback.

| # | Min | Show | Say |
|---|---|---|---|
| 1 | 0:45 | **Landing** page | "LIBRIX is a university library system. Live statistics come straight from the database." |
| 2 | 2:30 | **System Architecture & Use Case Diagram** – click *Borrow Book*, then *Reserve Book*, then *Accept Book Return* | Three actors, system boundary. Walk the three relationships and *why* (include = mandatory, extend = optional under a condition). Mention Administrator→Librarian generalisation and why Login is not «include»d. |
| 3 | 0:45 | Scroll to **traceability table** | "Every ellipse maps to a real route or database function, so the diagram is validated against the build, not drawn in isolation." |
| 4 | 1:30 | **Student**: catalogue search/filter → book details → *Request to borrow* | Per-copy status; one copy now *reserved*. |
| 5 | 1:00 | **Second student**: request the same last copy → error; *Reserve* it | Concurrency: `FOR UPDATE SKIP LOCKED`; duplicate reservation blocked by a partial unique index. |
| 6 | 1:15 | **Librarian**: Borrowing → *Issue*; then Returns → *Accept return* on a late loan | Due date from settings; late return creates a fine = days × rate; queue promoted, member notified. |
| 7 | 0:45 | **Fines** | "Payments are recorded manually, deliberately: there is no gateway and we do not pretend there is." |
| 8 | 1:00 | **Admin**: dashboard charts, Settings (change fine rate), Audit logs | Governance and traceability. |
| 9 | 0:45 | **Agile workspace** → Backlog, Sprints, Metrics | 34 stories, 4 sprints, DoD. Planned vs Actual are separate; Actual counts only stories truly marked Done. |
| 10 | 0:30 | **Testing dashboard** | "Honest register: Pass only where executed; the rest are Not run." |

## If something fails live
Switch to the exported SVG/PNG and `docs/TEST_REPORT.md`; explain the database-level execution (15 checks) that does not depend on the UI.

## Likely examiner questions
* **Include vs extend?** Include: base cannot complete without it, always happens. Extend: optional, conditional, base is complete without it. Arrow of extend points to the base.
* **Why generalise Administrator?** Because `is_staff()` grants admins every librarian capability; it avoids duplicate associations.
* **Why is Login not included everywhere?** It is a precondition; including it twenty times adds no information.
* **How do you stop two students borrowing the last copy?** One transaction; the copy row is locked with `FOR UPDATE SKIP LOCKED`; a partial unique index on open loans is the backstop.
* **Can a student make themselves admin?** No: `user_roles` has no insert policy; only `admin_set_role()` (admin-checked) can change roles. Tested.
* **Where is security enforced?** In Row Level Security and the database functions; the route guards only improve UX.
* **How is this Agile?** Backlog with acceptance criteria, four goal-driven sprints, Definition of Done, ceremonies, planned-vs-actual metrics, and a test register.
* **What is not finished?** Be direct: no scheduled reminders; browser end-to-end tests still to run; no payment gateway by design.
