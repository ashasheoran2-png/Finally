import { getContext } from '@/lib/auth';
import { Kpi, Avatar, EmptyState, Badge } from '@/components/ui';

const PERIODS = [{ v: 7, l: 'Last 7 days' }, { v: 30, l: 'Last 30 days' }, { v: 90, l: 'Last 90 days' }, { v: 365, l: 'Last 12 months' }];

export default async function CsatReport({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const sp = await searchParams;
  const days = PERIODS.some((p) => p.v === Number(sp.days)) ? Number(sp.days) : 30;
  const ctx = (await getContext())!;
  const { data } = await ctx.supabase.from('csat_surveys')
    .select('rating, comment, status, sent_at, responded_at, agent:profiles(full_name)')
    .gte('sent_at', new Date(Date.now() - days * 86400000).toISOString())
    .order('sent_at', { ascending: false }).limit(5000);
  const rows = (data ?? []) as any[];
  const responded = rows.filter((r) => r.status === 'responded' && r.rating);
  const counts = [1, 2, 3, 4, 5].map((n) => ({ n, c: responded.filter((r) => r.rating === n).length }));
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 1000) / 10}%` : '—');
  const csat = responded.filter((r) => r.rating >= 4).length;
  const dsat = responded.filter((r) => r.rating <= 2).length;
  const avg = responded.length ? (responded.reduce((s, r) => s + r.rating, 0) / responded.length).toFixed(2) : '—';

  const byAgent: Record<string, { name: string; sent: number; responded: number; sum: number; csat: number; dsat: number }> = {};
  for (const r of rows) {
    const name = r.agent?.full_name ?? 'Unassigned';
    const a = (byAgent[name] ??= { name, sent: 0, responded: 0, sum: 0, csat: 0, dsat: 0 });
    a.sent++;
    if (r.status === 'responded' && r.rating) {
      a.responded++; a.sum += r.rating;
      if (r.rating >= 4) a.csat++;
      if (r.rating <= 2) a.dsat++;
    }
  }
  const agents = Object.values(byAgent).sort((x, y) => y.responded - x.responded);

  return (
    <>
      <div className="row spread" style={{ marginBottom: 16 }}>
        <p className="muted">CSAT = ratings 4 and 5. DSAT = ratings 1 and 2. Each rating is mapped to the agent who resolved the ticket.</p>
        <form method="get" className="row">
          <select name="days" defaultValue={String(days)} style={{ width: 'auto' }}>{PERIODS.map((p) => <option key={p.v} value={p.v}>{p.l}</option>)}</select>
          <button className="btn secondary" type="submit">Apply</button>
        </form>
      </div>

      {rows.length === 0 ? (
        <div className="card"><EmptyState icon="star" title="No surveys in this period" body="A survey is created each time a ticket is resolved. Responses appear here as customers answer." /></div>
      ) : (
        <>
          <div className="grid cols-kpi" style={{ gridTemplateColumns: 'repeat(5, minmax(0,1fr))', marginBottom: 20 }}>
            <Kpi label="Surveys sent" value={rows.length} />
            <Kpi label="Responses" value={responded.length} note={`${pct(responded.length, rows.length)} response rate`} />
            <Kpi label="CSAT" value={pct(csat, responded.length)} tone="success" note={`${csat} rated 4–5`} />
            <Kpi label="DSAT" value={pct(dsat, responded.length)} tone={dsat ? 'danger' : undefined} note={`${dsat} rated 1–2`} />
            <Kpi label="Average rating" value={`${avg} / 5`} />
          </div>

          <div className="grid cols-2">
            <section className="card">
              <h3 style={{ marginBottom: 12 }}>Ratings</h3>
              <div className="stack">
                {counts.slice().reverse().map((c) => (
                  <div key={c.n}><div className="row spread"><span>{c.n} star{c.n > 1 ? 's' : ''}</span><span className="num">{c.c}</span></div>
                    <div className="hbar"><span style={{ width: `${responded.length ? (c.c / responded.length) * 100 : 0}%` }} /></div></div>
                ))}
              </div>
            </section>
            <section className="card">
              <h3 style={{ marginBottom: 12 }}>Latest comments</h3>
              {responded.filter((r) => r.comment).slice(0, 8).map((r, i) => (
                <div key={i} style={{ marginBottom: 12 }}>
                  <Badge tone={r.rating >= 4 ? 'success' : r.rating <= 2 ? 'danger' : 'warn'}>{r.rating} / 5</Badge>
                  <span className="muted"> · {r.agent?.full_name ?? 'Unassigned'}</span>
                  <p style={{ margin: '4px 0 0' }}>“{r.comment}”</p>
                </div>
              ))}
              {responded.filter((r) => r.comment).length === 0 && <p className="muted">No comments yet.</p>}
            </section>
          </div>

          <div className="table-wrap" style={{ marginTop: 20, maxHeight: 'none' }}>
            <table>
              <thead><tr><th>Agent</th><th>Surveys</th><th>Responses</th><th>Average</th><th>CSAT</th><th>DSAT</th></tr></thead>
              <tbody>
                {agents.map((a) => (
                  <tr key={a.name}>
                    <td><span className="row" style={{ flexWrap: 'nowrap' }}><Avatar name={a.name} />{a.name}</span></td>
                    <td className="num">{a.sent}</td>
                    <td className="num">{a.responded}</td>
                    <td className="num">{a.responded ? (a.sum / a.responded).toFixed(2) : '—'}</td>
                    <td className="num">{pct(a.csat, a.responded)}</td>
                    <td className="num">{pct(a.dsat, a.responded)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
