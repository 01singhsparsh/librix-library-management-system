import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { configured } from '../lib/supabase';
import { Spinner } from './ui';

export function ConfigGate({ children }: { children: React.ReactNode }) {
  if (configured) return <>{children}</>;
  return (
    <div className="mx-auto mt-24 max-w-lg card p-8">
      <h1 className="text-2xl font-semibold">Backend not configured</h1>
      <p className="mt-3 text-sm text-ink-soft">Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> (see <code>.env.example</code>) and rebuild.</p>
    </div>
  );
}
const Centered = () => <div className="flex min-h-screen items-center justify-center"><Spinner className="h-6 w-6 text-gold-deep" /></div>;

export function RequireAuth() {
  const { session, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Centered />;
  if (!session) return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />;
  return <Outlet />;
}
export function RequireRole({ role }: { role: 'staff' | 'admin' }) {
  const { isStaff, isAdmin, loading } = useAuth();
  if (loading) return <Centered />;
  const allowed = role === 'admin' ? isAdmin : isStaff;
  if (allowed) return <Outlet />;
  return (
    <div className="mx-auto mt-16 max-w-md card p-8 text-center">
      <ShieldAlert className="mx-auto h-10 w-10 text-bad" />
      <h1 className="mt-4 text-2xl font-semibold">403 — Access denied</h1>
      <p className="mt-2 text-sm text-ink-soft">This area requires {role === 'admin' ? 'administrator' : 'librarian'} privileges. Your role does not permit it.</p>
      <Link to="/dashboard" className="btn-primary mt-6">Back to dashboard</Link>
    </div>
  );
}
