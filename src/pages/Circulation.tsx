import { useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAsync } from '../hooks/useAsync';
import { Badge, Confirm, Empty, ErrorBox, LoadingBlock, Modal, PageHeader, Pager, Spinner, useToast } from '../components/ui';
import { cleanError, fmtDate, fmtDateTime, money } from '../lib/utils';
import { TXN_SELECT, isOverdue, type TxnRow } from '../lib/queries';

/* ---------------------------- Borrowing ---------------------------- */
export function Borrowing() {
  const toast = useToast(); const [tab, setTab] = useState<'requested' | 'active' | 'history'>('requested');
  const [page, setPage] = useState(1); const [busy, setBusy] = useState<string | null>(null); const [reject, setReject] = useState<TxnRow | null>(null);
  const PAGE = 15;
  const d = useAsync(async () => {
    let q = supabase.from('borrow_transactions').select(TXN_SELECT, { count: 'exact' });
    if (tab === 'requested') q = q.eq('status', 'requested').order('requested_at');
    else if (tab === 'active') q = q.in('status', ['issued', 'overdue']).order('due_date');
    else q = q.order('requested_at', { ascending: false });
    const r = await q.range((page - 1) * PAGE, page * PAGE - 1); if (r.error) throw r.error;
    return { rows: r.data as unknown as TxnRow[], total: r.count ?? 0 };
  }, [tab, page]);

  const issue = async (t: TxnRow) => {
    setBusy(t.id); const r = await supabase.rpc('issue_book', { p_transaction_id: t.id }); setBusy(null);
    if (r.error) toast('err', cleanError(r.error)); else { toast('ok', `Issued “${t.book_copies?.books.title}” to ${t.borrower?.full_name}.`); d.reload(); }
  };
  const doReject = async () => {
    if (!reject) return; const r = await supabase.rpc('reject_borrow', { p_transaction_id: reject.id });
    if (r.error) toast('err', cleanError(r.error)); else { toast('ok', 'Request rejected and copy released.'); d.reload(); }
  };
  const tabs: [typeof tab, string][] = [['requested', 'Pending requests'], ['active', 'On loan'], ['history', 'Transaction history']];
  return (
    <>
      <PageHeader eyebrow="Circulation" title="Borrowing management" sub="Students request books online; approve and issue them here. Issuing sets the due date from the library's loan period." />
      <div className="mb-6 flex gap-2 border-b border-gold/30" role="tablist">{tabs.map(([k, l]) => (
        <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setPage(1); }} className={`-mb-px border-b-2 px-4 py-2 text-sm ${tab === k ? 'border-gold-deep font-medium' : 'border-transparent text-ink-soft hover:text-ink'}`}>{l}</button>))}</div>
      {d.error && <ErrorBox message={d.error} onRetry={d.reload} />}
      {d.loading ? <LoadingBlock /> : d.data && (d.data.rows.length === 0 ? <div className="card"><Empty title={tab === 'requested' ? 'No pending requests' : 'Nothing to show'} /></div> :
        <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Book</th><th className="th">Member</th><th className="th">Requested</th><th className="th">Due</th><th className="th">Status</th>{tab === 'requested' && <th className="th" />}</tr></thead><tbody>
          {d.data.rows.map((t) => (<tr key={t.id}><td className="td"><b className="font-display">{t.book_copies?.books.title}</b><br /><span className="font-mono text-[11px] text-ink-mute">{t.book_copies?.accession_number}</span></td>
            <td className="td">{t.borrower?.full_name}<br /><span className="text-xs text-ink-soft">{t.borrower?.member_code}</span></td><td className="td">{fmtDateTime(t.requested_at)}</td><td className="td">{fmtDate(t.due_date)}</td>
            <td className="td"><Badge value={isOverdue(t) ? 'overdue' : t.status} /></td>
            {tab === 'requested' && <td className="td"><div className="flex justify-end gap-2"><button className="btn-primary btn-sm" disabled={busy === t.id} onClick={() => issue(t)}>{busy === t.id ? <Spinner /> : <Check className="h-3 w-3" />}Issue</button>
              <button className="btn-ghost btn-sm" onClick={() => setReject(t)}><X className="h-3 w-3" />Reject</button></div></td>}</tr>))}</tbody></table></div>)}
      {d.data && <Pager page={page} pages={Math.ceil(d.data.total / PAGE)} onPage={setPage} />}
      <Confirm open={!!reject} title="Reject request" body={`Reject the request for “${reject?.book_copies?.books.title}” by ${reject?.borrower?.full_name}? The copy goes back on the shelf or to the next reservation.`} confirmLabel="Reject" danger onConfirm={doReject} onClose={() => setReject(null)} />
    </>
  );
}

