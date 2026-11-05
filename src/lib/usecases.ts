/** Single source of truth for the UML model. The SVG, PNG and PlantUML outputs are all generated from this. */
export type ActorName = 'Student' | 'Librarian' | 'Administrator';
export type Zone = 'shared' | 'student' | 'librarian' | 'admin';

export interface UseCase {
  id: string; label: string; zone: Zone; actors: ActorName[]; // direct associations
  desc: string; pre: string; post: string; impl: string; route?: string;
}

export const USE_CASES: UseCase[] = [
  // ---- shared ----
  { id: 'login', label: 'Login', zone: 'shared', actors: ['Student', 'Librarian'], route: '/login',
    desc: 'An actor proves their identity with email and password to obtain a session.', pre: 'Actor has an account.', post: 'A persistent session exists; the actor sees the pages allowed by their role.',
    impl: 'Supabase Auth signInWithPassword; roles read from user_roles; route guards RequireAuth / RequireRole.' },
  { id: 'search', label: 'Search Books', zone: 'shared', actors: ['Student', 'Librarian'], route: '/catalogue',
    desc: 'Find titles by title, author or ISBN, filter by category/availability, sort and page through results.', pre: 'Actor is signed in.', post: 'A paginated list of matching books is shown.',
    impl: 'books_catalogue view with ilike search, category and availability filters, 4 sort orders, server-side range pagination.' },
  // ---- student ----
  { id: 'register', label: 'Register', zone: 'student', actors: ['Student'], route: '/register',
    desc: 'A new member creates a student account and may declare reading interests.', pre: 'Actor has no account.', post: 'Account, profile, student role, member number and welcome notification exist.',
    impl: 'auth.signUp + trigger handle_new_user (profile, student role, notification); optional user_preferences insert.' },
  { id: 'details', label: 'View Book Details', zone: 'student', actors: ['Student'], route: '/catalogue/:id',
    desc: 'Open a title to see its metadata, description, shelf and every physical copy.', pre: 'Actor is signed in.', post: 'Details and per-copy status are displayed.',
    impl: 'books_catalogue + book_copies read; per-copy status table.' },
  { id: 'availability', label: 'Check Availability', zone: 'student', actors: ['Student'], route: '/catalogue/:id',
    desc: 'See whether at least one physical copy is on the shelf.', pre: 'A book exists.', post: 'Available / total copy counts are shown.',
    impl: 'available_copies computed from book_copies.status = available.' },
  { id: 'borrow', label: 'Borrow Book', zone: 'student', actors: ['Student'], route: '/catalogue/:id',
    desc: 'Request a copy of an available book; a librarian later issues it at the desk.', pre: 'Signed in, below loan limit, no unpaid fines, no existing loan of this title.', post: 'A requested transaction exists and one copy is held (status reserved).',
    impl: 'RPC request_borrow: locks one copy with FOR UPDATE SKIP LOCKED; validates limits and fines; writes audit log and notification.' },
  { id: 'reserve', label: 'Reserve Book', zone: 'student', actors: ['Student'], route: '/catalogue/:id',
    desc: 'Join the queue for a title when every copy is out.', pre: 'No copy is available; no active reservation by this member.', post: 'An active reservation with a queue position exists.',
    impl: 'RPC reserve_book; unique partial index prevents duplicate active reservations; _release_copy promotes the queue on return.' },
  { id: 'history', label: 'View Borrowing History', zone: 'student', actors: ['Student'], route: '/history',
    desc: 'Review every past and current loan.', pre: 'Signed in.', post: 'The member’s own transactions are listed.',
    impl: 'borrow_transactions filtered by RLS to the member’s own rows.' },
  { id: 'due', label: 'View Due Dates', zone: 'student', actors: ['Student'], route: '/dashboard',
    desc: 'See when each current loan is due and renew it within the limit.', pre: 'Member has an issued loan.', post: 'Due dates and overdue state are shown; renewal extends the date.',
    impl: 'Student dashboard; RPC renew_book enforces max renewals and no pending reservations.' },
  { id: 'fines', label: 'View Fines', zone: 'student', actors: ['Student'], route: '/fines',
    desc: 'See outstanding and paid fines.', pre: 'Signed in.', post: 'The member’s fines and totals are shown.',
    impl: 'fines table filtered by RLS to the member’s own rows.' },
  { id: 'notifications', label: 'Receive Notifications', zone: 'student', actors: ['Student'], route: '/notifications',
    desc: 'Be told about requests, issues, returns, overdue loans, reservation availability and fines.', pre: 'Signed in.', post: 'In-app notifications with an unread badge are available.',
    impl: 'notifications written by database functions; realtime unread counter; mark read / delete.' },
  { id: 'profile', label: 'Update Profile', zone: 'student', actors: ['Student'], route: '/profile',
    desc: 'Edit name, department, phone, reading preferences and password.', pre: 'Signed in.', post: 'Profile and preferences are saved.',
    impl: 'profiles update (own row only, RLS); user_preferences; auth.updateUser.' },
  // ---- librarian ----
  { id: 'addbook', label: 'Add Book', zone: 'librarian', actors: ['Librarian'], route: '/manage/books',
    desc: 'Create a title and register its physical copies.', pre: 'Actor is staff.', post: 'Book and copies exist with unique ISBN / accession numbers.',
    impl: 'books + book_copies insert (staff RLS); total_copies kept by trigger.' },
  { id: 'updatebook', label: 'Update Book', zone: 'librarian', actors: ['Librarian'], route: '/manage/books',
    desc: 'Edit metadata or mark a copy lost / damaged / available.', pre: 'Book exists.', post: 'Changes are saved.',
    impl: 'books / book_copies update (staff RLS).' },
  { id: 'deletebook', label: 'Delete Book', zone: 'librarian', actors: ['Librarian'], route: '/manage/books',
    desc: 'Remove a title that has no loan history.', pre: 'Book exists.', post: 'Book and copies are removed, or deletion is refused if history exists.',
    impl: 'books delete; ON DELETE RESTRICT on borrow_transactions protects history.' },
  { id: 'issue', label: 'Issue Book', zone: 'librarian', actors: ['Librarian'], route: '/borrowing',
    desc: 'Approve a pending request and hand the copy to the member, or reject it.', pre: 'A requested transaction exists.', post: 'Transaction is issued with a due date; copy is borrowed.',
    impl: 'RPC issue_book / reject_borrow; due date from library_settings.loan_days.' },
  { id: 'managereservations', label: 'Manage Reservations', zone: 'librarian', actors: ['Librarian'], route: '/reservations',
    desc: 'Monitor every queue and cancel reservations.', pre: 'Actor is staff.', post: 'Reservation states are current.',
    impl: 'reservations read for staff; RPC cancel_reservation; automatic promotion and hold expiry.' },
  { id: 'transactions', label: 'View Transactions', zone: 'librarian', actors: ['Librarian'], route: '/borrowing',
    desc: 'Browse pending, active and historical transactions.', pre: 'Actor is staff.', post: 'Transactions are listed with status and member.',
    impl: 'borrow_transactions read for staff with pagination.' },
  { id: 'return', label: 'Accept Book Return', zone: 'librarian', actors: ['Librarian'], route: '/returns',
    desc: 'Record a returned copy; late returns raise a fine and the next reservation is promoted.', pre: 'Copy has an active loan.', post: 'Loan is returned; copy is available or held for the next reservation.',
    impl: 'RPC return_book (row-locked); calls fine calculation and _release_copy.' },
  { id: 'calcfine', label: 'Calculate Fine', zone: 'librarian', actors: ['Librarian'], route: '/fines',
    desc: 'Compute fines from days late × the configured daily rate.', pre: 'A loan is overdue or being returned late.', post: 'Fine rows are created or updated.',
    impl: 'Inside return_book, and RPC calculate_fines (bulk overdue sweep) from the Fines page.' },
  // ---- administrator ----
  { id: 'manageusers', label: 'Manage Users', zone: 'admin', actors: ['Administrator'], route: '/admin/users',
    desc: 'View all members and their roles.', pre: 'Actor is admin.', post: 'User list is current.',
    impl: 'profiles + user_roles read; role changes only through admin_set_role.' },
  { id: 'managelibrarians', label: 'Manage Librarians', zone: 'admin', actors: ['Administrator'], route: '/admin/users',
    desc: 'Grant or remove the librarian and administrator roles.', pre: 'Actor is admin.', post: 'Role assignment changed and audited.',
    impl: 'RPC admin_set_role (admin-only, audited).' },
  { id: 'managebooks', label: 'Manage Books', zone: 'admin', actors: ['Administrator'], route: '/manage/books',
    desc: 'Oversee the whole catalogue with full control of titles and copies.', pre: 'Actor is admin.', post: 'Catalogue reflects administrative changes.',
    impl: 'Same catalogue screen as the librarian; admins hold staff rights.' },
  { id: 'managecategories', label: 'Manage Categories', zone: 'admin', actors: ['Administrator'], route: '/admin/categories',
    desc: 'Create, rename and delete categories.', pre: 'Actor is admin.', post: 'Category list is updated.',
    impl: 'categories insert / update / delete (admin delete policy).' },
  { id: 'finerules', label: 'Manage Fine Rules', zone: 'admin', actors: ['Administrator'], route: '/settings',
    desc: 'Set fine per day, loan period, loan and renewal limits, hold days.', pre: 'Actor is admin.', post: 'New rules apply to future transactions.',
    impl: 'library_settings update (admin RLS); read by the circulation functions.' },
  { id: 'reports', label: 'Generate Reports', zone: 'admin', actors: ['Administrator'], route: '/analytics',
    desc: 'Export circulation, category and most-borrowed figures as CSV.', pre: 'Actor is admin.', post: 'A CSV report is downloaded.',
    impl: 'Analytics RPCs rendered to a CSV file in the browser.' },
  { id: 'analytics', label: 'View Analytics', zone: 'admin', actors: ['Administrator'], route: '/analytics',
    desc: 'See monthly borrowing, category distribution and most-borrowed charts.', pre: 'Actor is admin.', post: 'Live charts are shown.',
    impl: 'RPCs analytics_monthly_borrowing, analytics_category_distribution, analytics_most_borrowed, get_admin_totals.' },
  { id: 'audit', label: 'View Audit Logs', zone: 'admin', actors: ['Administrator'], route: '/audit-logs',
    desc: 'Inspect the trail of borrows, returns, fines and role changes.', pre: 'Actor is admin.', post: 'Audit entries are listed and filterable.',
    impl: 'audit_logs readable by admins only (RLS); written by security-definer functions.' },
];

