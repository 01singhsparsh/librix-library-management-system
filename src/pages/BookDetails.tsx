import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookMarked, BookPlus } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { useAsync } from '../hooks/useAsync';
import { Badge, BookCover, ErrorBox, LoadingBlock, Spinner, useToast } from '../components/ui';
import { cleanError } from '../lib/utils';
import type { BookCopy, CatalogueBook, Reservation, Txn } from '../lib/types';

export default function BookDetails() {
  const { bookId } = useParams(); const { session, isStaff } = useAuth(); const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const d = useAsync(async () => {
    const [b, c] = await Promise.all([
      supabase.from('books_catalogue').select('*').eq('id', bookId!).maybeSingle(),
      supabase.from('book_copies').select('*').eq('book_id', bookId!).order('accession_number'),
    ]);
    if (b.error) throw b.error; if (!b.data) throw new Error('Book not found');
    let myRes: Reservation | null = null; let myLoan: Txn | null = null;
    if (session) {
      const uid = session.user.id;
      const ids = ((c.data ?? []) as BookCopy[]).map((x) => x.id);
      const [r, t] = await Promise.all([
        supabase.from('reservations').select('*').eq('book_id', bookId!).eq('user_id', uid).in('status', ['active', 'ready']).maybeSingle(),
        ids.length ? supabase.from('borrow_transactions').select('*').eq('user_id', uid).in('copy_id', ids).in('status', ['requested', 'issued', 'overdue']).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      myRes = (r.data as Reservation) ?? null; myLoan = (t.data as Txn) ?? null;
    }
    return { book: b.data as CatalogueBook, copies: (c.data ?? []) as BookCopy[], myRes, myLoan };
  }, [bookId, session?.user.id]);

  const act = async (key: string, fn: () => PromiseLike<{ error: { message: string } | null }>, okMsg: string) => {
    setBusy(key); const r = await fn(); setBusy(null);
    if (r.error) toast('err', cleanError(r.error)); else { toast('ok', okMsg); d.reload(); }
  };

  if (d.loading) return <LoadingBlock rows={6} />;
  if (d.error || !d.data) return <ErrorBox message={d.error ?? 'Unavailable'} onRetry={d.reload} />;
  const { book: b, copies, myRes, myLoan } = d.data;
  const noCopy = b.available_copies === 0;

  return (
    <>
      <Link to="/catalogue" className="mb-6 inline-flex items-center gap-1 text-sm text-gold-deep hover:underline"><ArrowLeft className="h-4 w-4" />Catalogue</Link>
      <div className="grid gap-10 lg:grid-cols-[300px_1fr]">
        <BookCover url={b.cover_url} title={b.title} className="aspect-[2/3] w-full max-w-[300px] rounded-lg border border-gold/30 shadow-card" />
        <div>
          <p className="eyebrow">{b.category_name ?? 'Uncategorised'}</p>
          <h1 className="mt-2 text-4xl font-semibold">{b.title}</h1>
          <p className="mt-1 text-lg text-ink-soft">{b.author}</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Badge value={noCopy ? 'borrowed' : 'available'} /><span className="text-sm text-ink-soft">{b.available_copies} of {b.total_copies} copies available</span>
            {b.shelf_location && <span className="rounded bg-navy px-2 py-1 text-xs tracking-wider text-gold-soft">Shelf {b.shelf_location}</span>}
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            {!session && <Link to="/login" state={{ from: `/catalogue/${b.id}` }} className="btn-primary">Sign in to borrow or reserve</Link>}
            {session && myLoan && <span className="rounded-lg border border-gold/40 px-4 py-2 text-sm">You have this book: <Badge value={myLoan.status} /></span>}
            {session && !myLoan && myRes?.status === 'ready' && (
              <button className="btn-gold" disabled={!!busy} onClick={() => act('b', () => supabase.rpc('request_borrow', { p_book_id: b.id }), 'Your reserved copy has been requested for pickup.')}>{busy === 'b' ? <Spinner /> : <BookPlus className="h-4 w-4" />}Collect reserved copy</button>)}
            {session && !myLoan && !myRes && !noCopy && (
              <button className="btn-primary" disabled={!!busy} onClick={() => act('b', () => supabase.rpc('request_borrow', { p_book_id: b.id }), 'Borrow request sent. A librarian will issue it at the desk.')}>{busy === 'b' ? <Spinner /> : <BookPlus className="h-4 w-4" />}Request to borrow</button>)}
            {session && !myLoan && !myRes && noCopy && (
              <button className="btn-gold" disabled={!!busy} onClick={() => act('r', () => supabase.rpc('reserve_book', { p_book_id: b.id }), 'Added to the reservation queue.')}>{busy === 'r' ? <Spinner /> : <BookMarked className="h-4 w-4" />}Reserve this book</button>)}
            {session && myRes?.status === 'active' && (<>
              <span className="rounded-lg border border-gold/40 px-4 py-2 text-sm">Reserved — queue position {myRes.queue_position}</span>
              <button className="btn-ghost" disabled={!!busy} onClick={() => act('c', () => supabase.rpc('cancel_reservation', { p_reservation_id: myRes.id }), 'Reservation cancelled.')}>Cancel reservation</button></>)}
            {isStaff && <Link to={`/manage/books?edit=${b.id}`} className="btn-ghost">Edit in book management</Link>}
          </div>
          <p className="mt-8 max-w-2xl leading-relaxed text-ink-soft">{b.description || 'No description has been added for this title.'}</p>
          <dl className="mt-8 grid max-w-xl grid-cols-2 gap-y-3 text-sm">
            {[['ISBN', b.isbn], ['Publisher', b.publisher], ['Year', b.publication_year], ['Total copies', b.total_copies]].map(([k, v]) => (
              <div key={k as string}><dt className="label !mb-0">{k as string}</dt><dd>{(v as string) || '—'}</dd></div>))}
          </dl>
          <h2 className="mb-3 mt-10 text-xl font-semibold">Physical copies</h2>
          <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Accession no.</th><th className="th">Shelf</th><th className="th">Status</th></tr></thead>
            <tbody>{copies.map((c) => <tr key={c.id}><td className="td font-mono text-xs">{c.accession_number}</td><td className="td">{c.shelf_location ?? b.shelf_location ?? '—'}</td><td className="td"><Badge value={c.status} /></td></tr>)}
              {copies.length === 0 && <tr><td className="td text-ink-soft" colSpan={3}>No copies registered.</td></tr>}</tbody></table></div>
        </div>
      </div>
    </>
  );
}
