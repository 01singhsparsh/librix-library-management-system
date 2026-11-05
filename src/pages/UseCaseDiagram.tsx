import { useRef, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Copy, Download, FileCode2, Image as ImageIcon } from 'lucide-react';
import UseCaseSvg from '../components/UseCaseSvg';
import { PageHeader, useToast } from '../components/ui';
import { ACTORS, RELATIONS, USE_CASES, W, H, byId, plantUml } from '../lib/usecases';
import { download } from '../lib/utils';

const cleanSvg = () => '<?xml version="1.0" encoding="UTF-8"?>\n' + renderToStaticMarkup(<UseCaseSvg />).replace('width="100%"', `width="${W}" height="${H}"`);

export default function UseCaseDiagram() {
  const toast = useToast(); const [sel, setSel] = useState<string | null>(null); const src = useRef(plantUml());
  const u = sel ? byId(sel) : null;

  const exportSvg = () => download('librix-use-case-diagram.svg', cleanSvg(), 'image/svg+xml');
  const exportPng = () => {
    const url = URL.createObjectURL(new Blob([cleanSvg()], { type: 'image/svg+xml;charset=utf-8' }));
    const img = new Image();
    img.onload = () => {
      const scale = 2; const c = document.createElement('canvas'); c.width = W * scale; c.height = H * scale;
      const ctx = c.getContext('2d'); if (!ctx) return toast('err', 'Canvas not available in this browser.');
      ctx.fillStyle = '#FFFDF7'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => { if (b) download('librix-use-case-diagram.png', b, 'image/png'); else toast('err', 'PNG export failed.'); URL.revokeObjectURL(url); }, 'image/png');
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast('err', 'PNG export failed.'); };
    img.src = url;
  };
  const copy = async () => { try { await navigator.clipboard.writeText(src.current); toast('ok', 'PlantUML source copied.'); } catch { toast('err', 'Clipboard blocked — use the download button.'); } };

  return (
    <>
      <PageHeader eyebrow="Academic · Agile Software Development" title="System Architecture & Use Case Diagram"
        sub="UML use case model of the LIBRIX Library Management System. Click any use case to see its associations, description and the real route or database function that implements it."
        actions={<><button className="btn-primary" onClick={exportSvg}><Download className="h-4 w-4" />SVG</button><button className="btn-primary" onClick={exportPng}><ImageIcon className="h-4 w-4" />PNG</button>
          <button className="btn-gold" onClick={() => download('librix-use-case-diagram.puml', src.current)}><FileCode2 className="h-4 w-4" />PlantUML</button></>} />

      <div className="card overflow-x-auto p-2"><div className="mx-auto min-w-[900px] max-w-[1170px]"><UseCaseSvg selected={sel} onSelect={setSel} /></div></div>
      <p className="mt-2 text-xs text-ink-mute">Click a use case to highlight its actors and relationships. Click the background to clear.</p>
      {u && (
        <aside className="card fixed bottom-4 right-4 z-40 max-h-[70vh] w-[min(92vw,380px)] overflow-y-auto p-5 shadow-2xl" aria-live="polite">
          <button className="absolute right-3 top-3 rounded p-1 text-ink-mute hover:bg-ivory-200" onClick={() => setSel(null)} aria-label="Close details">✕</button>
          <p className="eyebrow">Use case · {u.zone === 'shared' ? 'shared' : u.zone}</p><h2 className="mt-1 pr-6 text-xl font-semibold">{u.label}</h2>
          <p className="mt-2 text-sm text-ink-soft">{u.desc}</p>
          <dl className="mt-4 space-y-3 text-sm">
            <div><dt className="label !mb-0">Actors</dt><dd>{u.actors.join(', ')}{u.actors.includes('Librarian') && ' (and Administrator, by generalisation)'}</dd></div>
            <div><dt className="label !mb-0">Precondition</dt><dd>{u.pre}</dd></div><div><dt className="label !mb-0">Postcondition</dt><dd>{u.post}</dd></div>
            <div><dt className="label !mb-0">Implemented by</dt><dd>{u.impl}</dd></div>{u.route && <div><dt className="label !mb-0">Route</dt><dd className="font-mono text-xs">{u.route}</dd></div>}
            {RELATIONS.filter((r) => r.from === u.id || r.to === u.id).map((r) => <div key={r.from + r.to}><dt className="label !mb-0">«{r.kind}»</dt><dd>{byId(r.from).label} → {byId(r.to).label}</dd></div>)}
          </dl>
        </aside>
      )}

      <section className="mt-12"><h2 className="mb-4 text-2xl font-semibold">Actors</h2>
        <div className="grid gap-4 md:grid-cols-3">{ACTORS.map((a) => <div key={a.name} className="card p-5"><p className="eyebrow">{a.role}</p><h3 className="mt-1 text-lg font-semibold">{a.name}</h3><p className="mt-2 text-sm text-ink-soft">{a.desc}</p></div>)}</div></section>

      <section className="mt-12"><h2 className="mb-4 text-2xl font-semibold">Relationships and why each one exists</h2>
        <div className="card divide-y divide-ivory-200">
          {RELATIONS.map((r) => <div key={r.from + r.to} className="p-5"><p className="font-display text-lg font-semibold">{byId(r.from).label} <span className="text-gold-deep">«{r.kind}»</span> {byId(r.to).label}</p><p className="mt-1 text-sm text-ink-soft">{r.why}</p></div>)}
          <div className="p-5"><p className="font-display text-lg font-semibold">Administrator <span className="text-gold-deep">generalises to</span> Librarian</p><p className="mt-1 text-sm text-ink-soft">In the database an administrator also holds staff rights, so everything a librarian can do, an administrator can do. Drawing this once as actor generalisation avoids duplicating ten associations and is exactly what the <code>is_staff()</code> check implements.</p></div>
          <div className="p-5"><p className="font-display text-lg font-semibold">Why there is no «include» to Login</p><p className="mt-1 text-sm text-ink-soft">Authentication is a precondition of every secured use case (stated in each description), not a sub-behaviour of each one. Adding twenty «include» arrows to Login would clutter the diagram without adding meaning, so Login stays a standalone use case associated with the actors who perform it.</p></div>
          <div className="p-5"><p className="font-display text-lg font-semibold">Cross-actor dependency (not drawn as a relationship)</p><p className="mt-1 text-sm text-ink-soft">Issue Book acts on a request created by the student’s Borrow Book. UML use case relationships link use cases of the same system flow, not hand-offs between actors, so this appears in Issue Book’s precondition (“a requested transaction exists”) rather than as an arrow.</p></div>
          <div className="p-5"><p className="font-display text-lg font-semibold">Acknowledged overlap</p><p className="mt-1 text-sm text-ink-soft">“Manage Books” (administrator) coarsely covers the librarian’s Add / Update / Delete Book. It is kept as the brief’s administrator-level use case; in the implementation both use the same catalogue screen.</p></div>
        </div></section>

      <section className="mt-12"><h2 className="mb-4 text-2xl font-semibold">System boundary</h2>
        <div className="card grid gap-6 p-6 md:grid-cols-2">
          <div><h3 className="text-lg font-semibold">Inside the boundary</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-soft"><li>The LIBRIX web application and its PostgreSQL database (catalogue, copies, loans, reservations, fines, notifications, audit logs).</li><li>Authentication and role-based authorisation (Supabase Auth + Row Level Security).</li><li>Atomic circulation logic implemented as database functions.</li></ul></div>
          <div><h3 className="text-lg font-semibold">Outside the boundary</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-soft"><li>The three human actors.</li><li>Physical books and shelving; the circulation desk where fines are physically paid.</li><li>Any payment gateway — none exists; payments are recorded manually by a librarian.</li><li>The email provider that delivers sign-up confirmation and password reset messages.</li></ul></div>
        </div></section>

      <section className="mt-12"><h2 className="mb-1 text-2xl font-semibold">Use case descriptions & traceability</h2>
        <p className="mb-4 text-sm text-ink-soft">Every use case maps to implemented behaviour — the diagram is validated against the application, not drawn in isolation.</p>
        <div className="card overflow-x-auto"><table className="w-full min-w-[900px]"><thead><tr><th className="th">Use case</th><th className="th">Actors</th><th className="th">Description</th><th className="th">Precondition</th><th className="th">Implemented by</th></tr></thead><tbody>
          {USE_CASES.map((c) => <tr key={c.id}><td className="td font-display font-semibold">{c.label}{c.route && <><br /><span className="font-mono text-[11px] font-normal text-ink-mute">{c.route}</span></>}</td><td className="td text-xs">{c.actors.join(', ')}</td><td className="td text-sm">{c.desc}</td><td className="td text-xs">{c.pre}</td><td className="td text-xs text-ink-soft">{c.impl}</td></tr>)}</tbody></table></div></section>

      <section className="mt-12"><div className="mb-3 flex items-center justify-between"><h2 className="text-2xl font-semibold">Editable PlantUML source</h2><button className="btn-ghost btn-sm" onClick={copy}><Copy className="h-3 w-3" />Copy</button></div>
        <pre className="card max-h-96 overflow-auto bg-navy p-5 text-xs leading-relaxed text-ivory">{src.current}</pre>
        <p className="mt-2 text-xs text-ink-mute">Paste into plantuml.com or any PlantUML renderer to edit and re-export. Generated from the same model as the SVG and PNG.</p></section>
    </>
  );
}