export interface Relation { from: string; to: string; kind: 'include' | 'extend'; note?: string; why: string }
export const RELATIONS: Relation[] = [
  { from: 'borrow', to: 'availability', kind: 'include', why: 'Every borrow request must first establish that a copy is available; request_borrow performs this check (locking the copy) every time, so the behaviour is mandatory, not optional.' },
  { from: 'return', to: 'calcfine', kind: 'include', why: 'Every return runs the fine calculation (late or not); return_book always evaluates the due date, so the behaviour is always part of Accept Book Return.' },
  { from: 'reserve', to: 'borrow', kind: 'extend', note: '[no copy available]', why: 'Reserving is optional behaviour that only occurs when the borrow flow finds no available copy. The extension point is “No copy available” on Borrow Book.' },
];

export const ACTORS: { name: ActorName; role: string; desc: string }[] = [
  { name: 'Student', role: 'Primary actor', desc: 'A registered library member. Searches the catalogue, requests and reserves books, tracks loans, due dates, fines and notifications, and manages their own profile. Can only ever see their own private records (enforced by Row Level Security).' },
  { name: 'Librarian', role: 'Primary actor', desc: 'Library staff who run circulation: maintain the catalogue and copies, issue and receive books, manage reservation queues and fines, and review transactions.' },
  { name: 'Administrator', role: 'Primary actor (specialises Librarian)', desc: 'Senior staff who additionally govern the system: users and roles, categories, fine rules, reports, analytics and audit logs. Because an administrator can do everything a librarian can, the model uses actor generalisation (Administrator → Librarian), so Login, Search Books and the circulation use cases are inherited rather than redrawn.' },
];

