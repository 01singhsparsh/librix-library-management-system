import { useState, type FormEvent } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Plus } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { useAsync } from '../hooks/useAsync';
import { Badge, Empty, ErrorBox, LoadingBlock, Modal, PageHeader, Spinner, Stat, StatStrip, useToast } from '../components/ui';
import { cleanError, fmtDate } from '../lib/utils';
import type { Sprint, Story, StoryStatus, TestCase } from '../lib/types';

type Tab = 'vision' | 'backlog' | 'sprints' | 'ceremonies' | 'metrics';
const TABS: [Tab, string][] = [['vision', 'Project vision'], ['backlog', 'Product backlog'], ['sprints', 'Sprint planning'], ['ceremonies', 'Ceremonies'], ['metrics', 'Metrics']];

export default function Agile({ initial = 'vision' }: { initial?: Tab }) {
  const [tab, setTab] = useState<Tab>(initial);
  const d = useAsync(async () => {
    const [s, st, t] = await Promise.all([supabase.from('agile_sprints').select('*').order('number'), supabase.from('agile_stories').select('*').order('code'), supabase.from('test_cases').select('status')]);
    for (const x of [s, st, t]) if (x.error) throw x.error;
    return { sprints: s.data as Sprint[], stories: st.data as Story[], tests: t.data as { status: string }[] };
  }, []);
  return (
    <>
      <PageHeader eyebrow="Academic · Agile Software Development" title="Agile development workspace" sub="Vision, backlog, sprint plans, ceremonies and metrics. Planned values and actual progress are kept strictly apart." />
      <div className="mb-8 flex flex-wrap gap-2 border-b border-gold/30" role="tablist">{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`-mb-px border-b-2 px-4 py-2 text-sm ${tab === k ? 'border-gold-deep font-medium' : 'border-transparent text-ink-soft hover:text-ink'}`}>{l}</button>)}</div>
      {tab === 'vision' && <Vision />}
      {tab !== 'vision' && tab !== 'ceremonies' && (d.loading ? <LoadingBlock rows={5} /> : d.error || !d.data ? <ErrorBox message={d.error ?? 'Unavailable'} onRetry={d.reload} /> :
        tab === 'backlog' ? <Backlog stories={d.data.stories} sprints={d.data.sprints} reload={d.reload} /> :
        tab === 'sprints' ? <Sprints stories={d.data.stories} sprints={d.data.sprints} /> : <Metrics stories={d.data.stories} sprints={d.data.sprints} tests={d.data.tests} />)}
      {tab === 'ceremonies' && <Ceremonies />}
    </>
  );
}
export const ProductBacklog = () => <Agile initial="backlog" />;
export const SprintPlanning = () => <Agile initial="sprints" />;

/* ------------------------------ Vision ------------------------------ */
const Section = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="card p-6"><h2 className="mb-3 text-xl font-semibold">{title}</h2><div className="space-y-2 text-sm leading-relaxed text-ink-soft">{children}</div></section>;
const List = ({ items }: { items: string[] }) => <ul className="list-disc space-y-1 pl-5">{items.map((i) => <li key={i}>{i}</li>)}</ul>;
function Vision() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Section title="Problem statement"><p>University libraries often track books with a single availability counter, paper registers and manual fine calculation. This causes double-issued copies, lost books nobody notices, unfair reservation queues and fines that are inconsistent between librarians. Members cannot see their own loans or due dates, and administrators cannot see how the collection is actually used.</p></Section>
      <Section title="Proposed solution"><p>LIBRIX is a web-based library management system that tracks every physical copy, performs borrowing, return, renewal and reservation as atomic, row-locked database transactions, calculates fines from a configurable daily rate, and gives each role a focused interface: student, librarian and administrator.</p></Section>
      <Section title="Project objectives"><List items={['Model the library with a UML use case diagram and keep it consistent with the implementation.', 'Prevent double allocation of a copy under concurrent requests.', 'Give members self-service access to loans, due dates, reservations and fines.', 'Give staff efficient circulation, catalogue and reservation tools.', 'Give administrators analytics, role management, fine rules and an audit trail.', 'Deliver incrementally in four sprints with documented acceptance criteria.']} /></Section>
      <Section title="Scope"><p><b>In scope:</b> catalogue, copy tracking, borrowing, returns, renewals, reservations with queues, fines with manual payment recording, in-app notifications, recommendations, analytics, audit logging, role-based access, use case model, Agile documentation, test register.</p><p><b>Out of scope:</b> online payment processing, e-book lending, email/SMS delivery of notifications, RFID or barcode hardware integration, inter-library loans.</p></Section>
      <Section title="Stakeholders"><List items={['Students / members — primary end users.', 'Librarians — daily circulation operators.', 'Library administrator — policy owner and reporting consumer.', 'University faculty / project evaluator — academic reviewer.', 'Development team — design, build and test.']} /></Section>
      <Section title="Functional requirements"><List items={['FR1 Register, sign in, sign out, recover password.', 'FR2 Search, filter, sort and page the catalogue.', 'FR3 Track each physical copy with a status.', 'FR4 Request, issue, return and renew loans with limits.', 'FR5 Reserve unavailable books with queue and hold expiry.', 'FR6 Calculate fines from a configurable rate and record payments.', 'FR7 Notify members of loan, reservation and fine events.', 'FR8 Provide analytics, recommendations and audit logs.']} /></Section>
      <Section title="Non-functional requirements"><List items={['Security: Row Level Security on every table; roles in a separate table; no service key in the browser.', 'Integrity: atomic circulation functions; unique constraints and foreign keys.', 'Usability: responsive layout, loading / empty / error states, keyboard-accessible controls.', 'Auditability: every critical transaction recorded.', 'Maintainability: typed code, migrations in source control.']} /></Section>
    </div>
  );
}

