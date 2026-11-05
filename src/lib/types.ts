export type AppRole = 'student' | 'librarian' | 'admin';
export type CopyStatus = 'available' | 'borrowed' | 'reserved' | 'lost' | 'damaged';
export type TxnStatus = 'requested' | 'issued' | 'returned' | 'overdue' | 'rejected';
export type ReservationStatus = 'active' | 'ready' | 'fulfilled' | 'cancelled' | 'expired';
export type FineStatus = 'unpaid' | 'paid' | 'waived';
export type StoryStatus = 'todo' | 'in_progress' | 'done';
export type TestStatus = 'not_run' | 'pass' | 'fail';

export interface Profile {
  id: string; full_name: string; email: string | null; member_code: string;
  department: string | null; phone: string | null; avatar_url: string | null; created_at: string;
}
export interface Category { id: string; name: string; slug: string; description: string | null }
export interface Book {
  id: string; title: string; author: string; isbn: string; publisher: string | null;
  publication_year: number | null; category_id: string | null; description: string | null;
  cover_url: string | null; shelf_location: string | null; total_copies: number; created_at: string;
}
export interface CatalogueBook extends Book { category_name: string | null; category_slug: string | null; available_copies: number }
export interface BookCopy { id: string; book_id: string; accession_number: string; shelf_location: string | null; status: CopyStatus }
export interface Txn {
  id: string; copy_id: string; user_id: string; status: TxnStatus; requested_at: string;
  issued_at: string | null; due_date: string | null; returned_at: string | null; renewal_count: number;
}
export interface Reservation {
  id: string; book_id: string; user_id: string; status: ReservationStatus; queue_position: number;
  copy_id: string | null; ready_at: string | null; expires_at: string | null; created_at: string;
}
export interface Fine {
  id: string; transaction_id: string; user_id: string; amount: number; days_overdue: number;
  status: FineStatus; paid_at: string | null; note: string | null; created_at: string;
}
export interface Notification {
  id: string; user_id: string; kind: string; title: string; body: string | null; link: string | null;
  read_at: string | null; created_at: string;
}
export interface Settings {
  fine_per_day: number; loan_days: number; max_loans: number; max_renewals: number;
  reservation_hold_days: number; currency: string;
}
export interface AuditLog { id: string; actor_id: string | null; action: string; entity: string; entity_id: string | null; details: Record<string, unknown>; created_at: string }
export interface Sprint {
  id: string; number: number; name: string; goal: string; tasks: string[]; deliverables: string[];
  acceptance_criteria: string[]; definition_of_done: string[]; planned_points: number;
  start_date: string | null; end_date: string | null;
}
export interface Story {
  id: string; code: string; role: string; want: string; benefit: string; priority: string;
  story_points: number; acceptance_criteria: string[]; status: StoryStatus; sprint_id: string | null; completed_at: string | null;
}
export interface TestCase {
  id: string; code: string; scenario: string; preconditions: string | null; steps: string;
  expected: string; actual: string | null; status: TestStatus; tested_at: string | null;
}
