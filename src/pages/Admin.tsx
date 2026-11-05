import { useState, type FormEvent } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { useAsync } from '../hooks/useAsync';
import { Badge, Empty, ErrorBox, LoadingBlock, PageHeader, Pager, Spinner, Stat, StatStrip, useToast } from '../components/ui';
import { cleanError, download, fmtDate, fmtDateTime, money } from '../lib/utils';
import type { AppRole, AuditLog, Settings } from '../lib/types';

const PALETTE = ['#0B1530', '#B89B5E', '#3A4A7A', '#D9C79A', '#6B7BA8', '#8A6F2E', '#9FA9C7'];

/* ---------------------------- Analytics ---------------------------- */
export function Analytics() {
  const d = useAsync(async () => {
    const [tot, monthly, cats, top] = await Promise.all([supabase.rpc('get_admin_totals'), supabase.rpc('analytics_monthly_borrowing', { p_months: 12 }), supabase.rpc('analytics_category_distribution'), supabase.rpc('analytics_most_borrowed', { p_limit: 10 })]);
    for (const x of [tot, monthly, cats, top]) if (x.error) throw x.error;
    return { tot: tot.data as Record<string, number>, monthly: (monthly.data as Array<{ month: string; issued: number; returned: number }>).map((m) => ({ ...m, label: new Date(m.month).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }) })),
      cats: cats.data as Array<{ category: string; titles: number; loans: number }>, top: top.data as Array<{ title: string; author: string; loans: number }> };
  }, []);
  if (d.loading) return <LoadingBlock rows={6} />; if (d.error || !d.data) return <ErrorBox message={d.error ?? 'Unavailable'} onRetry={d.reload} />;
  const { tot, monthly, cats, top } = d.data;
  const exportCsv = () => {
    const rows = [['Month', 'Issued', 'Returned'], ...monthly.map((m) => [m.month, String(m.issued), String(m.returned)]), [], ['Category', 'Titles', 'Loans'], ...cats.map((c) => [c.category, String(c.titles), String(c.loans)]), [], ['Most borrowed', 'Author', 'Loans'], ...top.map((t) => [t.title, t.author, String(t.loans)])];
    download(`librix-report-${new Date().toISOString().slice(0, 10)}.csv`, rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv');
  };
  return (
    <>
      <PageHeader eyebrow="Administrator" title="Analytics & reports" sub="Computed live from circulation records." actions={<button className="btn-primary" onClick={exportCsv}><Download className="h-4 w-4" />Export report (CSV)</button>} />
      <StatStrip><Stat label="Titles" value={tot.titles} /><Stat label="Copies" value={tot.copies} /><Stat label="Active loans" value={tot.active_loans} /><Stat label="Overdue" value={tot.overdue} /><Stat label="Fines collected" value={money(Number(tot.fines_collected))} /><Stat label="Fines outstanding" value={money(Number(tot.fines_outstanding))} /></StatStrip>
      <div className="grid gap-8 lg:grid-cols-2">
        <section className="card p-5"><h2 className="mb-4 text-lg font-semibold">Issued vs returned (12 months)</h2><div className="h-72"><ResponsiveContainer><LineChart data={monthly}><CartesianGrid stroke="#E4DCC8" vertical={false} /><XAxis dataKey="label" fontSize={11} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip /><Legend /><Line dataKey="issued" name="Issued" stroke="#0B1530" strokeWidth={2} dot={false} /><Line dataKey="returned" name="Returned" stroke="#B89B5E" strokeWidth={2} dot={false} /></LineChart></ResponsiveContainer></div></section>
        <section className="card p-5"><h2 className="mb-4 text-lg font-semibold">Loans by category</h2><div className="h-72"><ResponsiveContainer><PieChart><Pie data={cats.filter((c) => Number(c.loans) > 0).map((c) => ({ name: c.category, value: Number(c.loans) }))} dataKey="value" nameKey="name" outerRadius={95} innerRadius={45}>{cats.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}</Pie><Tooltip /><Legend /></PieChart></ResponsiveContainer></div>{cats.every((c) => Number(c.loans) === 0) && <p className="text-center text-sm text-ink-soft">No loans recorded yet.</p>}</section>
        <section className="card p-5 lg:col-span-2"><h2 className="mb-4 text-lg font-semibold">Most borrowed titles</h2>{top.length === 0 ? <Empty title="No loans yet" /> : <div className="h-72"><ResponsiveContainer><BarChart data={top} layout="vertical" margin={{ left: 40 }}><XAxis type="number" allowDecimals={false} fontSize={12} /><YAxis dataKey="title" type="category" width={200} fontSize={11} /><Tooltip /><Bar dataKey="loans" fill="#B89B5E" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer></div>}</section>
      </div>
    </>
  );
}