/* ------------------------------ Backlog ------------------------------ */
function Backlog({ stories, sprints, reload }: { stories: Story[]; sprints: Sprint[]; reload: () => void }) {
  const { isStaff } = useAuth(); const toast = useToast(); const [q, setQ] = useState(''); const [pri, setPri] = useState(''); const [st, setSt] = useState(''); const [sp, setSp] = useState(''); const [open, setOpen] = useState<Story | null>(null); const [add, setAdd] = useState(false);
  const rows = stories.filter((s) => (!q || `${s.code} ${s.role} ${s.want} ${s.benefit}`.toLowerCase().includes(q.toLowerCase())) && (!pri || s.priority === pri) && (!st || s.status === st) && (!sp || s.sprint_id === sp));
  const sprintNo = (id: string | null) => sprints.find((s) => s.id === id)?.number;
  const setStatus = async (s: Story, status: StoryStatus) => {
    const r = await supabase.from('agile_stories').update({ status, completed_at: status === 'done' ? new Date().toISOString() : null }).eq('id', s.id);
    if (r.error) toast('err', cleanError(r.error)); else reload();
  };
  const pts = (x: Story[]) => x.reduce((a, b) => a + b.story_points, 0);
  return (
    <>
      <StatStrip><Stat label="User stories" value={stories.length} /><Stat label="Total points" value={pts(stories)} /><Stat label="Done" value={stories.filter((s) => s.status === 'done').length} hint="actual" /><Stat label="In progress" value={stories.filter((s) => s.status === 'in_progress').length} /><Stat label="To do" value={stories.filter((s) => s.status === 'todo').length} /></StatStrip>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <input className="input max-w-xs" placeholder="Search stories" aria-label="Search stories" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="input !w-auto" aria-label="Priority" value={pri} onChange={(e) => setPri(e.target.value)}><option value="">All priorities</option>{['Must', 'Should', 'Could'].map((p) => <option key={p}>{p}</option>)}</select>
        <select className="input !w-auto" aria-label="Status" value={st} onChange={(e) => setSt(e.target.value)}><option value="">All statuses</option><option value="todo">To do</option><option value="in_progress">In progress</option><option value="done">Done</option></select>
        <select className="input !w-auto" aria-label="Sprint" value={sp} onChange={(e) => setSp(e.target.value)}><option value="">All sprints</option>{sprints.map((s) => <option key={s.id} value={s.id}>Sprint {s.number}</option>)}</select>
        {isStaff && <button className="btn-primary ml-auto" onClick={() => setAdd(true)}><Plus className="h-4 w-4" />Add story</button>}
      </div>
      {rows.length === 0 ? <div className="card"><Empty title="No stories match" /></div> :
        <div className="card overflow-x-auto"><table className="w-full min-w-[820px]"><thead><tr><th className="th">ID</th><th className="th">Story</th><th className="th">Role</th><th className="th">Priority</th><th className="th">Pts</th><th className="th">Sprint</th><th className="th">Status</th></tr></thead><tbody>
          {rows.map((s) => <tr key={s.id} className="cursor-pointer hover:bg-ivory-200/50" onClick={() => setOpen(s)}><td className="td font-mono text-xs">{s.code}</td><td className="td max-w-md text-sm">As a <b>{s.role}</b>, I want {s.want}, so that {s.benefit}.</td><td className="td capitalize">{s.role}</td><td className="td">{s.priority}</td><td className="td">{s.story_points}</td><td className="td">{sprintNo(s.sprint_id) ?? '—'}</td>
            <td className="td" onClick={(e) => e.stopPropagation()}>{isStaff ? <select className="input !w-auto !py-1 text-xs" aria-label={`Status of ${s.code}`} value={s.status} onChange={(e) => setStatus(s, e.target.value as StoryStatus)}><option value="todo">To do</option><option value="in_progress">In progress</option><option value="done">Done</option></select> : <Badge value={s.status} />}</td></tr>)}</tbody></table></div>}
      <Modal open={!!open} wide title={open ? `${open.code} · ${open.priority} · ${open.story_points} pts` : ''} onClose={() => setOpen(null)}>
        {open && <><p className="text-sm">As a <b>{open.role}</b>, I want {open.want}, so that {open.benefit}.</p><h3 className="label mt-5">Acceptance criteria</h3><List items={(open.acceptance_criteria as string[]).length ? open.acceptance_criteria : ['—']} /><p className="mt-4 text-xs text-ink-mute">Status: <Badge value={open.status} />{open.completed_at && ` · completed ${fmtDate(open.completed_at)}`}</p></>}
      </Modal>
      {add && <AddStory sprints={sprints} onClose={() => setAdd(false)} onSaved={() => { setAdd(false); reload(); }} count={stories.length} />}
    </>
  );
}
function AddStory({ sprints, onClose, onSaved, count }: { sprints: Sprint[]; onClose: () => void; onSaved: () => void; count: number }) {
  const toast = useToast(); const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ code: `US-${String(count + 1).padStart(2, '0')}`, role: 'student', want: '', benefit: '', priority: 'Should', story_points: 3, sprint_id: '', criteria: '' });
  const save = async (e: FormEvent) => { e.preventDefault(); setBusy(true);
    const r = await supabase.from('agile_stories').insert({ code: f.code.trim(), role: f.role, want: f.want.trim(), benefit: f.benefit.trim(), priority: f.priority, story_points: Number(f.story_points), sprint_id: f.sprint_id || null, acceptance_criteria: f.criteria.split('\n').map((x) => x.trim()).filter(Boolean) }); setBusy(false);
    if (r.error) toast('err', r.error.message.includes('code') ? 'That story ID already exists.' : cleanError(r.error)); else { toast('ok', 'Story added.'); onSaved(); } };
  return (
    <Modal open wide title="Add user story" onClose={onClose}>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="sc">Story ID</label><input id="sc" required className="input" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} /></div>
        <div><label className="label" htmlFor="sr">Role</label><select id="sr" className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>{['student', 'librarian', 'administrator'].map((r) => <option key={r}>{r}</option>)}</select></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="sw">I want…</label><input id="sw" required className="input" value={f.want} onChange={(e) => setF({ ...f, want: e.target.value })} /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="sb">So that…</label><input id="sb" required className="input" value={f.benefit} onChange={(e) => setF({ ...f, benefit: e.target.value })} /></div>
        <div><label className="label" htmlFor="sp">Priority</label><select id="sp" className="input" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}>{['Must', 'Should', 'Could'].map((p) => <option key={p}>{p}</option>)}</select></div>
        <div><label className="label" htmlFor="spt">Story points</label><input id="spt" type="number" min={1} max={21} className="input" value={f.story_points} onChange={(e) => setF({ ...f, story_points: Number(e.target.value) })} /></div>
        <div><label className="label" htmlFor="ssp">Sprint</label><select id="ssp" className="input" value={f.sprint_id} onChange={(e) => setF({ ...f, sprint_id: e.target.value })}><option value="">Unassigned</option>{sprints.map((s) => <option key={s.id} value={s.id}>Sprint {s.number}</option>)}</select></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="sac">Acceptance criteria (one per line)</label><textarea id="sac" rows={3} className="input" value={f.criteria} onChange={(e) => setF({ ...f, criteria: e.target.value })} /></div>
        <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy}>{busy && <Spinner />}Add story</button></div>
      </form>
    </Modal>
  );
}

