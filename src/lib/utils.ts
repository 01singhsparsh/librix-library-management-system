export const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
export const fmtDateTime = (d?: string | null) =>
  d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
export const daysUntil = (d?: string | null) =>
  d ? Math.ceil((new Date(d).getTime() - Date.now()) / 86400000) : null;
export const money = (n: number, cur = 'USD') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: cur }).format(n);
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/** Turn "FORBIDDEN: only librarians..." style RPC errors into readable text. */
export function cleanError(e: unknown): string {
  const raw = (e as { message?: string })?.message ?? String(e);
  const m = raw.match(/^[A-Z_]{4,}:\s*(.*)$/s);
  return (m ? m[1] : raw).trim();
}
export const initials = (n?: string | null) =>
  (n ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]?.toUpperCase()).join('') || '?';
export function download(name: string, data: Blob | string, type = 'text/plain') {
  const blob = typeof data === 'string' ? new Blob([data], { type }) : data;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
