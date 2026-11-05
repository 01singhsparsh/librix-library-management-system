import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { Layout } from './Layout';

/** Public pages (catalogue, use case diagram) render inside the app shell when signed in, and a light header when not. */
export function MaybeAuthLayout() {
  const { session, loading } = useAuth();
  if (loading) return null;
  if (session) return <Layout />;
  return (
    <div className="min-h-screen">
      <header className="bg-navy text-ivory"><div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <Link to="/" className="flex items-center gap-3 font-display text-lg"><span className="flex h-8 w-8 items-center justify-center rounded-lg border border-gold/60 text-gold">L</span>LIBRIX</Link>
        <nav className="flex items-center gap-2 text-sm"><Link to="/catalogue" className="px-3 py-2 text-ivory/80 hover:text-ivory">Catalogue</Link><Link to="/use-case-diagram" className="hidden px-3 py-2 text-ivory/80 hover:text-ivory sm:block">Use case diagram</Link>
          <Link to="/login" className="btn border border-gold/40 text-ivory hover:bg-navy-800">Sign in</Link><Link to="/register" className="btn-gold">Join</Link></nav></div></header>
      <main className="mx-auto max-w-7xl px-4 py-8 lg:px-10"><Outlet /></main>
    </div>
  );
}