/* ------------------------------ Sprints ------------------------------ */
function Sprints({ stories, sprints }: { stories: Story[]; sprints: Sprint[] }) {
  if (sprints.length === 0) return <div className="card"><Empty title="No sprints defined" /></div>;
  return (
    <div className="space-y-8">{sprints.map((s) => { const ss = stories.filter((x) => x.sprint_id === s.id); const planned = ss.reduce((a, b) => a + b.story_points, 0); const done = ss.filter((x) => x.status === 'done').reduce((a, b) => a + b.story_points, 0);
      return (
        <article key={s.id} className="card p-6"><div className="flex flex-wrap items-start justify-between gap-4 border-b border-gold/30 pb-4"><div><p className="eyebrow">Sprint {s.number}</p><h2 className="text-2xl font-semibold">{s.name}</h2><p className="mt-1 max-w-2xl text-sm text-ink-soft"><b>Goal:</b> {s.goal}</p></div>
          <div className="text-right text-sm"><p><span className="text-ink-mute">Planned</span> <b>{planned} pts</b></p><p><span className="text-ink-mute">Actual done</span> <b>{done} pts</b></p>{s.start_date && <p className="text-xs text-ink-mute">{fmtDate(s.start_date)} – {fmtDate(s.end_date)} (planned)</p>}</div></div>
          <div className="mt-5 grid gap-6 lg:grid-cols-2">
            <div><h3 className="label">User stories ({ss.length})</h3><ul className="space-y-1.5 text-sm">{ss.map((x) => <li key={x.id} className="flex items-start gap-2"><span className="font-mono text-xs text-ink-mute">{x.code}</span><span className="flex-1">{x.want}</span><span className="text-xs text-ink-mute">{x.story_points}p</span><Badge value={x.status} /></li>)}{ss.length === 0 && <li className="text-ink-soft">No stories assigned.</li>}</ul></div>
            <div className="space-y-4 text-sm"><div><h3 className="label">Tasks</h3><List items={s.tasks} /></div><div><h3 className="label">Deliverables</h3><List items={s.deliverables} /></div></div>
            <div className="text-sm"><h3 className="label">Acceptance criteria</h3><List items={s.acceptance_criteria} /></div><div className="text-sm"><h3 className="label">Definition of Done</h3><List items={s.definition_of_done} /></div>
          </div></article>); })}</div>
  );
}