/* ---------------------------- Returns ---------------------------- */
export function Returns() {
  const toast = useToast(); const [q, setQ] = useState(''); const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<{ title: string; fine: number; days_overdue: number; promoted_reservation: string | null } | null>(null);
  const d = useAsync(async () => {
    const r = await supabase.from('borrow_transactions').select(TXN_SELECT).in('status', ['issued', 'overdue']).order('due_date'); if (r.error) throw r.error;
    return r.data as unknown as TxnRow[];
  }, []);
  const rows = (d.data ?? []).filter((t) => { const s = q.trim().toLowerCase(); return !s || [t.book_copies?.accession_number, t.book_copies?.books.title, t.borrower?.full_name, t.borrower?.member_code].some((x) => x?.toLowerCase().includes(s)); });

  const accept = async (t: TxnRow) => {
    setBusy(t.id); const r = await supabase.rpc('return_book', { p_copy_id: t.copy_id }); setBusy(null);
    if (r.error) return toast('err', cleanError(r.error));
    const x = r.data as { fine: number; days_overdue: number; promoted_reservation: string | null };
    setResult({ title: t.book_copies?.books.title ?? '', ...x }); d.reload();
  };
  return (
    <>
      <PageHeader eyebrow="Circulation" title="Return management" sub="Scan or type an accession number, member name or title. Late returns create a fine automatically from the library's daily rate." />
      <div className="relative mb-6 max-w-lg"><Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-mute" /><input className="input pl-9" placeholder="Accession number, title or member" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find a loan" autoFocus /></div>
      {d.error && <ErrorBox message={d.error} onRetry={d.reload} />}
      {d.loading ? <LoadingBlock /> : rows.length === 0 ? <div className="card"><Empty title="No matching loans" hint="Only issued books appear here." /></div> :
        <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Accession</th><th className="th">Book</th><th className="th">Member</th><th className="th">Due</th><th className="th" /></tr></thead><tbody>
          {rows.map((t) => (<tr key={t.id}><td className="td font-mono text-xs">{t.book_copies?.accession_number}</td><td className="td font-display font-semibold">{t.book_copies?.books.title}</td><td className="td">{t.borrower?.full_name}</td>
            <td className={`td ${isOverdue(t) ? 'text-bad' : ''}`}>{fmtDate(t.due_date)}{isOverdue(t) && ' · overdue'}</td>
            <td className="td text-right"><button className="btn-primary btn-sm" disabled={busy === t.id} onClick={() => accept(t)}>{busy === t.id && <Spinner />}Accept return</button></td></tr>))}</tbody></table></div>}
      <Modal open={!!result} title="Return recorded" onClose={() => setResult(null)}>
        <p className="text-sm">“{result?.title}” is back on the shelf{result?.promoted_reservation ? ' — and has been held for the next person in the reservation queue' : ''}.</p>
        {result && result.fine > 0 ? <p className="mt-3 rounded-lg border border-warn/40 bg-ivory-100 p-3 text-sm">Late by {result.days_overdue} day(s). Fine recorded: <b>{money(Number(result.fine))}</b>. Collect it at the desk and record the payment on the Fines page.</p> : <p className="mt-3 text-sm text-ok">Returned on time — no fine.</p>}
        <div className="mt-6 flex justify-end"><button className="btn-primary" onClick={() => setResult(null)}>Done</button></div>
      </Modal>
    </>
  );
}

/* ---------------------------- Members ---------------------------- */
interface Member { id: string; full_name: string; email: string | null; member_code: string; department: string | null; created_at: string }
export function Members() {
  const [q, setQ] = useState(''); const [open, setOpen] = useState<Member | null>(null);
  const d = useAsync(async () => {
    let query = supabase.from('profiles').select('*').order('full_name').limit(50);
    const t = q.trim().replace(/[%,()]/g, ' '); if (t) query = query.or(`full_name.ilike.%${t}%,email.ilike.%${t}%,member_code.ilike.%${t}%`);
    const r = await query; if (r.error) throw r.error; return r.data as Member[];
  }, [q]);
  return (
    <>
      <PageHeader eyebrow="Circulation" title="Members" sub="Search library members and review their loans." />
      <div className="relative mb-6 max-w-lg"><Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-mute" /><input className="input pl-9" placeholder="Name, email or member number" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search members" /></div>
      {d.error && <ErrorBox message={d.error} onRetry={d.reload} />}
      {d.loading ? <LoadingBlock /> : d.data?.length === 0 ? <div className="card"><Empty title="No members found" /></div> :
        <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Name</th><th className="th">Member no.</th><th className="th">Department</th><th className="th">Joined</th><th className="th" /></tr></thead><tbody>
          {d.data?.map((m) => <tr key={m.id}><td className="td">{m.full_name || '—'}<br /><span className="text-xs text-ink-soft">{m.email}</span></td><td className="td font-mono text-xs">{m.member_code}</td><td className="td">{m.department ?? '—'}</td><td className="td">{fmtDate(m.created_at)}</td><td className="td text-right"><button className="btn-ghost btn-sm" onClick={() => setOpen(m)}>View loans</button></td></tr>)}</tbody></table></div>}
      {open && <MemberLoans m={open} onClose={() => setOpen(null)} />}
    </>
  );
}
function MemberLoans({ m, onClose }: { m: Member; onClose: () => void }) {
  const d = useAsync(async () => { const r = await supabase.from('borrow_transactions').select(TXN_SELECT).eq('user_id', m.id).order('requested_at', { ascending: false }).limit(30); if (r.error) throw r.error; return r.data as unknown as TxnRow[]; }, [m.id]);
  return (
    <Modal open wide title={`${m.full_name || m.email} — loans`} onClose={onClose}>
      {d.loading ? <LoadingBlock rows={3} /> : d.error ? <ErrorBox message={d.error} /> : d.data?.length === 0 ? <Empty title="No loans yet" /> :
        <table className="w-full"><thead><tr><th className="th">Book</th><th className="th">Issued</th><th className="th">Due</th><th className="th">Status</th></tr></thead><tbody>
          {d.data?.map((t) => <tr key={t.id}><td className="td">{t.book_copies?.books.title}</td><td className="td">{fmtDate(t.issued_at)}</td><td className="td">{fmtDate(t.due_date)}</td><td className="td"><Badge value={isOverdue(t) ? 'overdue' : t.status} /></td></tr>)}</tbody></table>}
    </Modal>
  );
}
