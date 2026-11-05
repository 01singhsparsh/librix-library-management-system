import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { cleanError } from '../lib/utils';
import { Spinner } from '../components/ui';
import type { Category } from '../lib/types';

function Shell({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <aside className="hidden flex-col justify-between bg-navy p-12 text-ivory lg:flex">
        <Link to="/" className="flex items-center gap-3 font-display text-xl"><span className="flex h-9 w-9 items-center justify-center rounded-lg border border-gold/60 text-gold">L</span>LIBRIX</Link>
        <div><p className="eyebrow !text-gold">University Library</p>
          <p className="mt-4 font-display text-4xl leading-tight">“A library is not a luxury but one of the necessities of life.”</p>
          <p className="mt-4 text-sm text-gold-soft">— Henry Ward Beecher</p></div>
        <p className="text-xs text-ivory/50">Secure sign-in powered by Supabase Auth.</p>
      </aside>
      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md animate-rise">
          <h1 className="text-3xl font-semibold">{title}</h1><p className="mb-8 mt-2 text-sm text-ink-soft">{sub}</p>{children}
        </div>
      </main>
    </div>
  );
}
const Err = ({ m }: { m: string | null }) => m ? <p className="rounded-lg border border-bad/40 bg-ivory-100 px-3 py-2 text-sm text-bad" role="alert">{m}</p> : null;

export function Login() {
  const { session } = useAuth(); const nav = useNavigate(); const loc = useLocation();
  const from = (loc.state as { from?: string } | null)?.from ?? '/dashboard';
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  if (session) return <Navigate to={from} replace />;
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
    setBusy(false); if (error) setErr(cleanError(error)); else nav(from, { replace: true });
  };
  return (
    <Shell title="Welcome back" sub="Sign in to your library account.">
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label" htmlFor="email">Email</label><input id="email" type="email" required autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label className="label" htmlFor="pw">Password</label><input id="pw" type="password" required autoComplete="current-password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
        <Err m={err} />
        <button className="btn-primary w-full py-2.5" disabled={busy}>{busy && <Spinner />}Sign in</button>
        <div className="flex justify-between text-sm"><Link to="/forgot-password" className="text-gold-deep hover:underline">Forgot password?</Link><Link to="/register" className="text-gold-deep hover:underline">Create account</Link></div>
      </form>
    </Shell>
  );
}

export function Register() {
  const { session } = useAuth();
  const [f, setF] = useState({ name: '', email: '', dept: '', pw: '' });
  const [cats, setCats] = useState<Category[]>([]); const [picked, setPicked] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null); const [msg, setMsg] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => { supabase.from('categories').select('*').order('name').then((r) => setCats((r.data ?? []) as Category[])); }, []);
  if (session && !busy) return <Navigate to="/dashboard" replace />;
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr(null);
    if (f.pw.length < 8) return setErr('Password must be at least 8 characters.');
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({ email: f.email.trim(), password: f.pw,
      options: { data: { full_name: f.name.trim(), department: f.dept.trim() }, emailRedirectTo: window.location.origin } });
    if (error) { setBusy(false); return setErr(cleanError(error)); }
    if (data.session && picked.length) {
      await supabase.from('user_preferences').insert(picked.map((category_id) => ({ user_id: data.session!.user.id, category_id })));
    }
    setBusy(false);
    if (!data.session) setMsg('Account created. Check your email to confirm your address, then sign in.');
  };
  if (msg) return <Shell title="Check your inbox" sub={msg}><Link to="/login" className="btn-primary">Go to sign in</Link></Shell>;
  return (
    <Shell title="Join LIBRIX" sub="Create your student membership. Librarian and administrator roles are granted by an administrator.">
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label" htmlFor="n">Full name</label><input id="n" required className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div><label className="label" htmlFor="e">University email</label><input id="e" type="email" required className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
        <div><label className="label" htmlFor="d">Department</label><input id="d" className="input" value={f.dept} onChange={(e) => setF({ ...f, dept: e.target.value })} /></div>
        <div><label className="label" htmlFor="p">Password</label><input id="p" type="password" minLength={8} required autoComplete="new-password" className="input" value={f.pw} onChange={(e) => setF({ ...f, pw: e.target.value })} /></div>
        {cats.length > 0 && <fieldset><legend className="label">Reading interests (optional, used for recommendations)</legend>
          <div className="flex flex-wrap gap-2">{cats.map((c) => { const on = picked.includes(c.id); return (
            <button type="button" key={c.id} aria-pressed={on} onClick={() => setPicked(on ? picked.filter((x) => x !== c.id) : [...picked, c.id])}
              className={`rounded-full border px-3 py-1 text-xs ${on ? 'border-navy bg-navy text-ivory' : 'border-gold/50 hover:bg-ivory-200'}`}>{c.name}</button>); })}</div></fieldset>}
        <Err m={err} />
        <button className="btn-primary w-full py-2.5" disabled={busy}>{busy && <Spinner />}Create account</button>
        <p className="text-center text-sm">Already a member? <Link to="/login" className="text-gold-deep hover:underline">Sign in</Link></p>
      </form>
    </Shell>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState(''); const [err, setErr] = useState<string | null>(null); const [sent, setSent] = useState(false); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false); if (error) setErr(cleanError(error)); else setSent(true);
  };
  return (
    <Shell title="Reset your password" sub="We will email you a secure link.">
      {sent ? <p className="rounded-lg border border-ok/40 bg-ivory-100 p-4 text-sm">If an account exists for {email}, a reset link is on its way.</p> :
        <form onSubmit={submit} className="space-y-4">
          <div><label className="label" htmlFor="fe">Email</label><input id="fe" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <Err m={err} /><button className="btn-primary w-full py-2.5" disabled={busy}>{busy && <Spinner />}Send reset link</button></form>}
      <p className="mt-6 text-sm"><Link to="/login" className="text-gold-deep hover:underline">← Back to sign in</Link></p>
    </Shell>
  );
}

export function ResetPassword() {
  const nav = useNavigate(); const { session, loading } = useAuth();
  const [pw, setPw] = useState(''); const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (pw.length < 8) return setErr('Password must be at least 8 characters.');
    setBusy(true); const { error } = await supabase.auth.updateUser({ password: pw }); setBusy(false);
    if (error) setErr(cleanError(error)); else nav('/dashboard', { replace: true });
  };
  return (
    <Shell title="Choose a new password" sub="Open this page from the link in your reset email.">
      {!loading && !session ? <p className="rounded-lg border border-bad/40 bg-ivory-100 p-4 text-sm">This reset link is invalid or expired. <Link className="text-gold-deep underline" to="/forgot-password">Request a new one</Link>.</p> :
        <form onSubmit={submit} className="space-y-4">
          <div><label className="label" htmlFor="np">New password</label><input id="np" type="password" minLength={8} required autoComplete="new-password" className="input" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
          <Err m={err} /><button className="btn-primary w-full py-2.5" disabled={busy}>{busy && <Spinner />}Update password</button></form>}
    </Shell>
  );
}
