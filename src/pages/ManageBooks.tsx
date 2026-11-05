import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAsync } from '../hooks/useAsync';
import { Badge, Confirm, Empty, ErrorBox, LoadingBlock, Modal, PageHeader, Pager, Spinner, useToast } from '../components/ui';
import { cleanError } from '../lib/utils';
import type { BookCopy, CatalogueBook, Category, CopyStatus } from '../lib/types';

const blank = { title: '', author: '', isbn: '', publisher: '', publication_year: '', category_id: '', description: '', cover_url: '', shelf_location: '' };
const PAGE = 15;

export default function ManageBooks() {
  const toast = useToast(); const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(''); const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<CatalogueBook | 'new' | null>(null);
  const [del, setDel] = useState<CatalogueBook | null>(null);
  const cats = useAsync(async () => ((await supabase.from('categories').select('*').order('name')).data ?? []) as Category[], []);
  const list = useAsync(async () => {
    let query = supabase.from('books_catalogue').select('*', { count: 'exact' });
    const t = q.trim().replace(/[%,()]/g, ' '); if (t) query = query.or(`title.ilike.%${t}%,author.ilike.%${t}%,isbn.ilike.%${t}%`);
    const r = await query.order('title').range((page - 1) * PAGE, page * PAGE - 1);
    if (r.error) throw r.error; return { rows: r.data as CatalogueBook[], total: r.count ?? 0 };
  }, [q, page]);

  useEffect(() => { // deep link from book details: /manage/books?edit=<id>
    const id = sp.get('edit'); if (!id) return;
    supabase.from('books_catalogue').select('*').eq('id', id).maybeSingle().then((r) => { if (r.data) setEditing(r.data as CatalogueBook); });
    const n = new URLSearchParams(sp); n.delete('edit'); setSp(n, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const remove = async () => {
    if (!del) return; const r = await supabase.from('books').delete().eq('id', del.id);
    if (r.error) toast('err', r.error.message.includes('violates foreign key') ? 'This book has loan history and cannot be deleted. Mark its copies lost or damaged instead.' : cleanError(r.error));
    else { toast('ok', 'Book deleted.'); list.reload(); }
  };

  return (
    <>
      <PageHeader eyebrow="Staff" title="Book management" sub="Add, edit and retire titles, and control each physical copy."
        actions={<button className="btn-primary" onClick={() => setEditing('new')}><Plus className="h-4 w-4" />Add book</button>} />
      <input className="input mb-4 max-w-md" placeholder="Filter by title, author or ISBN" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Filter books" />
      {list.error && <ErrorBox message={list.error} onRetry={list.reload} />}
      {list.loading ? <LoadingBlock /> : list.data && (list.data.rows.length === 0 ? <div className="card"><Empty title="No books found" /></div> :
        <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Title</th><th className="th">Category</th><th className="th">ISBN</th><th className="th">Copies in / total</th><th className="th" /></tr></thead>
          <tbody>{list.data.rows.map((b) => (
            <tr key={b.id}><td className="td"><b className="font-display">{b.title}</b><br /><span className="text-xs text-ink-soft">{b.author}</span></td>
              <td className="td">{b.category_name ?? '—'}</td><td className="td font-mono text-xs">{b.isbn}</td><td className="td">{b.available_copies} / {b.total_copies}</td>
              <td className="td"><div className="flex justify-end gap-2">
                <button className="btn-ghost btn-sm" onClick={() => setEditing(b)}><Pencil className="h-3 w-3" />Edit</button>
                <button className="btn-ghost btn-sm text-bad" onClick={() => setDel(b)} aria-label={`Delete ${b.title}`}><Trash2 className="h-3 w-3" /></button></div></td></tr>))}</tbody></table></div>)}
      {list.data && <Pager page={page} pages={Math.ceil(list.data.total / PAGE)} onPage={setPage} />}
      {editing && <BookForm book={editing === 'new' ? null : editing} cats={cats.data ?? []} onClose={() => setEditing(null)} onSaved={() => { list.reload(); }} />}
      <Confirm open={!!del} danger title="Delete book" confirmLabel="Delete" body={`Permanently delete “${del?.title}” and all of its copies? Books with loan history cannot be deleted.`} onConfirm={remove} onClose={() => setDel(null)} />
    </>
  );
}

function BookForm({ book, cats, onClose, onSaved }: { book: CatalogueBook | null; cats: Category[]; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [f, setF] = useState(book ? { ...blank, ...Object.fromEntries(Object.entries(book).map(([k, v]) => [k, v ?? ''])) } as typeof blank : blank);
  const [id, setId] = useState<string | null>(book?.id ?? null); const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof blank, v: string) => setF((s) => ({ ...s, [k]: v }));
  const copies = useAsync(async () => id ? ((await supabase.from('book_copies').select('*').eq('book_id', id).order('accession_number')).data ?? []) as BookCopy[] : [], [id]);
  const [acc, setAcc] = useState('');

  const save = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true);
    const payload = { title: f.title.trim(), author: f.author.trim(), isbn: f.isbn.trim(), publisher: f.publisher.trim() || null,
      publication_year: f.publication_year ? Number(f.publication_year) : null, category_id: f.category_id || null,
      description: f.description.trim() || null, cover_url: f.cover_url.trim() || null, shelf_location: f.shelf_location.trim() || null };
    const r = id ? await supabase.from('books').update(payload).eq('id', id).select('id').single() : await supabase.from('books').insert(payload).select('id').single();
    setBusy(false);
    if (r.error) return toast('err', r.error.message.includes('isbn') ? 'A book with this ISBN already exists.' : cleanError(r.error));
    toast('ok', id ? 'Book updated.' : 'Book created — now add its physical copies.'); onSaved();
    if (!id) setId(r.data.id); else onClose();
  };
  const addCopy = async () => {
    if (!id || !acc.trim()) return;
    const r = await supabase.from('book_copies').insert({ book_id: id, accession_number: acc.trim(), shelf_location: f.shelf_location.trim() || null });
    if (r.error) return toast('err', r.error.message.includes('accession') ? 'That accession number is already used.' : cleanError(r.error));
    setAcc(''); copies.reload(); onSaved();
  };
  const setStatus = async (c: BookCopy, status: CopyStatus) => {
    const r = await supabase.from('book_copies').update({ status }).eq('id', c.id);
    if (r.error) toast('err', cleanError(r.error)); else { copies.reload(); onSaved(); }
  };
  const rmCopy = async (c: BookCopy) => {
    const r = await supabase.from('book_copies').delete().eq('id', c.id);
    if (r.error) toast('err', 'This copy has loan history and cannot be removed. Mark it lost or damaged instead.'); else { copies.reload(); onSaved(); }
  };

  return (
    <Modal open wide title={book || id ? 'Edit book' : 'Add book'} onClose={onClose}>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="label" htmlFor="bt">Title</label><input id="bt" required className="input" value={f.title} onChange={(e) => set('title', e.target.value)} /></div>
        <div><label className="label" htmlFor="ba">Author</label><input id="ba" required className="input" value={f.author} onChange={(e) => set('author', e.target.value)} /></div>
        <div><label className="label" htmlFor="bi">ISBN</label><input id="bi" required className="input" value={f.isbn} onChange={(e) => set('isbn', e.target.value)} /></div>
        <div><label className="label" htmlFor="bp">Publisher</label><input id="bp" className="input" value={f.publisher} onChange={(e) => set('publisher', e.target.value)} /></div>
        <div><label className="label" htmlFor="by">Publication year</label><input id="by" type="number" min={1000} max={2100} className="input" value={f.publication_year} onChange={(e) => set('publication_year', e.target.value)} /></div>
        <div><label className="label" htmlFor="bc">Category</label><select id="bc" className="input" value={f.category_id} onChange={(e) => set('category_id', e.target.value)}><option value="">— none —</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div><label className="label" htmlFor="bs">Shelf location</label><input id="bs" className="input" value={f.shelf_location} onChange={(e) => set('shelf_location', e.target.value)} /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="bu">Cover image URL</label><input id="bu" type="url" className="input" value={f.cover_url} onChange={(e) => set('cover_url', e.target.value)} /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="bd">Description</label><textarea id="bd" rows={3} className="input" value={f.description} onChange={(e) => set('description', e.target.value)} /></div>
        <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-ghost" onClick={onClose}>Close</button><button className="btn-primary" disabled={busy}>{busy && <Spinner />}{id ? 'Save changes' : 'Create book'}</button></div>
      </form>
      {id && <section className="mt-8 border-t border-gold/30 pt-6"><h3 className="mb-3 text-lg font-semibold">Physical copies</h3>
        <div className="mb-3 flex gap-2"><input className="input" placeholder="New accession number, e.g. LBX-0001-A" value={acc} onChange={(e) => setAcc(e.target.value)} aria-label="Accession number" /><button type="button" className="btn-gold" onClick={addCopy}>Add copy</button></div>
        {copies.loading ? <LoadingBlock rows={2} /> : <ul className="divide-y divide-ivory-200">{copies.data?.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-3 py-2 text-sm"><span className="flex-1 font-mono text-xs">{c.accession_number}</span><Badge value={c.status} />
            <select className="input !w-auto !py-1 text-xs" aria-label={`Status of ${c.accession_number}`} value={c.status} disabled={c.status === 'borrowed' || c.status === 'reserved'} onChange={(e) => setStatus(c, e.target.value as CopyStatus)}>
              {(['available', 'lost', 'damaged'] as CopyStatus[]).map((s) => <option key={s}>{s}</option>)}{(c.status === 'borrowed' || c.status === 'reserved') && <option>{c.status}</option>}</select>
            <button type="button" className="text-bad" onClick={() => rmCopy(c)} aria-label={`Remove ${c.accession_number}`}><Trash2 className="h-4 w-4" /></button></li>))}
          {copies.data?.length === 0 && <li className="py-3 text-ink-soft">No copies yet.</li>}</ul>}
        <p className="mt-2 text-xs text-ink-mute">Borrowed or reserved copies are controlled by circulation and cannot be changed by hand.</p></section>}
    </Modal>
  );
}