/* ---------------------------- Settings (fine rules etc.) ---------------------------- */
export function SettingsPage() {
  const toast = useToast(); const [busy, setBusy] = useState(false);
  const d = useAsync(async () => { const r = await supabase.from('library_settings').select('*').eq('id', 1).single(); if (r.error) throw r.error; return r.data as Settings; }, []);
  const [f, setF] = useState<Settings | null>(null); const v = f ?? d.data;
  const save = async (e: FormEvent) => { e.preventDefault(); if (!v) return; setBusy(true);
    const r = await supabase.from('library_settings').update({ fine_per_day: Number(v.fine_per_day), loan_days: Number(v.loan_days), max_loans: Number(v.max_loans), max_renewals: Number(v.max_renewals), reservation_hold_days: Number(v.reservation_hold_days), currency: v.currency }).eq('id', 1); setBusy(false);
    if (r.error) toast('err', cleanError(r.error)); else { toast('ok', 'Settings saved. New rules apply to future transactions.'); d.reload(); } };
  if (d.loading) return <LoadingBlock rows={4} />; if (d.error || !v) return <ErrorBox message={d.error ?? 'Unavailable'} onRetry={d.reload} />;
  const fields: [keyof Settings, string, string][] = [['fine_per_day', 'Fine per day late', '0.01'], ['loan_days', 'Loan period (days)', '1'], ['max_loans', 'Maximum open loans per member', '1'], ['max_renewals', 'Maximum renewals per loan', '1'], ['reservation_hold_days', 'Reservation hold (days)', '1']];
  return (
    <>
      <PageHeader eyebrow="Administrator" title="Library settings" sub="Configurable fine rule and circulation limits. Enforced server-side by the database functions." />
      <form onSubmit={save} className="card grid max-w-2xl gap-5 p-6 sm:grid-cols-2">
        {fields.map(([k, l, step]) => <div key={k}><label className="label" htmlFor={k}>{l}</label><input id={k} type="number" min={k === 'max_renewals' || k === 'fine_per_day' ? 0 : 1} step={step} required className="input" value={String(v[k])} onChange={(e) => setF({ ...v, [k]: e.target.value } as unknown as Settings)} /></div>)}
        <div><label className="label" htmlFor="cur">Currency (ISO code)</label><input id="cur" maxLength={3} required className="input uppercase" value={v.currency} onChange={(e) => setF({ ...v, currency: e.target.value.toUpperCase() })} /></div>
        <div className="sm:col-span-2"><button className="btn-primary" disabled={busy}>{busy && <Spinner />}Save settings</button></div>
      </form>
    </>
  );
}

