import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Bell, Check, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { useAsync } from '../hooks/useAsync';
import { Badge, Confirm, Empty, ErrorBox, LoadingBlock, PageHeader, Spinner, Stat, StatStrip, useToast } from '../components/ui';
import { cleanError, fmtDate, fmtDateTime, money } from '../lib/utils';
import { FINE_SELECT, RES_SELECT, TXN_SELECT, type FineRow, type ResRow, type TxnRow } from '../lib/queries';
import MembershipCard from '../components/MembershipCard';
import type { Category, Notification } from '../lib/types';

/* ---------------------------- Reservations ---------------------------- */
export function Reservations() {
  const { isStaff, session } = useAuth(); const toast = useToast(); const uid = session!.user.id; const [cancel, setCancel] = useState<ResRow | null>(null);
  const d = useAsync(async () => {
    let q = supabase.from('reservations').select(RES_SELECT).order('created_at', { ascending: false }).limit(100);
    if (!isStaff) q = q.eq('user_id', uid);
    const r = await q; if (r.error) throw r.error; return r.data as unknown as ResRow[];
  }, [isStaff, uid]);
  const doCancel = async () => { if (!cancel) return; const r = await supabase.rpc('cancel_reservation', { p_reservation_id: cancel.id }); if (r.error) toast('err', cleanError(r.error)); else { toast('ok', 'Reservation cancelled.'); d.reload(); } };
  return (
    <>
      <PageHeader eyebrow={isStaff ? 'Circulation' : 'My library'} title="Reservations" sub={isStaff ? 'Every reservation queue. When a copy is returned the first person in line is notified automatically.' : 'Books you are queued for. You are notified when a copy is held for you.'} />
      {d.error && <ErrorBox message={d.error} onRetry={d.reload} />}
      {d.loading ? <LoadingBlock /> : d.data?.length === 0 ? <div className="card"><Empty title="No reservations" hint="Reserve a title from its catalogue page when no copy is available." action={<Link to="/catalogue" className="btn-primary btn-sm">Browse catalogue</Link>} /></div> :
        <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Book</th>{isStaff && <th className="th">Member</th>}<th className="th">Queue</th><th className="th">Reserved</th><th className="th">Hold expires</th><th className="th">Status</th><th className="th" /></tr></thead><tbody>
          {d.data?.map((r) => <tr key={r.id}><td className="td font-display font-semibold">{r.books?.title}</td>{isStaff && <td className="td">{r.member?.full_name}</td>}<td className="td">{r.status === 'active' ? r.queue_position : '—'}</td><td className="td">{fmtDate(r.created_at)}</td><td className="td">{fmtDate(r.expires_at)}</td><td className="td"><Badge value={r.status} /></td>
            <td className="td text-right">{['active', 'ready'].includes(r.status) && <button className="btn-ghost btn-sm" onClick={() => setCancel(r)}>Cancel</button>}</td></tr>)}</tbody></table></div>}
      <Confirm open={!!cancel} title="Cancel reservation" body={`Cancel the reservation for “${cancel?.books?.title}”?`} confirmLabel="Cancel reservation" danger onConfirm={doCancel} onClose={() => setCancel(null)} />
    </>
  );
}

