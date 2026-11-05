import { Library } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { fmtDate } from '../lib/utils';

export default function MembershipCard() {
  const { profile, primaryRole } = useAuth();
  if (!profile) return null;
  // Real, scannable-style member code rendered deterministically from the member code (visual only).
  const bars = Array.from(profile.member_code).flatMap((c, i) => [c.charCodeAt(0) % 4 + 1, (i % 2) + 1]);
  return (
    <div className="relative aspect-[1.586/1] w-full max-w-md overflow-hidden rounded-2xl border border-gold/50 bg-navy p-6 text-ivory shadow-card">
      <div className="flex items-start justify-between"><div><p className="font-display text-xl tracking-wide">LIBRIX</p><p className="text-[10px] uppercase tracking-[0.25em] text-gold-soft">Library membership</p></div><Library className="h-6 w-6 text-gold" /></div>
      <div className="absolute bottom-6 left-6 right-6">
        <p className="font-display text-2xl leading-tight">{profile.full_name || 'Member'}</p>
        <p className="mt-1 text-xs capitalize text-gold-soft">{primaryRole}{profile.department ? ` · ${profile.department}` : ''}</p>
        <div className="mt-4 flex items-end justify-between">
          <div><p className="text-[10px] uppercase tracking-widest text-ivory/50">Member no.</p><p className="font-mono text-sm tracking-wider">{profile.member_code}</p><p className="mt-1 text-[10px] text-ivory/50">Since {fmtDate(profile.created_at)}</p></div>
          <svg width="120" height="34" aria-hidden="true">{(() => { let x = 0; return bars.map((w, i) => { const r = <rect key={i} x={x} y="0" width={w} height="34" fill="#D9C79A" />; x += w + 2; return r; }); })()}</svg>
        </div>
      </div>
    </div>
  );
}
