import { Link } from 'react-router-dom';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { RefreshCw, Sparkles } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { useAsync } from '../hooks/useAsync';
import { Badge, BookCover, Empty, ErrorBox, LoadingBlock, PageHeader, Spinner, Stat, StatStrip, useToast } from '../components/ui';
import { cleanError, daysUntil, fmtDate, fmtDateTime, money } from '../lib/utils';
import { RES_SELECT, TXN_SELECT, isOverdue, type ResRow, type TxnRow } from '../lib/queries';
import MembershipCard from '../components/MembershipCard';
import type { AuditLog } from '../lib/types';

export default function Dashboard() {
  const { primaryRole } = useAuth();
  return primaryRole === 'admin' ? <AdminDash /> : primaryRole === 'librarian' ? <LibrarianDash /> : <StudentDash />;
}

/* ============================ STUDENT ============================ */
function StudentDash() {
  const { profile, session } = useAuth(); const toast = useToast(); const uid = session!.user.id;
  const [busy, setBusy] = useState<string | null>(null);
  const d = useAsync(async () => {
    const [t, r, rec, fines, n] = await Promise.all([
      supabase.from('borrow_transactions').select(TXN_SELECT).eq('user_id', uid).order('requested_at', { ascending: false }),
      supabase.from('reservations').select(RES_SELECT).eq('user_id', uid).in('status', ['active', 'ready']).order('created_at'),
      supabase.rpc('get_recommendations', { p_limit: 6 }),
      supabase.from('fines').select('amount').eq('user_id', uid).eq('status', 'unpaid'),
      supabase.from('notifications').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(6),
    ]);
    for (const x of [t, r, rec, fines, n]) if (x.error) throw x.error;
    return { txns: t.data as unknown as TxnRow[], res: r.data as unknown as ResRow[], rec: (rec.data ?? []) as Array<{ id: string; title: string; author: string; cover_url: string | null; reason: string; available_copies: number }>,
      unpaid: (fines.data ?? []).reduce((s, f) => s + Number(f.amount), 0), notes: n.data ?? [] };
  }, [uid]);

  const renew = async (id: string) => {
    setBusy(id); const r = await supabase.rpc('renew_book', { p_transaction_id: id }); setBusy(null);
    if (r.error) toast('err', cleanError(r.error)); else { toast('ok', 'Loan renewed.'); d.reload(); }
  };
  if (d.loading) return <LoadingBlock rows={6} />;
  if (d.error || !d.data) return <ErrorBox message={d.error ?? 'Unavailable'} onRetry={d.reload} />;
  const { txns, res, rec, unpaid, notes } = d.data;
  const current = txns.filter((t) => ['issued', 'overdue'].includes(t.status));
  const pending = txns.filter((t) => t.status === 'requested');
  const returned = txns.filter((t) => t.status === 'returned').length;
  const dueSoon = current.filter((t) => isOverdue(t) || (daysUntil(t.due_date) ?? 99) <= 3).length;

  return (
    <>
      <PageHeader eyebrow="Student dashboard" title={`Welcome, ${profile?.full_name?.split(' ')[0] || 'reader'}`} sub="Your loans, reservations and reading at a glance." />
      <div className="mb-8 grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
        <MembershipCard />
        <StatStrip>
          <Stat label="On loan" value={current.length} /><Stat label="Due soon / late" value={dueSoon} />
          <Stat label="Reserved" value={res.length} /><Stat label="Read to date" value={returned} />
          <Stat label="Unpaid fines" value={money(unpaid)} />
        </StatStrip>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <h2 className="mb-3 text-xl font-semibold">Currently borrowed</h2>
          <div className="card divide-y divide-ivory-200">
            {current.length === 0 && pending.length === 0 && <Empty title="No books on loan" hint="Find something to read in the catalogue." action={<Link to="/catalogue" className="btn-primary btn-sm">Browse catalogue</Link>} />}
            {pending.map((t) => (
              <div key={t.id} className="flex items-center gap-4 p-4"><BookCover url={t.book_copies?.books.cover_url ?? null} title={t.book_copies?.books.title ?? ''} className="h-16 w-11 rounded" />
                <div className="flex-1"><p className="font-display font-semibold">{t.book_copies?.books.title}</p><p className="text-xs text-ink-soft">Requested {fmtDate(t.requested_at)} — collect from the desk</p></div><Badge value="requested" /></div>))}
            {current.map((t) => { const dl = daysUntil(t.due_date); const late = isOverdue(t); return (
              <div key={t.id} className="flex flex-wrap items-center gap-4 p-4"><BookCover url={t.book_copies?.books.cover_url ?? null} title={t.book_copies?.books.title ?? ''} className="h-16 w-11 rounded" />
                <div className="min-w-0 flex-1"><Link to={`/catalogue/${t.book_copies?.book_id}`} className="font-display font-semibold hover:underline">{t.book_copies?.books.title}</Link>
                  <p className={`text-xs ${late ? 'text-bad' : 'text-ink-soft'}`}>{late ? `Overdue — was due ${fmtDate(t.due_date)}` : `Due ${fmtDate(t.due_date)} (${dl} day${dl === 1 ? '' : 's'})`} · renewed {t.renewal_count}×</p></div>
                <button className="btn-ghost btn-sm" disabled={busy === t.id} onClick={() => renew(t.id)}>{busy === t.id ? <Spinner /> : <RefreshCw className="h-3 w-3" />}Renew</button></div>); })}
          </div>

          <h2 className="mb-3 mt-8 text-xl font-semibold">Reservations</h2>
          <div className="card divide-y divide-ivory-200">
            {res.length === 0 && <Empty title="No active reservations" hint="Reserve a title when every copy is out." />}
            {res.map((r) => (<div key={r.id} className="flex items-center justify-between gap-4 p-4"><div><p className="font-display font-semibold">{r.books?.title}</p>
              <p className="text-xs text-ink-soft">{r.status === 'ready' ? `Ready — hold expires ${fmtDate(r.expires_at)}` : `Queue position ${r.queue_position}`}</p></div><Badge value={r.status} /></div>))}
          </div>
        </section>

        <aside>
          <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold"><Sparkles className="h-4 w-4 text-gold-deep" />Recommended for you</h2>
          <div className="card divide-y divide-ivory-200">
            {rec.length === 0 && <Empty title="Nothing to suggest yet" hint="Borrow a book or pick interests in your profile." />}
            {rec.map((b) => (<Link key={b.id} to={`/catalogue/${b.id}`} className="flex gap-3 p-3 hover:bg-ivory-200/60"><BookCover url={b.cover_url} title={b.title} className="h-16 w-11 rounded" />
              <div><p className="font-display text-sm font-semibold">{b.title}</p><p className="text-xs text-ink-soft">{b.author}</p><p className="mt-1 text-[11px] text-gold-deep">{b.reason}</p></div></Link>))}
          </div>
          <h2 className="mb-3 mt-8 text-xl font-semibold">Recent activity</h2>
          <ol className="relative ml-2 space-y-4 border-l border-gold/40 pl-5">
            {notes.length === 0 && <li className="text-sm text-ink-soft">No activity yet.</li>}
            {(notes as Array<{ id: string; title: string; body: string | null; created_at: string }>).map((n) => (
              <li key={n.id} className="relative"><span className="absolute -left-[26px] top-1.5 h-2 w-2 rounded-full bg-gold" /><p className="text-sm font-medium">{n.title}</p><p className="text-xs text-ink-soft">{n.body}</p><p className="text-[11px] text-ink-mute">{fmtDateTime(n.created_at)}</p></li>))}
          </ol>
        </aside>
      </div>
    </>
  );
}

