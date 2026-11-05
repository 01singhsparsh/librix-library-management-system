import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Inbox, Loader2, X } from 'lucide-react';
import { cx } from '../lib/utils';

/* ---------- Toasts ---------- */
type Toast = { id: number; kind: 'ok' | 'err'; text: string };
const ToastCtx = createContext<(kind: Toast['kind'], text: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((kind: Toast['kind'], text: string) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s, { id, kind, text }]);
    setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), 5000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex w-[min(92vw,380px)] flex-col gap-2" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={cx('animate-rise flex items-start gap-3 rounded-lg border px-4 py-3 text-sm shadow-card',
            t.kind === 'ok' ? 'border-ok/40 bg-ivory-100 text-ink' : 'border-bad/40 bg-ivory-100 text-ink')}>
            {t.kind === 'ok' ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-bad" />}
            <span className="flex-1">{t.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- States ---------- */
export const Spinner = ({ className }: { className?: string }) => <Loader2 className={cx('h-4 w-4 animate-spin', className)} />;
export const Skeleton = ({ className }: { className?: string }) => <div className={cx('animate-pulse rounded-lg bg-ivory-200', className)} />;
export function LoadingBlock({ rows = 4 }: { rows?: number }) {
  return <div className="space-y-3" aria-busy="true">{Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>;
}
export function Empty({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <Inbox className="h-8 w-8 text-gold" />
      <p className="font-display text-lg">{title}</p>
      {hint && <p className="max-w-sm text-sm text-ink-soft">{hint}</p>}
      {action}
    </div>
  );
}
export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-bad/40 bg-ivory-100 p-4 text-sm" role="alert">
      <AlertTriangle className="mt-0.5 h-4 w-4 text-bad" />
      <div className="flex-1"><p className="font-medium">Something went wrong</p><p className="text-ink-soft">{message}</p></div>
      {onRetry && <button className="btn-ghost btn-sm" onClick={onRetry}>Retry</button>}
    </div>
  );
}

/* ---------- Layout bits ---------- */
export function PageHeader({ eyebrow, title, sub, actions }: { eyebrow?: string; title: string; sub?: string; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-gold/30 pb-6">
      <div>
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="text-3xl font-semibold md:text-4xl">{title}</h1>
        {sub && <p className="mt-2 max-w-2xl text-sm text-ink-soft">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="px-5 py-4">
      <p className="font-display text-3xl font-semibold leading-none">{value}</p>
      <p className="mt-2 text-[11px] font-medium uppercase tracking-wider text-ink-mute">{label}</p>
      {hint && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
    </div>
  );
}
export const StatStrip = ({ children }: { children: ReactNode }) => (
  <div className="card mb-8 grid grid-cols-2 divide-gold/20 sm:grid-cols-3 lg:auto-cols-fr lg:grid-flow-col lg:divide-x">{children}</div>
);

const TONES: Record<string, string> = {
  available: 'bg-ok/10 text-ok', paid: 'bg-ok/10 text-ok', pass: 'bg-ok/10 text-ok', done: 'bg-ok/10 text-ok', returned: 'bg-ok/10 text-ok', fulfilled: 'bg-ok/10 text-ok',
  issued: 'bg-navy/10 text-navy', ready: 'bg-gold/25 text-gold-deep', in_progress: 'bg-gold/25 text-gold-deep', active: 'bg-navy/10 text-navy',
  requested: 'bg-gold/25 text-gold-deep', reserved: 'bg-gold/25 text-gold-deep', unpaid: 'bg-warn/15 text-warn',
  overdue: 'bg-bad/10 text-bad', fail: 'bg-bad/10 text-bad', lost: 'bg-bad/10 text-bad', damaged: 'bg-bad/10 text-bad', rejected: 'bg-bad/10 text-bad',
  cancelled: 'bg-ivory-200 text-ink-soft', expired: 'bg-ivory-200 text-ink-soft', waived: 'bg-ivory-200 text-ink-soft', not_run: 'bg-ivory-200 text-ink-soft', todo: 'bg-ivory-200 text-ink-soft', borrowed: 'bg-navy/10 text-navy',
};
export const Badge = ({ value }: { value: string }) => (
  <span className={cx('inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize', TONES[value] ?? 'bg-ivory-200 text-ink-soft')}>{value.replace('_', ' ')}</span>
);

export function Modal({ open, title, onClose, children, wide }: { open: boolean; title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy/60 p-4 pt-[8vh]" onMouseDown={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className={cx('card animate-rise w-full p-6', wide ? 'max-w-3xl' : 'max-w-lg')} onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">{title}</h2>
          <button className="rounded p-1 hover:bg-ivory-200" onClick={onClose} aria-label="Close"><X className="h-4 w-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
export function Confirm({ open, title, body, confirmLabel = 'Confirm', danger, onConfirm, onClose }:
  { open: boolean; title: string; body: string; confirmLabel?: string; danger?: boolean; onConfirm: () => void | Promise<void>; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <p className="mb-6 text-sm text-ink-soft">{body}</p>
      <div className="flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>Cancel</button>
        <button className={danger ? 'btn-danger' : 'btn-primary'} disabled={busy}
          onClick={async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); onClose(); } }}>
          {busy && <Spinner />}{confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="mt-6 flex items-center justify-center gap-3 text-sm">
      <button className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span className="text-ink-soft">Page {page} of {pages}</span>
      <button className="btn-ghost btn-sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  );
}
export function BookCover({ url, title, className }: { url: string | null; title: string; className?: string }) {
  const [bad, setBad] = useState(false);
  if (!url || bad) {
    return (
      <div className={cx('flex items-end bg-navy p-3', className)} aria-label={title}>
        <span className="font-display text-sm leading-tight text-gold-soft">{title}</span>
      </div>
    );
  }
  return <img src={url} alt={`Cover of ${title}`} loading="lazy" onError={() => setBad(true)} className={cx('object-cover', className)} />;
}