/* ---------------------------- Fines ---------------------------- */
export function Fines() {
  const { isStaff, session } = useAuth(); const toast = useToast(); const uid = session!.user.id;
  const [busy, setBusy] = useState<string | null>(null); const [calc, setCalc] = useState(false);
  const d = useAsync(async () => {
    let q = supabase.from('fines').select(FINE_SELECT).order('created_at', { ascending: false }).limit(200);
    if (!isStaff) q = q.eq('user_id', uid);
    const r = await q; if (r.error) throw r.error; return r.data as unknown as FineRow[];
  }, [isStaff, uid]);
  const rpc = async (key: string, fn: string, args: Record<string, unknown>, okMsg: string) => {
    setBusy(key); const r = await supabase.rpc(fn, args); setBusy(null);
    if (r.error) toast('err', cleanError(r.error)); else { toast('ok', okMsg); d.reload(); }
  };
  const runCalc = async () => {
    setCalc(true); const r = await supabase.rpc('calculate_fines'); setCalc(false);
    if (r.error) return toast('err', cleanError(r.error));
    const x = r.data as { newly_overdue?: number; fines_updated?: number; reservations_expired?: number };
    toast('ok', `Fine calculation complete: ${x.newly_overdue ?? 0} loan(s) newly marked overdue, ${x.fines_updated ?? 0} fine(s) updated, ${x.reservations_expired ?? 0} reservation hold(s) expired.`); d.reload();
  };
  const rows = d.data ?? []; const unpaid = rows.filter((f) => f.status === 'unpaid').reduce((s, f) => s + Number(f.amount), 0);
  const paid = rows.filter((f) => f.status === 'paid').reduce((s, f) => s + Number(f.amount), 0);
  return (
    <>
      <PageHeader eyebrow={isStaff ? 'Circulation' : 'My library'} title="Fines" sub="Fines accrue per day late at the rate set by the library."
        actions={isStaff && <button className="btn-primary" onClick={runCalc} disabled={calc}>{calc && <Spinner />}Recalculate overdue fines</button>} />
      <p className="mb-6 rounded-lg border border-gold/40 bg-ivory-100 px-4 py-3 text-sm text-ink-soft">Payments are <b>recorded manually by a librarian</b> after cash or card is taken at the desk. LIBRIX does not connect to a payment gateway and never processes online payments.</p>
      <StatStrip><Stat label="Outstanding" value={money(unpaid)} /><Stat label="Paid" value={money(paid)} /><Stat label="Records" value={rows.length} /></StatStrip>
      {d.error && <ErrorBox message={d.error} onRetry={d.reload} />}
      {d.loading ? <LoadingBlock /> : rows.length === 0 ? <div className="card"><Empty title="No fines" hint="Fines appear when a book is returned late or becomes overdue." /></div> :
        <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Book</th>{isStaff && <th className="th">Member</th>}<th className="th">Days late</th><th className="th">Amount</th><th className="th">Status</th><th className="th">Paid on</th>{isStaff && <th className="th" />}</tr></thead><tbody>
          {rows.map((f) => <tr key={f.id}><td className="td font-display font-semibold">{f.borrow_transactions?.book_copies?.books?.title ?? '—'}</td>{isStaff && <td className="td">{f.member?.full_name}</td>}<td className="td">{f.days_overdue}</td><td className="td">{money(Number(f.amount))}</td><td className="td"><Badge value={f.status} /></td><td className="td">{fmtDate(f.paid_at)}</td>
            {isStaff && <td className="td"><div className="flex justify-end gap-2">{f.status === 'unpaid' && <>
              <button className="btn-primary btn-sm" disabled={busy === f.id} onClick={() => rpc(f.id, 'record_fine_payment', { p_fine_id: f.id }, 'Payment recorded.')}>{busy === f.id && <Spinner />}Record payment</button>
              <button className="btn-ghost btn-sm" disabled={busy === f.id + 'w'} onClick={() => rpc(f.id + 'w', 'waive_fine', { p_fine_id: f.id, p_note: 'Waived by librarian' }, 'Fine waived.')}>Waive</button></>}</div></td>}</tr>)}</tbody></table></div>}
    </>
  );
}

