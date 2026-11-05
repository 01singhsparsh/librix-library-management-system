import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  History as HistoryIcon, Tags, BarChart3, Bell, BookMarked, BookOpen, CalendarClock, ClipboardList, Coins, CreditCard, FileClock, Gauge,
  GitBranch, LayoutDashboard, Library, LogOut, Menu, Network, Search, Settings, ShieldCheck, TestTube2, TrendingUp, UserCog, UserRound, Users, X,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { cx, initials } from '../lib/utils';

type Item = { to: string; label: string; icon: typeof Gauge };
type Group = { title: string; items: Item[] };

export function Layout() {
  const { profile, primaryRole, isStaff, isAdmin, signOut, session } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!session) return;
    const uid = session.user.id;
    const count = () => supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', uid).is('read_at', null)
      .then((r) => setUnread(r.count ?? 0));
    count();
    const ch = supabase.channel(`notif-${uid}`).on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${uid}` }, count).subscribe();
    const t = setInterval(count, 60000);
    return () => { clearInterval(t); supabase.removeChannel(ch); };
  }, [session]);

  const groups: Group[] = [
    { title: 'Library', items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/catalogue', label: 'Catalogue', icon: BookOpen },
      { to: '/reservations', label: 'Reservations', icon: BookMarked },
      { to: '/fines', label: 'Fines', icon: Coins },
      { to: '/notifications', label: 'Notifications', icon: Bell },
    ] },
    { title: 'My account', items: [
      { to: '/history', label: 'Borrowing history', icon: HistoryIcon },
      { to: '/membership', label: 'Membership card', icon: CreditCard },
      { to: '/reading-stats', label: 'Reading statistics', icon: TrendingUp },
      { to: '/profile', label: 'Profile', icon: UserRound },
    ] },
    ...(isStaff ? [{ title: 'Circulation', items: [
      { to: '/borrowing', label: 'Borrowing', icon: ClipboardList },
      { to: '/returns', label: 'Returns', icon: CalendarClock },
      { to: '/manage/books', label: 'Book management', icon: Library },
      { to: '/members', label: 'Members', icon: Users },
    ] }] : []),
    ...(isAdmin ? [{ title: 'Administration', items: [
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/admin/users', label: 'User management', icon: UserCog },
      { to: '/admin/categories', label: 'Categories', icon: Tags },
      { to: '/audit-logs', label: 'Audit logs', icon: FileClock },
      { to: '/settings', label: 'Settings', icon: Settings },
    ] }] : []),
    { title: 'Academic', items: [
      { to: '/use-case-diagram', label: 'Use case diagram', icon: Network },
      { to: '/agile', label: 'Agile workspace', icon: GitBranch },
      ...(isStaff ? [{ to: '/testing', label: 'Testing dashboard', icon: TestTube2 }] : []),
    ] },
  ];

  const search = (e: FormEvent) => { e.preventDefault(); nav(`/catalogue?q=${encodeURIComponent(q.trim())}`); setOpen(false); };

  const Sidebar = (
    <aside className="flex h-full w-72 flex-col bg-navy text-ivory">
      <Link to="/dashboard" onClick={() => setOpen(false)} className="flex items-center gap-3 border-b border-gold/20 px-6 py-5">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-gold/60 font-display text-lg text-gold">L</span>
        <span><span className="block font-display text-xl tracking-wide">LIBRIX</span><span className="block text-[10px] uppercase tracking-[0.25em] text-gold-soft">University Library</span></span>
      </Link>
      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Main">
        {groups.map((g) => (
          <div key={g.title} className="mb-5">
            <p className="px-3 pb-2 text-[10px] font-medium uppercase tracking-[0.2em] text-gold/80">{g.title}</p>
            {g.items.map((i) => (
              <NavLink key={i.to} to={i.to} onClick={() => setOpen(false)}
                className={({ isActive }) => cx('flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                  isActive ? 'bg-navy-700 text-gold-soft' : 'text-ivory/80 hover:bg-navy-800 hover:text-ivory')}>
                <i.icon className="h-4 w-4 shrink-0" />{i.label}
                {i.to === '/notifications' && unread > 0 && <span className="ml-auto rounded-full bg-gold px-2 text-[10px] font-semibold text-navy">{unread}</span>}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="border-t border-gold/20 p-4">
        <div className="mb-3 flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gold/20 text-xs font-semibold text-gold-soft">{initials(profile?.full_name)}</span>
          <div className="min-w-0"><p className="truncate text-sm">{profile?.full_name || 'Member'}</p>
            <p className="flex items-center gap-1 text-[11px] capitalize text-gold-soft"><ShieldCheck className="h-3 w-3" />{primaryRole}</p></div>
        </div>
        <button className="btn w-full border border-gold/30 text-ivory hover:bg-navy-800" onClick={async () => { await signOut(); nav('/'); }}><LogOut className="h-4 w-4" />Sign out</button>
      </div>
    </aside>
  );

  return (
    <div className="flex min-h-screen">
      <div className="sticky top-0 hidden h-screen lg:block">{Sidebar}</div>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-navy/60" onClick={() => setOpen(false)} />
          <div className="relative h-full w-72">{Sidebar}</div>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-gold/30 bg-ivory/95 px-4 py-3 backdrop-blur lg:px-10">
          <button className="rounded p-2 hover:bg-ivory-200 lg:hidden" onClick={() => setOpen(!open)} aria-label="Toggle menu">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
          <form onSubmit={search} className="relative max-w-xl flex-1" role="search">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-mute" />
            <input className="input pl-9" placeholder="Search title, author or ISBN…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the catalogue" />
          </form>
          <Link to="/notifications" className="relative rounded-lg p-2 hover:bg-ivory-200" aria-label={`Notifications, ${unread} unread`}>
            <Bell className="h-5 w-5" />
            {unread > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-gold px-1.5 text-[10px] font-semibold text-navy">{unread}</span>}
          </Link>
        </div>
        <main className="animate-rise mx-auto max-w-7xl px-4 py-8 lg:px-10"><Outlet /></main>
      </div>
    </div>
  );
}