/* ------------------------------ Ceremonies ------------------------------ */
function Ceremonies() {
  const items = [
    ['Sprint planning', 'Start of each sprint · time-box 2 h', 'Product owner presents the highest-priority backlog items. The team confirms the sprint goal, selects stories that fit the sprint capacity, breaks them into tasks and agrees acceptance criteria.', 'Output: sprint goal, sprint backlog, task list.'],
    ['Daily stand-up', 'Every working day · 15 min', 'Each member answers three questions: what was completed since the last stand-up, what is planned next, and what is blocking. Impediments are raised, not solved, in the meeting.', 'Output: updated board, list of blockers.'],
    ['Sprint review', 'End of each sprint · time-box 1 h', 'The team demonstrates the working increment to stakeholders against the sprint goal and acceptance criteria. Stories that do not meet the Definition of Done are not counted as done. Feedback updates the backlog.', 'Output: accepted increment, revised backlog.'],
    ['Sprint retrospective', 'After the review · time-box 1 h', 'The team inspects its own process: what went well, what did not, and one or two concrete improvements to try next sprint.', 'Output: improvement actions.'],
  ];
  return (<><p className="mb-6 rounded-lg border border-gold/40 bg-ivory-100 px-4 py-3 text-sm text-ink-soft">These describe how each ceremony is run. They are a process definition, not a log of meetings; this workspace does not claim any ceremony has taken place.</p>
    <div className="grid gap-6 md:grid-cols-2">{items.map(([t, when, what, out]) => <article key={t} className="card p-6"><p className="eyebrow">{when}</p><h2 className="mt-1 text-xl font-semibold">{t}</h2><p className="mt-3 text-sm text-ink-soft">{what}</p><p className="mt-3 text-sm font-medium">{out}</p></article>)}</div></>);
}