/* ============================ LIBRARIAN ============================ */
function LibrarianDash() {
  const d = useAsync(async () => {
    const [tot, overdue, pend, res] = await Promise.all([
      supabase.rpc('get_admin_totals'),
      supabase.from('borrow_transactions').select(TXN_SELECT).in('status', ['issued', 'overdue']).lt('due_date', new Date().toISOString()).order('due_date').limit(8),
      supabase.from('borrow_transactions').select(TXN_SELECT).eq('status', 'requested').order('requested_at').limit(8),
      supabase.from('reservations').select(RES_SELECT).in('status', ['active', 'ready']).order('created_at').limit(8),
    ]);
    for (const x of [tot, overdue, pend, res]) if (x.error) throw x.error;
    return { tot: tot.data as Record<string, number>, overdue: overdue.data as unknown as TxnRow[], pend: pend.data as unknown as TxnRow[], res: res.data as unknown as ResRow[] };
  }, []);
  if (d.loading) return <LoadingBlock rows={6} />;
  if (d.error || !d.data) return <ErrorBox message={d.error ?? 'Unavailable'} onRetry={d.reload} />;
  const { tot, overdue, pend, res } = d.data;
  return (
    <>
      <PageHeader eyebrow="Librarian desk" title="Today at the desk" sub="Requests waiting to be issued, overdue loans and reservation queues."
        actions={<><Link to="/borrowing" className="btn-primary">Issue books</Link><Link to="/returns" className="btn-gold">Accept returns</Link><Link to="/members" className="btn-ghost">Find member</Link></>} />
      <StatStrip><Stat label="Pending requests" value={tot.requested} /><Stat label="Active loans" value={tot.active_loans} /><Stat label="Overdue" value={tot.overdue} /><Stat label="Reservations" value={tot.reservations} /><Stat label="Members" value={tot.members} /></StatStrip>
      <div className="grid gap-8 lg:grid-cols-2">
        <section><h2 className="mb-3 text-xl font-semibold">Waiting to be issued</h2><div className="card divide-y divide-ivory-200">
          {pend.length === 0 && <Empty title="Nothing waiting" />}
          {pend.map((t) => <div key={t.id} className="p-4"><p className="font-display font-semibold">{t.book_copies?.books.title}</p><p className="text-xs text-ink-soft">{t.borrower?.full_name} · {t.borrower?.member_code} · {fmtDateTime(t.requested_at)}</p></div>)}</div></section>
        <section><h2 className="mb-3 text-xl font-semibold">Overdue</h2><div className="card divide-y divide-ivory-200">
          {overdue.length === 0 && <Empty title="No overdue books" />}
          {overdue.map((t) => <div key={t.id} className="flex justify-between gap-3 p-4"><div><p className="font-display font-semibold">{t.book_copies?.books.title}</p><p className="text-xs text-ink-soft">{t.borrower?.full_name} · due {fmtDate(t.due_date)}</p></div><Badge value="overdue" /></div>)}</div></section>
        <section className="lg:col-span-2"><h2 className="mb-3 text-xl font-semibold">Reservation queues</h2><div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Book</th><th className="th">Member</th><th className="th">Position</th><th className="th">Status</th></tr></thead><tbody>
          {res.map((r) => <tr key={r.id}><td className="td">{r.books?.title}</td><td className="td">{r.member?.full_name}</td><td className="td">{r.queue_position}</td><td className="td"><Badge value={r.status} /></td></tr>)}
          {res.length === 0 && <tr><td className="td text-ink-soft" colSpan={4}>No active reservations.</td></tr>}</tbody></table></div></section>
      </div>
    </>
  );
}

