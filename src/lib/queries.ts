import { supabase } from './supabase';

/** Embedded select: transaction -> copy -> book, plus borrower. FK hints avoid ambiguity (user_id / issued_by / returned_to all point to profiles). */
export const TXN_SELECT =
  '*, book_copies(accession_number, book_id, books(id, title, author, cover_url, category_id, categories(name))), borrower:profiles!borrow_transactions_user_id_fkey(full_name, email, member_code)';
export const RES_SELECT = '*, books(id, title, author, cover_url), member:profiles!reservations_user_id_fkey(full_name, member_code)';
export const FINE_SELECT =
  '*, member:profiles!fines_user_id_fkey(full_name, email, member_code), borrow_transactions(book_copies(books(title)))';

export interface TxnRow {
  id: string; copy_id: string; user_id: string; status: 'requested' | 'issued' | 'returned' | 'overdue' | 'rejected';
  requested_at: string; issued_at: string | null; due_date: string | null; returned_at: string | null; renewal_count: number;
  book_copies: { accession_number: string; book_id: string; books: { id: string; title: string; author: string; cover_url: string | null; category_id: string | null; categories: { name: string } | null } } | null;
  borrower: { full_name: string; email: string | null; member_code: string } | null;
}
export interface ResRow {
  id: string; book_id: string; user_id: string; status: 'active' | 'ready' | 'fulfilled' | 'cancelled' | 'expired'; queue_position: number;
  ready_at: string | null; expires_at: string | null; created_at: string;
  books: { id: string; title: string; author: string; cover_url: string | null } | null;
  member: { full_name: string; member_code: string } | null;
}
export interface FineRow {
  id: string; transaction_id: string; user_id: string; amount: number; days_overdue: number; status: 'unpaid' | 'paid' | 'waived'; paid_at: string | null; note: string | null; created_at: string;
  member: { full_name: string; email: string | null; member_code: string } | null;
  borrow_transactions: { book_copies: { books: { title: string } | null } | null } | null;
}

export const isOverdue = (t: Pick<TxnRow, 'status' | 'due_date'>) =>
  t.status === 'overdue' || (t.status === 'issued' && !!t.due_date && new Date(t.due_date) < new Date());

export async function getSettings() {
  const r = await supabase.from('library_settings').select('*').eq('id', 1).single();
  if (r.error) throw r.error; return r.data as import('./types').Settings;
}