/* ------------------------------ Metrics ------------------------------ */
function Metrics({ stories, sprints, tests }: { stories: Story[]; sprints: Sprint[]; tests: { status: string }[] }) {
  const total = stories.reduce((a, b) => a + b.story_points, 0); const done = stories.filter((s) => s.status === 'done');
  const donePts = done.reduce((a, b) => a + b.story_points, 0);
  const per = sprints.map((s) => { const ss = stories.filter((x) => x.sprint_id === s.id); return { name: `Sprint ${s.number}`, planned: ss.reduce((a, b) => a + b.story_points, 0), actual: ss.filter((x) => x.status === 'done').reduce((a, b) => a + b.story_points, 0) }; });
  let cp = 0, ca = 0; const burn = [{ name: 'Start', ideal: total, actual: total }, ...per.map((p) => { cp += p.planned; ca += p.actual; return { name: p.name, ideal: total - cp, actual: total - ca }; })];
  const failed = tests.filter((t) => t.status === 'fail').length;
  return (
    <>
      <p className="mb-6 rounded-lg border border-gold/40 bg-ivory-100 px-4 py-3 text-sm text-ink-soft"><b>Reading these charts:</b> <i>Planned</i> comes from the sprint plan (story points assigned to each sprint). <i>Actual</i> counts only stories whose status was really set to Done in the backlog. There is no sample or invented history: if nothing is Done, actual is zero.</p>
      <StatStrip><Stat label="Total planned points" value={total} hint="planned" /><Stat label="Points done" value={donePts} hint="actual" /><Stat label="Backlog complete" value={`${total ? Math.round((donePts / total) * 100) : 0}%`} hint="actual" /><Stat label="Stories done" value={`${done.length} / ${stories.length}`} hint="actual" /><Stat label="Open defects" value={failed} hint="failed test cases" /></StatStrip>
      <div className="grid gap-8 lg:grid-cols-2">
        <section className="card p-5"><h2 className="mb-1 text-lg font-semibold">Sprint velocity</h2><p className="mb-3 text-xs text-ink-mute">Planned vs actual points per sprint</p><div className="h-64"><ResponsiveContainer><BarChart data={per}><CartesianGrid stroke="#E4DCC8" vertical={false} /><XAxis dataKey="name" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip /><Legend /><Bar dataKey="planned" name="Planned" fill="#D9C79A" radius={[4, 4, 0, 0]} /><Bar dataKey="actual" name="Actual (Done)" fill="#0B1530" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></section>
        <section className="card p-5"><h2 className="mb-1 text-lg font-semibold">Burndown</h2><p className="mb-3 text-xs text-ink-mute">Remaining points: planned ideal vs actual</p><div className="h-64"><ResponsiveContainer><LineChart data={burn}><CartesianGrid stroke="#E4DCC8" vertical={false} /><XAxis dataKey="name" fontSize={12} /><YAxis allowDecimals={false} fontSize={12} /><Tooltip /><Legend /><Line dataKey="ideal" name="Planned (ideal)" stroke="#B89B5E" strokeWidth={2} strokeDasharray="5 4" /><Line dataKey="actual" name="Actual remaining" stroke="#0B1530" strokeWidth={2} /></LineChart></ResponsiveContainer></div></section>
      </div>
      <section className="mt-8 card overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Sprint</th><th className="th">Planned pts</th><th className="th">Actual pts done</th><th className="th">Completion</th></tr></thead><tbody>{per.map((p) => <tr key={p.name}><td className="td">{p.name}</td><td className="td">{p.planned}</td><td className="td">{p.actual}</td><td className="td">{p.planned ? Math.round((p.actual / p.planned) * 100) : 0}%</td></tr>)}</tbody></table></section>
    </>
  );
}

