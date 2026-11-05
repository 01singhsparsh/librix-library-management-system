import { ACTORS, ACTOR_POS, RELATIONS, RX, RY, USE_CASES, W, H, byId, pos, type ActorName } from '../lib/usecases';

const NAVY = '#0B1530', GOLD = '#B89B5E', GOLD_DEEP = '#8A6F2E', IVORY = '#FBF7EC', INK = '#1C2540', MUTE = '#9AA0B4';
const FONT = "Inter, 'Helvetica Neue', Arial, sans-serif";

/** Pure presentational SVG: no hooks or context, so it can be rendered to static markup for SVG/PNG export. */
export default function UseCaseSvg({ selected, onSelect }: { selected?: string | null; onSelect?: (id: string | null) => void }) {
  const connected = new Set<string>();
  if (selected) {
    connected.add(selected);
    RELATIONS.forEach((r) => { if (r.from === selected || r.to === selected) { connected.add(r.from); connected.add(r.to); } });
  }
  const sel = selected ? byId(selected) : null;
  const actorActive = (a: ActorName) => !sel || sel.actors.includes(a) || (a === 'Administrator' && sel.actors.includes('Librarian'));
  const ucActive = (id: string) => !selected || connected.has(id);

  /** Attach point on an ellipse edge facing the actor side (left tips for Student, right tips for staff). */
  const attach = (id: string, actor: ActorName) => {
    const p = pos(id); const left = actor === 'Student';
    return { x: p.x + (left ? -RX : RX), y: p.y };
  };
  const figure = (name: ActorName) => {
    const { x, y } = ACTOR_POS[name]; const on = actorActive(name);
    return (
      <g key={name} opacity={on ? 1 : 0.35}>
        <circle cx={x} cy={y} r={12} fill={IVORY} stroke={NAVY} strokeWidth={2} />
        <line x1={x} y1={y + 12} x2={x} y2={y + 50} stroke={NAVY} strokeWidth={2} />
        <line x1={x - 22} y1={y + 24} x2={x + 22} y2={y + 24} stroke={NAVY} strokeWidth={2} />
        <line x1={x} y1={y + 50} x2={x - 18} y2={y + 78} stroke={NAVY} strokeWidth={2} />
        <line x1={x} y1={y + 50} x2={x + 18} y2={y + 78} stroke={NAVY} strokeWidth={2} />
        <text x={x} y={y + 100} textAnchor="middle" fontFamily={FONT} fontSize={14} fontWeight={600} fill={NAVY} stroke="#FFFDF7" strokeWidth={5} paintOrder="stroke">{name}</text>
        <text x={x} y={y + 116} textAnchor="middle" fontFamily={FONT} fontSize={10} fill={MUTE}>{'«actor»'}</text>
      </g>
    );
  };
  const start = (a: ActorName) => { const p = ACTOR_POS[a]; return { x: p.x + (a === 'Student' ? 10 : -10), y: p.y + 28 }; };

  const assoc = USE_CASES.flatMap((u) => u.actors.map((a) => ({ u, a })));
  const arrow = (key: string, x1: number, y1: number, x2: number, y2: number, label: string, note: string | undefined, active: boolean) => {
    const mx = (x1 + x2) / 2 + 10, my = (y1 + y2) / 2;
    return (
      <g key={key} opacity={active ? 1 : 0.25}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={GOLD_DEEP} strokeWidth={1.6} strokeDasharray="6 4" markerEnd="url(#open)" />
        <text x={mx} y={my + (note ? -3 : 4)} fontFamily={FONT} fontSize={11} fontStyle="italic" fill={GOLD_DEEP}>{label}</text>
        {note && <text x={mx} y={my + 11} fontFamily={FONT} fontSize={10} fill={INK}>{note}</text>}
      </g>
    );
  };

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="LIBRIX UML use case diagram" style={{ background: '#FFFDF7', maxWidth: '100%' }}>
      <defs>
        <marker id="open" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M1 1 L9 5 L1 9" fill="none" stroke={GOLD_DEEP} strokeWidth={1.5} /></marker>
        <marker id="tri" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="12" markerHeight="12" orient="auto"><path d="M1 1 L11 6 L1 11 Z" fill="#FFFDF7" stroke={NAVY} strokeWidth={1.6} /></marker>
      </defs>
      <rect x={0} y={0} width={W} height={H} fill="#FFFDF7" onClick={() => onSelect?.(null)} />

      {/* system boundary */}
      <rect x={190} y={30} width={790} height={1110} rx={10} fill="none" stroke={NAVY} strokeWidth={2.2} />
      <text x={585} y={20} textAnchor="middle" fontFamily={FONT} fontSize={15} fontWeight={700} fill={NAVY}>LIBRIX Library Management System</text>
      <text x={585} y={1160} textAnchor="middle" fontFamily={FONT} fontSize={10.5} fill={MUTE}>{'«include» mandatory sub-behaviour · «extend» optional behaviour under a condition · hollow triangle = actor generalisation'}</text>

      {/* associations */}
      <g>
        {assoc.map(({ u, a }) => {
          const s = start(a); const e = attach(u.id, a);
          return <line key={u.id + a} x1={s.x} y1={s.y} x2={e.x} y2={e.y} stroke={NAVY} strokeWidth={1.2} opacity={!selected ? 0.55 : (selected === u.id ? 1 : 0.1)} />;
        })}
        {/* generalisation: Administrator -> Librarian (hollow triangle at the general actor) */}
        <line x1={ACTOR_POS.Administrator.x} y1={ACTOR_POS.Administrator.y - 14} x2={ACTOR_POS.Librarian.x} y2={ACTOR_POS.Librarian.y + 126} stroke={NAVY} strokeWidth={1.8} markerEnd="url(#tri)" />
        <text x={ACTOR_POS.Administrator.x + 8} y={470} fontFamily={FONT} fontSize={10.5} fill={MUTE} fontStyle="italic" transform={`rotate(90 ${ACTOR_POS.Administrator.x + 8} 470)`}>generalisation</text>
      </g>

      {/* include / extend (arrow runs from dependent use case to the other, per UML) */}
      {RELATIONS.map((r) => {
        const a = pos(r.from), b = pos(r.to); const up = b.y < a.y;
        return arrow(r.from + r.to, a.x, a.y + (up ? -RY : RY), b.x, b.y + (up ? RY : -RY), `«${r.kind}»`, r.note, !selected || (connected.has(r.from) && connected.has(r.to)));
      })}

      {/* use cases */}
      {USE_CASES.map((u) => {
        const p = pos(u.id); const isSel = selected === u.id; const dim = !ucActive(u.id);
        return (
          <g key={u.id} opacity={dim ? 0.25 : 1} style={{ cursor: onSelect ? 'pointer' : 'default' }} onClick={(e) => { e.stopPropagation(); onSelect?.(isSel ? null : u.id); }} tabIndex={onSelect ? 0 : undefined} role={onSelect ? 'button' : undefined} aria-label={u.label}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect?.(isSel ? null : u.id); } }}>
            <ellipse cx={p.x} cy={p.y} rx={RX} ry={RY} fill={isSel ? '#F1E4BF' : IVORY} stroke={isSel ? GOLD_DEEP : NAVY} strokeWidth={isSel ? 2.4 : 1.4} />
            <text x={p.x} y={p.y + 4.5} textAnchor="middle" fontFamily={FONT} fontSize={12.5} fontWeight={500} fill={INK}>{u.label}</text>
          </g>
        );
      })}
      {(['Student', 'Librarian', 'Administrator'] as ActorName[]).map(figure)}
      <desc>{ACTORS.map((a) => a.name).join(', ')}</desc>
    </svg>
  );
}