/* ---------------------------- Notifications ---------------------------- */
export function Notifications() {
  const { session } = useAuth(); const toast = useToast(); const uid = session!.user.id;
  const d = useAsync(async () => { const r = await supabase.from('notifications').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(100); if (r.error) throw r.error; return r.data as Notification[]; }, [uid]);
  const mark = async (id?: string) => {
    let q = supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', uid).is('read_at', null); if (id) q = q.eq('id', id);
    const r = await q; if (r.error) toast('err', cleanError(r.error)); else d.reload();
  };
  const remove = async (id: string) => { const r = await supabase.from('notifications').delete().eq('id', id); if (r.error) toast('err', cleanError(r.error)); else d.reload(); };
  const unread = d.data?.filter((n) => !n.read_at).length ?? 0;
  return (
    <>
      <PageHeader eyebrow="My library" title="Notifications" sub="Loans, due dates, reservations and fines." actions={unread > 0 && <button className="btn-ghost" onClick={() => mark()}><Check className="h-4 w-4" />Mark all read</button>} />
      {d.error && <ErrorBox message={d.error} onRetry={d.reload} />}
      {d.loading ? <LoadingBlock /> : d.data?.length === 0 ? <div className="card"><Empty title="You're all caught up" hint="Notifications appear here as you borrow, reserve and return." /></div> :
        <ul className="card divide-y divide-ivory-200">{d.data?.map((n) => (
          <li key={n.id} className={`flex items-start gap-4 p-4 ${n.read_at ? '' : 'bg-gold/10'}`}><Bell className="mt-1 h-4 w-4 shrink-0 text-gold-deep" />
            <div className="flex-1"><p className="font-medium">{n.title}</p><p className="text-sm text-ink-soft">{n.body}</p><p className="mt-1 text-[11px] text-ink-mute">{fmtDateTime(n.created_at)}{n.link && <> · <Link className="text-gold-deep underline" to={n.link}>Open</Link></>}</p></div>
            {!n.read_at && <button className="btn-ghost btn-sm" onClick={() => mark(n.id)}>Mark read</button>}
            <button className="p-1 text-ink-mute hover:text-bad" onClick={() => remove(n.id)} aria-label="Delete notification"><Trash2 className="h-4 w-4" /></button></li>))}</ul>}
    </>
  );
}

/* ---------------------------- Membership page ---------------------------- */
export function Membership() {
  return (<><PageHeader eyebrow="My account" title="Digital membership card" sub="Show your member number at the circulation desk." /><MembershipCard />
    <p className="mt-6 max-w-md text-sm text-ink-soft">Your member number is permanent and unique to you. The bar graphic is decorative — librarians look you up by member number or name on the Members page.</p></>);
}

/* ---------------------------- Reading statistics ---------------------------- */
export function ReadingStats() {
  const { session } = useAuth(); const uid = session!.user.id;
  const d = useAsync(async () => { const r = await supabase.from('borrow_transactions').select(TXN_SELECT).eq('user_id', uid).in('status', ['issued', 'returned', 'overdue']); if (r.error) throw r.error; return r.data as unknown as TxnRow[]; }, [uid]);
  if (d.loading) return <LoadingBlock rows={5} />; if (d.error) return <ErrorBox message={d.error} onRetry={d.reload} />;
  const rows = d.data ?? []; const returned = rows.filter((t) => t.status === 'returned');
  const byCat = new Map<string, number>(); const authors = new Map<string, number>(); const byMonth = new Map<string, number>();
  rows.forEach((t) => { const b = t.book_copies?.books; if (!b) return; const c = b.categories?.name ?? 'Uncategorised'; byCat.set(c, (byCat.get(c) ?? 0) + 1); authors.set(b.author, (authors.get(b.author) ?? 0) + 1);
    const k = (t.issued_at ?? t.requested_at).slice(0, 7); byMonth.set(k, (byMonth.get(k) ?? 0) + 1); });
  const top = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1])[0];
  const days = returned.filter((t) => t.issued_at && t.returned_at).map((t) => (new Date(t.returned_at!).getTime() - new Date(t.issued_at!).getTime()) / 86400000);
  const avg = days.length ? (days.reduce((a, b) => a + b, 0) / days.length).toFixed(1) : '—';
  const chart = [...byMonth.entries()].sort().map(([k, v]) => ({ month: new Date(k + '-01').toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }), books: v }));
  return (
    <>
      <PageHeader eyebrow="My account" title="Reading statistics" sub="Computed from your real borrowing history." />
      {rows.length === 0 ? <div className="card"><Empty title="No reading history yet" hint="Your statistics appear once a librarian issues your first book." action={<Link className="btn-primary btn-sm" to="/catalogue">Browse catalogue</Link>} /></div> : <>
        <StatStrip><Stat label="Books borrowed" value={rows.length} /><Stat label="Books returned" value={returned.length} /><Stat label="Avg. days kept" value={avg} /><Stat label="Favourite category" value={<span className="text-xl">{top(byCat)?.[0] ?? '—'}</span>} /><Stat label="Most-read author" value={<span className="text-xl">{top(authors)?.[0] ?? '—'}</span>} /></StatStrip>
        <section className="card p-5"><h2 className="mb-4 text-lg font-semibold">Books borrowed per month</h2><div className="h-64"><ResponsiveContainer><BarChart data={chart}><CartesianGrid stroke="#E4DCC8" vertical={false} /><XAxis dataKey="month" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip /><Bar dataKey="books" fill="#B89B5E" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></section></>}
    </>
  );
}