/* ---------- Layout ---------- */
export const W = 1170, H = 1180;
export const COL = { student: 345, shared: 572, right: 800 };
export const RX = 108, RY = 22;
const librarianY = [270, 322, 374, 426, 478, 530, 590, 666];
export const LIB_ORDER = ['addbook', 'updatebook', 'deletebook', 'issue', 'managereservations', 'transactions', 'return', 'calcfine'];
export const STU_ORDER = ['register', 'details', 'availability', 'borrow', 'reserve', 'history', 'due', 'fines', 'notifications', 'profile'];
export const ADM_ORDER = ['manageusers', 'managelibrarians', 'managebooks', 'managecategories', 'finerules', 'reports', 'analytics', 'audit'];

export function pos(id: string): { x: number; y: number } {
  let i = STU_ORDER.indexOf(id); if (i >= 0) return { x: COL.student, y: 290 + i * 84 };
  i = LIB_ORDER.indexOf(id); if (i >= 0) return { x: COL.right, y: librarianY[i] };
  i = ADM_ORDER.indexOf(id); if (i >= 0) return { x: COL.right, y: 742 + i * 50 };
  if (id === 'login') return { x: COL.shared, y: 100 };
  if (id === 'search') return { x: COL.shared, y: 190 };
  throw new Error('unknown use case ' + id);
}
export const ACTOR_POS: Record<ActorName, { x: number; y: number }> = { Student: { x: 95, y: 150 }, Librarian: { x: 1075, y: 150 }, Administrator: { x: 1075, y: 800 } };
export const byId = (id: string) => USE_CASES.find((u) => u.id === id)!;

/* ---------- PlantUML ---------- */
export function plantUml(): string {
  const alias = (id: string) => 'UC_' + id;
  const lines: string[] = ['@startuml', "' LIBRIX – Use Case Diagram (generated from the same model as the SVG/PNG)", 'left to right direction', 'skinparam packageStyle rectangle', 'skinparam shadowing false', '',
    'actor Student', 'actor Librarian', 'actor Administrator', '', 'rectangle "LIBRIX Library Management System" {'];
  USE_CASES.forEach((u) => lines.push(`  usecase "${u.label}" as ${alias(u.id)}`));
  lines.push('}', '');
  USE_CASES.forEach((u) => u.actors.forEach((a) => lines.push(`${a} --> ${alias(u.id)}`)));
  lines.push('', "' Actor generalisation: an Administrator can do everything a Librarian can", 'Administrator --|> Librarian', '');
  RELATIONS.forEach((r) => lines.push(`${alias(r.from)} ..> ${alias(r.to)} : <<${r.kind}>>` + (r.note ? `\nnote on link : ${r.note}` : '')));
  lines.push('@enduml');
  return lines.join('\n');
}
