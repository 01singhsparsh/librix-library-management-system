import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, BookMarked, Coins, GitBranch, Network, ShieldCheck, Sparkles } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAsync } from '../hooks/useAsync';
import { useAuth } from '../lib/auth';
import { BookCover, Skeleton } from '../components/ui';
import type { CatalogueBook } from '../lib/types';

export default function Landing() {
  const { session, loading } = useAuth();
  const stats = useAsync(async () => {
    const r = await supabase.rpc('get_public_stats');
    if (r.error) throw r.error; return r.data as Record<string, number>;
  }, []);
  const recent = useAsync(async () => {
    const r = await supabase.from('books_catalogue').select('*').order('created_at', { ascending: false }).limit(6);
    if (r.error) throw r.error; return r.data as CatalogueBook[];
  }, []);
  if (!loading && session) return <Navigate to="/dashboard" replace />;
  const s = stats.data ?? {};
  const figures: [string, unknown][] = [['Titles', s.titles], ['Physical copies', s.copies], ['Available now', s.available], ['Categories', s.categories], ['Members', s.members], ['Active loans', s.active_loans]];

  return (
    <div className="min-h-screen bg-ivory">
      <header className="bg-navy text-ivory">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <span className="flex items-center gap-3 font-display text-xl tracking-wide"><span className="flex h-9 w-9 items-center justify-center rounded-lg border border-gold/60 text-gold">L</span>LIBRIX</span>
          <nav className="flex items-center gap-2 text-sm">
            <Link to="/catalogue" className="hidden px-3 py-2 text-ivory/80 hover:text-ivory sm:block">Catalogue</Link>
            <Link to="/use-case-diagram" className="hidden px-3 py-2 text-ivory/80 hover:text-ivory sm:block">Use case diagram</Link>
            <Link to="/login" className="btn border border-gold/40 text-ivory hover:bg-navy-800">Sign in</Link>
            <Link to="/register" className="btn-gold">Join the library</Link>
          </nav>
        </div>
        <div className="mx-auto grid max-w-7xl gap-10 px-6 pb-20 pt-14 lg:grid-cols-[1.2fr_1fr] lg:items-end">
          <div>
            <p className="eyebrow !text-gold">Intelligent Library Management</p>
            <h1 className="mt-4 text-5xl font-semibold leading-[1.05] md:text-7xl">The reading room,<br /><span className="text-gold">run properly.</span></h1>
            <p className="mt-6 max-w-xl text-lg text-ivory/75">LIBRIX gives a university library one calm, accurate system for its catalogue, every physical copy, loans, reservation queues and fines.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className="btn-gold px-6 py-3">Create membership <ArrowRight className="h-4 w-4" /></Link>
              <Link to="/catalogue" className="btn border border-gold/40 px-6 py-3 text-ivory hover:bg-navy-800">Browse the catalogue</Link>
            </div>
          </div>
          <ul className="space-y-4 border-l border-gold/30 pl-6 text-sm text-ivory/80">
            {[[BookMarked, 'Per-copy tracking', 'Every accession number has its own status — never a single counter.'],
              [ShieldCheck, 'Atomic circulation', 'Borrow, return and renew run as locked database transactions.'],
              [Coins, 'Transparent fines', 'Rate set by the library, calculated from real due dates.'],
              [Sparkles, 'Honest recommendations', 'Driven by your loans and declared interests.']].map(([Icon, t, d]) => {
              const I = Icon as typeof Sparkles; return (
                <li key={t as string} className="flex gap-3"><I className="mt-0.5 h-5 w-5 shrink-0 text-gold" /><span><b className="block font-medium text-ivory">{t as string}</b>{d as string}</span></li>); })}
          </ul>
        </div>
      </header>

      <section className="border-b border-gold/30 bg-ivory-100">
        <div className="mx-auto grid max-w-7xl grid-cols-2 divide-gold/20 sm:grid-cols-3 lg:grid-cols-6 lg:divide-x">
          {figures.map(([l, v]) => (
            <div key={l} className="px-6 py-6">
              {stats.loading ? <Skeleton className="h-8 w-16" /> : <p className="font-display text-3xl font-semibold">{stats.error ? '—' : String(v ?? 0)}</p>}
              <p className="mt-1 text-[11px] font-medium uppercase tracking-wider text-ink-mute">{l}</p>
            </div>))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="mb-8 flex items-end justify-between"><div><p className="eyebrow mb-2">New on the shelves</p><h2 className="text-3xl font-semibold">Recently added</h2></div>
          <Link to="/catalogue" className="text-sm font-medium text-gold-deep hover:underline">Full catalogue →</Link></div>
        <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-6">
          {recent.loading && Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="aspect-[2/3]" />)}
          {recent.data?.map((b) => (
            <Link key={b.id} to={`/catalogue/${b.id}`} className="group">
              <BookCover url={b.cover_url} title={b.title} className="aspect-[2/3] w-full rounded-lg border border-gold/30 shadow-card transition-transform group-hover:-translate-y-1" />
              <p className="mt-3 line-clamp-2 font-display text-sm font-semibold">{b.title}</p>
              <p className="text-xs text-ink-soft">{b.author}</p>
            </Link>))}
        </div>
        {recent.error && <p className="text-sm text-bad">Could not load books: {recent.error}</p>}
      </section>

      <section className="bg-navy text-ivory">
        <div className="mx-auto grid max-w-7xl gap-8 px-6 py-14 md:grid-cols-2">
          <Link to="/use-case-diagram" className="group border border-gold/30 p-6 transition-colors hover:bg-navy-800"><Network className="h-6 w-6 text-gold" /><h3 className="mt-3 text-xl">System Architecture & Use Case Diagram</h3><p className="mt-2 text-sm text-ivory/70">A UML use case model of the library with three actors, exportable as SVG, PNG and PlantUML.</p></Link>
          <Link to="/agile" className="group border border-gold/30 p-6 transition-colors hover:bg-navy-800"><GitBranch className="h-6 w-6 text-gold" /><h3 className="mt-3 text-xl">Agile development workspace</h3><p className="mt-2 text-sm text-ivory/70">Vision, product backlog, sprint plans and a test register — with planned and actual work kept apart.</p></Link>
        </div>
      </section>
      <footer className="border-t border-gold/30 px-6 py-6 text-center text-xs text-ink-mute">LIBRIX · Agile Software Development project · Library Management System</footer>
    </div>
  );
}