/* ============================ ADMIN ============================ */
const PALETTE = ['#0B1530', '#B89B5E', '#3A4A7A', '#D9C79A', '#6B7BA8', '#8A6F2E', '#9FA9C7'];
function AdminDash() {
  const d = useAsync(async () => {
    const [tot, monthly, cats, top, logs] = await Promise.all([
      supabase.rpc('get_admin_totals'), supabase.rpc('analytics_monthly_borrowing', { p_months: 12 }),
      supabase.rpc('analytics_category_distribution'), supabase.rpc('analytics_most_borrowed', { p_limit: 5 }),
      supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(8),
    ]);
    for (const x of [tot, monthly, cats, top, logs]) if (x.error) throw x.error;
    return { tot: tot.data as Record<string, number>, monthly: (monthly.data as Array<{ month: string; issued: number; returned: number }>).map((m) => ({ ...m, label: new Date(m.month).toLocaleDateString('en-GB', { month: 'short' }) })),
      cats: (cats.data as Array<{ category: string; titles: number; loans: number }>), top: top.data as Array<{ book_id: string; title: string; loans: number }>, logs: logs.data as AuditLog[] };
  }, []);
  if (d.loading) return <LoadingBlock rows={6} />;
  if (d.error || !d.data) return <ErrorBox message={d.error ?? 'Unavailable'} onRetry={d.reload} />;
  const { tot, monthly, cats, top, logs } = d.data;
  const catData = cats.filter((c) => c.titles > 0).map((c) => ({ name: c.category, value: Number(c.titles) }));
  return (
    <>
      <PageHeader eyebrow="Administrator" title="Library overview" sub="Collection, circulation, finance and activity across the whole library." actions={<Link to="/analytics" className="btn-primary">Full analytics</Link>} />
      <StatStrip><Stat label="Titles" value={tot.titles} /><Stat label="Members" value={tot.members} /><Stat label="Active loans" value={tot.active_loans} /><Stat label="Overdue" value={tot.overdue} /><Stat label="Reservations" value={tot.reservations} /><Stat label="Fines collected" value={money(Number(tot.fines_collected))} hint={`${money(Number(tot.fines_outstanding))} outstanding`} /></StatStrip>
      <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <section className="card p-5"><h2 className="mb-4 text-lg font-semibold">Monthly borrowing</h2><div className="h-64"><ResponsiveContainer><LineChart data={monthly}><CartesianGrid stroke="#E4DCC8" vertical={false} /><XAxis dataKey="label" stroke="#7b8296" fontSize={12} /><YAxis allowDecimals={false} stroke="#7b8296" fontSize={12} /><Tooltip /><Legend />
          <Line type="monotone" dataKey="issued" stroke="#0B1530" strokeWidth={2} dot={false} name="Issued" /><Line type="monotone" dataKey="returned" stroke="#B89B5E" strokeWidth={2} dot={false} name="Returned" /></LineChart></ResponsiveContainer></div></section>
        <section className="card p-5"><h2 className="mb-4 text-lg font-semibold">Titles by category</h2><div className="h-64"><ResponsiveContainer><PieChart><Pie data={catData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2}>{catData.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}</Pie><Tooltip /><Legend /></PieChart></ResponsiveContainer></div></section>
        <section className="card p-5"><h2 className="mb-4 text-lg font-semibold">Most borrowed</h2>{top.length === 0 ? <Empty title="No loans yet" hint="This fills in as books are issued." /> :
          <div className="h-56"><ResponsiveContainer><BarChart data={top} layout="vertical" margin={{ left: 30 }}><XAxis type="number" allowDecimals={false} fontSize={12} /><YAxis dataKey="title" type="category" width={140} fontSize={11} /><Tooltip /><Bar dataKey="loans" fill="#B89B5E" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer></div>}</section>
        <section className="card p-5"><div className="mb-4 flex justify-between"><h2 className="text-lg font-semibold">Recent audit entries</h2><Link to="/audit-logs" className="text-sm text-gold-deep hover:underline">All logs</Link></div>
          {logs.length === 0 ? <Empty title="No activity recorded" /> : <ul className="space-y-3 text-sm">{logs.map((l) => <li key={l.id} className="flex justify-between gap-3"><span><b className="font-medium">{l.action}</b> <span className="text-ink-soft">on {l.entity}</span></span><span className="shrink-0 text-xs text-ink-mute">{fmtDateTime(l.created_at)}</span></li>)}</ul>}</section>
      </div>
    </>
  );
}