/* ---------------------------- Profile ---------------------------- */
export function Profile() {
  const { profile, session, refresh, primaryRole } = useAuth(); const toast = useToast(); const uid = session!.user.id;
  const [f, setF] = useState({ full_name: profile?.full_name ?? '', department: profile?.department ?? '', phone: profile?.phone ?? '' }); const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState(''); const [pwBusy, setPwBusy] = useState(false);
  const cats = useAsync(async () => {
    const [c, p] = await Promise.all([supabase.from('categories').select('*').order('name'), supabase.from('user_preferences').select('category_id').eq('user_id', uid)]);
    return { cats: (c.data ?? []) as Category[], picked: new Set(((p.data ?? []) as { category_id: string }[]).map((x) => x.category_id)) };
  }, [uid]);
  const save = async (e: FormEvent) => { e.preventDefault(); setBusy(true);
    const r = await supabase.from('profiles').update({ full_name: f.full_name.trim(), department: f.department.trim() || null, phone: f.phone.trim() || null }).eq('id', uid); setBusy(false);
    if (r.error) toast('err', cleanError(r.error)); else { toast('ok', 'Profile updated.'); refresh(); } };
  const toggle = async (id: string, on: boolean) => {
    const r = on ? await supabase.from('user_preferences').delete().eq('user_id', uid).eq('category_id', id) : await supabase.from('user_preferences').insert({ user_id: uid, category_id: id });
    if (r.error) toast('err', cleanError(r.error)); else cats.reload(); };
  const changePw = async (e: FormEvent) => { e.preventDefault(); if (pw.length < 8) return toast('err', 'Password must be at least 8 characters.'); setPwBusy(true);
    const r = await supabase.auth.updateUser({ password: pw }); setPwBusy(false); if (r.error) toast('err', cleanError(r.error)); else { toast('ok', 'Password changed.'); setPw(''); } };
  return (
    <>
      <PageHeader eyebrow="My account" title="Profile" sub={`Signed in as ${profile?.email} · ${primaryRole}`} />
      <div className="grid gap-8 lg:grid-cols-2">
        <form onSubmit={save} className="card space-y-4 p-6"><h2 className="text-lg font-semibold">Personal details</h2>
          <div><label className="label" htmlFor="pn">Full name</label><input id="pn" required className="input" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></div>
          <div><label className="label" htmlFor="pd">Department</label><input id="pd" className="input" value={f.department} onChange={(e) => setF({ ...f, department: e.target.value })} /></div>
          <div><label className="label" htmlFor="pp">Phone</label><input id="pp" className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
          <button className="btn-primary" disabled={busy}>{busy && <Spinner />}Save profile</button></form>
        <div className="space-y-8">
          <section className="card p-6"><h2 className="mb-1 text-lg font-semibold">Reading preferences</h2><p className="mb-4 text-sm text-ink-soft">Used to personalise recommendations.</p>
            {cats.loading ? <LoadingBlock rows={2} /> : <div className="flex flex-wrap gap-2">{cats.data?.cats.map((c) => { const on = cats.data!.picked.has(c.id); return <button key={c.id} aria-pressed={on} onClick={() => toggle(c.id, on)} className={`rounded-full border px-3 py-1 text-xs ${on ? 'border-navy bg-navy text-ivory' : 'border-gold/50 hover:bg-ivory-200'}`}>{c.name}</button>; })}</div>}</section>
          <form onSubmit={changePw} className="card space-y-3 p-6"><h2 className="text-lg font-semibold">Change password</h2>
            <input type="password" minLength={8} autoComplete="new-password" className="input" placeholder="New password (min. 8 characters)" aria-label="New password" value={pw} onChange={(e) => setPw(e.target.value)} /><button className="btn-ghost" disabled={pwBusy}>{pwBusy && <Spinner />}Update password</button></form>
        </div>
      </div>
    </>
  );
}
