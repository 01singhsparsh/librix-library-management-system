import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAsync } from '../hooks/useAsync';
import { BookCover, Empty, ErrorBox, PageHeader, Pager, Skeleton, Badge } from '../components/ui';
import type { CatalogueBook, Category } from '../lib/types';

const PAGE = 12;
const SORTS: Record<string, { label: string; col: string; asc: boolean }> = {
  title: { label: 'Title A–Z', col: 'title', asc: true },
  author: { label: 'Author A–Z', col: 'author', asc: true },
  newest: { label: 'Newest added', col: 'created_at', asc: false },
  year: { label: 'Publication year', col: 'publication_year', asc: false },
};

export default function Catalogue() {
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') ?? ''; const cat = sp.get('cat') ?? ''; const avail = sp.get('avail') === '1';
  const sort = sp.get('sort') ?? 'title'; const page = Number(sp.get('page') ?? 1) || 1;
  const [draft, setDraft] = useState(q);
  useEffect(() => setDraft(q), [q]);
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); if (k !== 'page') n.delete('page'); setSp(n); };

  const cats = useAsync(async () => ((await supabase.from('categories').select('*').order('name')).data ?? []) as Category[], []);
  const res = useAsync(async () => {
    const s = SORTS[sort] ?? SORTS.title;
    let query = supabase.from('books_catalogue').select('*', { count: 'exact' });
    const term = q.trim().replace(/[%,()]/g, ' ');
    if (term) query = query.or(`title.ilike.%${term}%,author.ilike.%${term}%,isbn.ilike.%${term}%`);
    if (cat) query = query.eq('category_id', cat);
    if (avail) query = query.gt('available_copies', 0);
    const r = await query.order(s.col, { ascending: s.asc, nullsFirst: false }).range((page - 1) * PAGE, page * PAGE - 1);
    if (r.error) throw r.error;
    return { rows: r.data as CatalogueBook[], total: r.count ?? 0 };
  }, [q, cat, avail, sort, page]);

  return (
    <>
      <PageHeader eyebrow="Collection" title="Catalogue" sub="Search every title held by the library and see live copy availability." />
      <form className="card mb-8 grid gap-4 p-4 md:grid-cols-[2fr_1fr_1fr_auto] md:items-end" onSubmit={(e) => { e.preventDefault(); set('q', draft.trim()); }}>
        <div><label className="label" htmlFor="cq">Search</label>
          <div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-mute" /><input id="cq" className="input pl-9" placeholder="Title, author or ISBN" value={draft} onChange={(e) => setDraft(e.target.value)} /></div></div>
        <div><label className="label" htmlFor="cc">Category</label>
          <select id="cc" className="input" value={cat} onChange={(e) => set('cat', e.target.value)}><option value="">All categories</option>{cats.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div><label className="label" htmlFor="cs">Sort by</label>
          <select id="cs" className="input" value={sort} onChange={(e) => set('sort', e.target.value)}>{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
        <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={avail} onChange={(e) => set('avail', e.target.checked ? '1' : '')} />Available only</label>
        <button className="btn-primary md:col-span-4 md:w-fit">Search</button>
      </form>

      {res.error && <ErrorBox message={res.error} onRetry={res.reload} />}
      {res.loading && <div className="grid grid-cols-2 gap-6 md:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="aspect-[2/3]" />)}</div>}
      {!res.loading && res.data && (res.data.rows.length === 0
        ? <div className="card"><Empty title="No books match" hint="Try a different search term or clear the filters." /></div>
        : <>
          <p className="mb-4 text-sm text-ink-soft">{res.data.total} title{res.data.total === 1 ? '' : 's'}</p>
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3 lg:grid-cols-4">
            {res.data.rows.map((b) => (
              <Link key={b.id} to={`/catalogue/${b.id}`} className="group block">
                <div className="relative"><BookCover url={b.cover_url} title={b.title} className="aspect-[2/3] w-full rounded-lg border border-gold/30 shadow-card transition-transform group-hover:-translate-y-1" />
                  {b.shelf_location && <span className="absolute left-2 top-2 rounded bg-navy/90 px-2 py-0.5 text-[10px] tracking-wider text-gold-soft">{b.shelf_location}</span>}</div>
                <p className="mt-3 line-clamp-2 font-display text-base font-semibold leading-snug">{b.title}</p>
                <p className="text-sm text-ink-soft">{b.author}</p>
                <div className="mt-2 flex items-center gap-2"><Badge value={b.available_copies > 0 ? 'available' : 'borrowed'} />
                  <span className="text-xs text-ink-mute">{b.available_copies} of {b.total_copies} in</span></div>
              </Link>))}
          </div>
          <Pager page={page} pages={Math.ceil(res.data.total / PAGE)} onPage={(p) => set('page', String(p))} />
        </>)}
    </>
  );
}
