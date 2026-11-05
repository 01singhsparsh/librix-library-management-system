# LIBRIX – Entity Relationship Diagram

Rendered by GitHub, VS Code and https://mermaid.live. Matches `supabase/migrations/20261103000001_core_schema_and_seed.sql`.

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "1:1 (id)"
  AUTH_USERS ||--o{ USER_ROLES : has
  PROFILES ||--o{ BORROW_TRANSACTIONS : borrows
  PROFILES ||--o{ RESERVATIONS : queues
  PROFILES ||--o{ FINES : owes
  PROFILES ||--o{ NOTIFICATIONS : receives
  PROFILES ||--o{ USER_PREFERENCES : declares
  PROFILES ||--o{ AUDIT_LOGS : acts
  CATEGORIES ||--o{ BOOKS : classifies
  CATEGORIES ||--o{ USER_PREFERENCES : "favourite of"
  BOOKS ||--|{ BOOK_COPIES : "has physical"
  BOOKS ||--o{ RESERVATIONS : "queued for"
  BOOK_COPIES ||--o{ BORROW_TRANSACTIONS : "lent as"
  BOOK_COPIES |o--o{ RESERVATIONS : "held for"
  BORROW_TRANSACTIONS ||--o| FINES : "may incur"
  AGILE_SPRINTS ||--o{ AGILE_STORIES : contains
  PROFILES ||--o{ TEST_CASES : "tested by"

  PROFILES { uuid id PK "= auth.users.id" text full_name text email text member_code UK text department text phone }
  USER_ROLES { uuid id PK uuid user_id FK app_role role "student|librarian|admin" }
  CATEGORIES { uuid id PK text name UK text slug UK }
  BOOKS { uuid id PK text title text author text isbn UK text publisher int publication_year uuid category_id FK text shelf_location int total_copies }
  BOOK_COPIES { uuid id PK uuid book_id FK text accession_number UK copy_status status "available|borrowed|reserved|lost|damaged" }
  BORROW_TRANSACTIONS { uuid id PK uuid copy_id FK uuid user_id FK txn_status status timestamptz issued_at timestamptz due_date timestamptz returned_at int renewal_count }
  RESERVATIONS { uuid id PK uuid book_id FK uuid user_id FK reservation_status status int queue_position uuid copy_id FK timestamptz expires_at }
  FINES { uuid id PK uuid transaction_id FK_UK uuid user_id FK numeric amount int days_overdue fine_status status timestamptz paid_at }
  NOTIFICATIONS { uuid id PK uuid user_id FK text kind text title timestamptz read_at }
  USER_PREFERENCES { uuid id PK uuid user_id FK uuid category_id FK }
  AUDIT_LOGS { uuid id PK uuid actor_id FK text action text entity jsonb details }
  LIBRARY_SETTINGS { int id PK "always 1" numeric fine_per_day int loan_days int max_loans int max_renewals int reservation_hold_days }
  AGILE_SPRINTS { uuid id PK int number UK text name text goal }
  AGILE_STORIES { uuid id PK text code UK text role story_status status int story_points uuid sprint_id FK }
  TEST_CASES { uuid id PK text code UK test_status status "not_run|pass|fail" text actual }
```

## Integrity rules enforced by the database

| Rule | Mechanism |
|---|---|
| A copy can have only one open loan | `UNIQUE INDEX uq_txn_open_copy ON borrow_transactions(copy_id) WHERE status IN ('requested','issued','overdue')` |
| A member has at most one active reservation per book | `UNIQUE INDEX uq_reservation_active ON reservations(user_id, book_id) WHERE status IN ('active','ready')` |
| No double allocation under concurrency | `SELECT … FOR UPDATE SKIP LOCKED` inside `request_borrow` |
| One fine per loan | `fines.transaction_id UNIQUE` |
| `books.total_copies` is never edited by hand | trigger `sync_total_copies` |
| Loan history cannot be orphaned | `ON DELETE RESTRICT` from `borrow_transactions.copy_id` |
| Roles cannot be self-assigned | no INSERT policy on `user_roles`; only `admin_set_role()` (admin-checked) changes it |
