import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { useAsync } from '../hooks/useAsync';
import { Badge, Confirm, Empty, ErrorBox, LoadingBlock, Modal, PageHeader, Spinner, useToast } from '../components/ui';
import { cleanError, fmtDate } from '../lib/utils';
import { TXN_SELECT, isOverdue, type TxnRow } from '../lib/queries';
import type { Category } from '../lib/types';

/* ---------- Student borrowing history ---------- */
export function History() {
  const { session } = useAuth(); const uid = session!.user.id;
  const d = useAsync(async () => { const r = await supabase.from('borrow_transactions').select(TXN_SELECT).eq('user_id', uid).order('requested_at', { ascending: false }); if (r.error) throw r.error; return r.data as unknown as TxnRow[]; }, [uid]);
  return (
    <>
      <PageHeader eyebrow="My library" title="Borrowing history" sub="Every request, loan and return on your account." />
      {d.error && <ErrorBox message={d.error} onRetry={d.reload} />}
      {d.loading ? <LoadingBlock /> : d.data?.length === 0 ? <div className="card"><Empty title="No history yet" /></div> :
        <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Book</th><th className="th">Requested</th><th className="th">Issued</th><th className="th">Due</th><th className="th">Returned</th><th className="th">Renewals</th><th className="th">Status</th></tr></thead><tbody>
          {d.data?.map((t) => <tr key={t.id}><td className="td font-display font-semibold">{t.book_copies?.books.title}</td><td className="td">{fmtDate(t.requested_at)}</td><td className="td">{fmtDate(t.issued_at)}</td><td className="td">{fmtDate(t.due_date)}</td><td className="td">{fmtDate(t.returned_at)}</td><td className="td">{t.renewal_count}</td><td className="td"><Badge value={isOverdue(t) ? 'overdue' : t.status} /></td></tr>)}</tbody></table></div>}
    </>
  );
}

/* ---------- Admin categories ---------- */
export function Categories() {
  const toast = useToast(); const [edit, setEdit] = useState<Category | 'new' | null>(null); const [del, setDel] = useState<Category | null>(null);
  const d = useAsync(async () => {
    const [c, b] = await Promise.all([supabase.from('categories').select('*').order('name'), supabase.from('books').select('category_id')]);
    if (c.error) throw c.error; const n = new Map<string, number>(); (b.data ?? []).forEach((x: { category_id: string | null }) => x.category_id && n.set(x.category_id, (n.get(x.category_id) ?? 0) + 1));
    return (c.data as Category[]).map((x) => ({ ...x, count: n.get(x.id) ?? 0 }));
  }, []);
  const remove = async () => { if (!del) return; const r = await supabase.from('categories').delete().eq('id', del.id); if (r.error) toast('err', cleanError(r.error)); else { toast('ok', 'Category deleted. Its books are now uncategorised.'); d.reload(); } };
  return (
    <>
      <PageHeader eyebrow="Administrator" title="Categories" sub="Organise the collection. Deleting a category leaves its books uncategorised." actions={<button className="btn-primary" onClick={() => setEdit('new')}><Plus className="h-4 w-4" />Add category</button>} />
      {d.error && <ErrorBox message={d.error} onRetry={d.reload} />}
      {d.loading ? <LoadingBlock /> : d.data?.length === 0 ? <div className="card"><Empty title="No categories" /></div> :
        <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Name</th><th className="th">Slug</th><th className="th">Description</th><th className="th">Books</th><th className="th" /></tr></thead><tbody>
          {d.data?.map((c) => <tr key={c.id}><td className="td font-display font-semibold">{c.name}</td><td className="td font-mono text-xs">{c.slug}</td><td className="td text-sm text-ink-soft">{c.description ?? '—'}</td><td className="td">{c.count}</td><td className="td"><div className="flex justify-end gap-2"><button className="btn-ghost btn-sm" onClick={() => setEdit(c)}><Pencil className="h-3 w-3" />Edit</button><button className="btn-ghost btn-sm text-bad" onClick={() => setDel(c)} aria-label={`Delete ${c.name}`}><Trash2 className="h-3 w-3" /></button></div></td></tr>)}</tbody></table></div>}
      {edit && <CatForm cat={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); d.reload(); }} />}
      <Confirm open={!!del} danger title="Delete category" confirmLabel="Delete" body={`Delete “${del?.name}”? Books in it become uncategorised.`} onConfirm={remove} onClose={() => setDel(null)} />
    </>
  );
}
const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function CatForm({ cat, onClose, onSaved }: { cat: Category | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast(); const [name, setName] = useState(cat?.name ?? ''); const [desc, setDesc] = useState(cat?.description ?? ''); const [busy, setBusy] = useState(false);
  const save = async (e: FormEvent) => { e.preventDefault(); setBusy(true); const payload = { name: name.trim(), slug: slugify(name), description: desc.trim() || null };
    const r = cat ? await supabase.from('categories').update(payload).eq('id', cat.id) : await supabase.from('categories').insert(payload); setBusy(false);
    if (r.error) toast('err', r.error.message.includes('duplicate') ? 'A category with that name already exists.' : cleanError(r.error)); else { toast('ok', 'Category saved.'); onSaved(); } };
  return (
    <Modal open title={cat ? 'Edit category' : 'Add category'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4"><div><label className="label" htmlFor="cn">Name</label><input id="cn" required className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><label className="label" htmlFor="cd">Description</label><textarea id="cd" rows={3} className="input" value={desc} onChange={(e) => setDesc(e.target.value)} /></div>
        <div className="flex justify-end gap-2"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy}>{busy && <Spinner />}Save</button></div></form>
    </Modal>
  );
}
