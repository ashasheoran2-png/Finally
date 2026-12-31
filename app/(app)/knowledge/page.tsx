import Link from 'next/link';
import { getContext } from '@/lib/auth';
import { Badge, EmptyState } from '@/components/ui';

type SP = { folder?: string; status?: string; q?: string };

export default async function KnowledgePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const ctx = (await getContext())!;
  const { data } = await ctx.supabase.from('knowledge_articles')
    .select('id, folder, title, status, updated_at, author:profiles(full_name)')
    .order('updated_at', { ascending: false });
  const all = (data ?? []) as any[];

  const folders = Object.entries(all.reduce<Record<string, number>>((acc, a) => { acc[a.folder] = (acc[a.folder] ?? 0) + 1; return acc; }, {})).sort();
  const q = (sp.q ?? '').toLowerCase();
  const rows = all
    .filter((a) => !sp.folder || a.folder === sp.folder)
    .filter((a) => !sp.status || a.status === sp.status)
    .filter((a) => !q || a.title.toLowerCase().includes(q));
  const drafts = all.filter((a) => a.status === 'draft').length;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Knowledge base</h1>
          <p className="muted">{all.length} articles · {drafts} drafts · live articles appear in the customer help centre</p>
        </div>
        <div className="row">
          <Link className="btn secondary" href="/knowledge/new">Upload or write</Link>
          <Link className="btn" href="/knowledge/new">New article</Link>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '220px minmax(0,1fr)', alignItems: 'start' }}>
        <aside className="card sidebar-list" style={{ padding: 12 }}>
          <div className="muted" style={{ padding: '4px 10px 8px' }}>Folders</div>
          <Link href="/knowledge" className={!sp.folder ? 'active' : ''}><span>All articles</span><span className="badge b-neutral num">{all.length}</span></Link>
          {folders.map(([name, n]) => (
            <Link key={name} href={`/knowledge?folder=${encodeURIComponent(name)}`} className={sp.folder === name ? 'active' : ''}>
              <span>{name}</span><span className="badge b-neutral num">{n}</span>
            </Link>
          ))}
        </aside>

        <section style={{ minWidth: 0 }}>
          <form className="row" method="get" style={{ marginBottom: 12 }}>
            {sp.folder && <input type="hidden" name="folder" value={sp.folder} />}
            <input name="q" defaultValue={sp.q ?? ''} placeholder="Search article titles" style={{ maxWidth: 280 }} />
            <select name="status" defaultValue={sp.status ?? ''} style={{ width: 'auto' }}>
              <option value="">Live and drafts</option>
              <option value="live">Live only</option>
              <option value="draft">Drafts only</option>
            </select>
            <button className="btn secondary" type="submit">Filter</button>
          </form>

          {rows.length === 0 ? (
            <div className="card"><EmptyState icon="book" title="No articles match" body="Clear the filters, or add a new article." action={<Link className="btn secondary sm" href="/knowledge">Clear filters</Link>} /></div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Title</th><th>Folder</th><th>Status</th><th>Author</th><th>Updated</th></tr></thead>
                <tbody>
                  {rows.map((a) => (
                    <tr key={a.id}>
                      <td className="subject"><Link href={`/knowledge/${a.id}`}>{a.title}</Link></td>
                      <td>{a.folder}</td>
                      <td>{a.status === 'live' ? <Badge tone="success" dot>Live</Badge> : <Badge tone="neutral" dot>Draft</Badge>}</td>
                      <td>{a.author?.full_name ?? '—'}</td>
                      <td className="muted">{new Date(a.updated_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