/* ---------------------------- User management ---------------------------- */
interface UserRow { id: string; full_name: string; email: string | null; member_code: string; created_at: string; roles: AppRole[] }
export function AdminUsers() {
  const { session } = useAuth(); const toast = useToast(); const [q, setQ] = useState(''); const [busy, setBusy] = useState<string | null>(null);
  const d = useAsync(async () => {
    const [p, r] = await Promise.all([supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(300), supabase.from('user_roles').select('user_id, role')]);
    if (p.error) throw p.error; if (r.error) throw r.error;
    const map = new Map<string, AppRole[]>(); (r.data as { user_id: string; role: AppRole }[]).forEach((x) => map.set(x.user_id, [...(map.get(x.user_id) ?? []), x.role]));
    return (p.data as Omit<UserRow, 'roles'>[]).map((u) => ({ ...u, roles: map.get(u.id) ?? [] })) as UserRow[];
  }, []);
  const toggle = async (u: UserRow, role: AppRole, grant: boolean) => {
    setBusy(u.id + role); const r = await supabase.rpc('admin_set_role', { p_user_id: u.id, p_role: role, p_grant: grant }); setBusy(null);
    if (r.error) toast('err', cleanError(r.error)); else { toast('ok', `${grant ? 'Granted' : 'Removed'} ${role} ${grant ? 'to' : 'from'} ${u.full_name || u.email}.`); d.reload(); } };
  const rows = (d.data ?? []).filter((u) => { const s = q.trim().toLowerCase(); return !s || [u.full_name, u.email, u.member_code].some((x) => x?.toLowerCase().includes(s)); });
  return (
    <>
      <PageHeader eyebrow="Administrator" title="User management" sub="Grant or remove librarian and administrator roles. New sign-ups are students." />
      <input className="input mb-4 max-w-md" placeholder="Search users" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search users" />
      {d.error && <ErrorBox message={d.error} onRetry={d.reload} />}
      {d.loading ? <LoadingBlock /> : rows.length === 0 ? <div className="card"><Empty title="No users found" /></div> :
        <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">User</th><th className="th">Member no.</th><th className="th">Joined</th><th className="th">Roles</th><th className="th">Librarian</th><th className="th">Admin</th></tr></thead><tbody>
          {rows.map((u) => { const me = u.id === session?.user.id; return (<tr key={u.id}><td className="td">{u.full_name || '—'}<br /><span className="text-xs text-ink-soft">{u.email}</span></td><td className="td font-mono text-xs">{u.member_code}</td><td className="td">{fmtDate(u.created_at)}</td>
            <td className="td"><div className="flex flex-wrap gap-1">{u.roles.length ? u.roles.map((r) => <span key={r} className="rounded-full bg-navy/10 px-2 py-0.5 text-[11px] capitalize">{r}</span>) : '—'}</div></td>
            {(['librarian', 'admin'] as AppRole[]).map((role) => { const has = u.roles.includes(role); return (<td className="td" key={role}><button className={has ? 'btn-ghost btn-sm' : 'btn-primary btn-sm'} disabled={busy === u.id + role || (me && role === 'admin' && has)} title={me && role === 'admin' && has ? 'You cannot remove your own admin role' : undefined} onClick={() => toggle(u, role, !has)}>{busy === u.id + role && <Spinner />}{has ? 'Remove' : 'Grant'}</button></td>); })}</tr>); })}</tbody></table></div>}
    </>
  );
}

/* ---------------------------- Audit logs ---------------------------- */
export function AuditLogs() {
  const [page, setPage] = useState(1); const [action, setAction] = useState(''); const PAGE = 25;
  const d = useAsync(async () => {
    let q = supabase.from('audit_logs').select('*, actor:profiles!audit_logs_actor_id_fkey(full_name)', { count: 'exact' }).order('created_at', { ascending: false });
    if (action.trim()) q = q.ilike('action', `%${action.trim().replace(/[%,()]/g, '')}%`);
    const r = await q.range((page - 1) * PAGE, page * PAGE - 1); if (r.error) throw r.error;
    return { rows: r.data as unknown as (AuditLog & { actor: { full_name: string } | null })[], total: r.count ?? 0 };
  }, [page, action]);
  return (
    <>
      <PageHeader eyebrow="Administrator" title="Audit logs" sub="Every borrow, return, renewal, fine and role change is recorded by the database itself." />
      <input className="input mb-4 max-w-md" placeholder="Filter by action, e.g. borrow.returned" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} aria-label="Filter audit actions" />
      {d.error && <ErrorBox message={d.error} onRetry={d.reload} />}
      {d.loading ? <LoadingBlock /> : d.data?.rows.length === 0 ? <div className="card"><Empty title="No audit entries" hint="Entries are written as circulation happens." /></div> :
        <div className="card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">When</th><th className="th">Actor</th><th className="th">Action</th><th className="th">Entity</th><th className="th">Details</th></tr></thead><tbody>
          {d.data?.rows.map((l) => <tr key={l.id}><td className="td whitespace-nowrap">{fmtDateTime(l.created_at)}</td><td className="td">{l.actor?.full_name ?? '—'}</td><td className="td font-mono text-xs">{l.action}</td><td className="td">{l.entity}</td><td className="td max-w-xs truncate font-mono text-[11px] text-ink-soft" title={JSON.stringify(l.details)}>{JSON.stringify(l.details)}</td></tr>)}</tbody></table></div>}
      {d.data && <Pager page={page} pages={Math.ceil(d.data.total / PAGE)} onPage={setPage} />}
    </>
  );
}