/* ------------------------------ Testing dashboard ------------------------------ */
export function Testing() {
  const { isStaff, session } = useAuth(); const toast = useToast(); const [run, setRun] = useState<TestCase | null>(null); const [filter, setFilter] = useState('');
  const d = useAsync(async () => { const r = await supabase.from('test_cases').select('*').order('code'); if (r.error) throw r.error; return r.data as TestCase[]; }, []);
  const rows = (d.data ?? []).filter((t) => !filter || t.status === filter);
  const c = (s: string) => (d.data ?? []).filter((t) => t.status === s).length;
  return (
    <>
      <PageHeader eyebrow="Academic · Quality assurance" title="Testing dashboard" sub="Test case register. Every case starts as Not run and only becomes Pass or Fail when someone executes it and records the actual result." />
      <StatStrip><Stat label="Test cases" value={d.data?.length ?? 0} /><Stat label="Not run" value={c('not_run')} /><Stat label="Passed" value={c('pass')} hint="recorded" /><Stat label="Failed" value={c('fail')} hint="recorded" /></StatStrip>
      <select className="input mb-4 max-w-xs" aria-label="Filter by status" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">All statuses</option><option value="not_run">Not run</option><option value="pass">Pass</option><option value="fail">Fail</option></select>
      {d.error && <ErrorBox message={d.error} onRetry={d.reload} />}
      {d.loading ? <LoadingBlock /> : rows.length === 0 ? <div className="card"><Empty title="No test cases" /></div> :
        <div className="card overflow-x-auto"><table className="w-full min-w-[980px]"><thead><tr><th className="th">ID</th><th className="th">Scenario</th><th className="th">Preconditions</th><th className="th">Steps</th><th className="th">Expected</th><th className="th">Actual</th><th className="th">Status</th><th className="th" /></tr></thead><tbody>
          {rows.map((t) => <tr key={t.id}><td className="td font-mono text-xs">{t.code}</td><td className="td text-sm font-medium">{t.scenario}</td><td className="td text-xs">{t.preconditions ?? '—'}</td><td className="td whitespace-pre-line text-xs">{t.steps}</td><td className="td text-xs">{t.expected}</td><td className="td text-xs">{t.actual ?? '—'}{t.tested_at && <span className="block text-ink-mute">{fmtDate(t.tested_at)}</span>}</td><td className="td"><Badge value={t.status} /></td>
            <td className="td">{isStaff && <button className="btn-ghost btn-sm" onClick={() => setRun(t)}>Record result</button>}</td></tr>)}</tbody></table></div>}
      {run && <RunTest t={run} uid={session!.user.id} onClose={() => setRun(null)} onSaved={() => { setRun(null); d.reload(); toast('ok', 'Result recorded.'); }} />}
    </>
  );
}
function RunTest({ t, uid, onClose, onSaved }: { t: TestCase; uid: string; onClose: () => void; onSaved: () => void }) {
  const toast = useToast(); const [actual, setActual] = useState(t.actual ?? ''); const [busy, setBusy] = useState(false);
  const save = async (status: 'pass' | 'fail' | 'not_run') => {
    if (status !== 'not_run' && !actual.trim()) return toast('err', 'Describe the actual result first.');
    setBusy(true); const r = await supabase.from('test_cases').update({ status, actual: status === 'not_run' ? null : actual.trim(), tested_by: status === 'not_run' ? null : uid, tested_at: status === 'not_run' ? null : new Date().toISOString() }).eq('id', t.id); setBusy(false);
    if (r.error) toast('err', cleanError(r.error)); else onSaved();
  };
  return (
    <Modal open wide title={`${t.code} · ${t.scenario}`} onClose={onClose}>
      <p className="whitespace-pre-line text-sm"><b>Steps:</b>{'\n'}{t.steps}</p><p className="mt-3 text-sm"><b>Expected:</b> {t.expected}</p>
      <label className="label mt-5" htmlFor="act">Actual result (what really happened)</label><textarea id="act" rows={3} className="input" value={actual} onChange={(e) => setActual(e.target.value)} />
      <div className="mt-5 flex flex-wrap justify-end gap-2"><button className="btn-ghost" disabled={busy} onClick={() => save('not_run')}>Reset to Not run</button><button className="btn-danger" disabled={busy} onClick={() => save('fail')}>Mark Fail</button><button className="btn-primary" disabled={busy} onClick={() => save('pass')}>{busy && <Spinner />}Mark Pass</button></div>
    </Modal>
  );
}
