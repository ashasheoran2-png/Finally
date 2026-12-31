import { getContext } from '@/lib/auth';
import { EmptyState } from '@/components/ui';
import { PRIORITY_MAP } from '@/lib/tickets';

const METRICS = [
  { key: 'created', label: 'Tickets created' },
  { key: 'resolved', label: 'Tickets resolved' },
  { key: 'open', label: 'Open backlog' },
  { key: 'sla_met', label: 'SLA met' },
  { key: 'sla_breached', label: 'SLA breached' },
  { key: 'sla_pct', label: 'SLA compliance %' },
  { key: 'avg_frt', label: 'Avg first response (h)' },
  { key: 'avg_res', label: 'Avg resolution (h)' },
];
const GROUPS: Record<string, string> = { none: 'No grouping (total)', priority: 'Priority', source: 'Channel', status: 'Status', team: 'Group', agent: 'Agent' };
const DAYS = [{ v: 7, l: 'Last 7 days' }, { v: 30, l: 'Last 30 days' }, { v: 90, l: 'Last 90 days' }, { v: 365, l: 'Last 12 months' }];

type SP = Record<string, string | string[] | undefined>;
const asArray = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);
const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const fmt = (n: number | null, dp = 0) => (n === null ? '—' : n.toFixed(dp));

export default async function ReportBuilder({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const ctx = (await getContext())!;

  const chosen = asArray(sp.m).filter((m) => METRICS.some((x) => x.key === m));
  const metrics = chosen.length ? chosen : ['created', 'resolved', 'sla_pct'];
  const group = typeof sp.group === 'string' && sp.group in GROUPS ? sp.group : 'priority';
  const days = DAYS.some((d) => d.v === Number(sp.days)) ? Number(sp.days) : 30;
  const priority = typeof sp.priority === 'string' && PRIORITY_MAP[sp.priority] ? sp.priority : 'any';

  let q = ctx.supabase.from('tickets')
    .select('id, priority, source, status, created_at, first_response_at, resolved_at, team:teams!tickets_team_fk(name), assignee:profiles!tickets_assignee_fk(full_name), sla:ticket_sla_tracking(resolution_state)')
    .gte('created_at', new Date(Date.now() - days * 86400000).toISOString())
    .limit(5000);
  if (priority !== 'any') q = q.eq('priority', priority);
  const { data } = await q;
  const tickets = (data ?? []) as any[];

  const keyOf = (t: any) => {
    if (group === 'none') return 'All tickets';
    if (group === 'priority') return PRIORITY_MAP[t.priority]?.label ?? t.priority;
    if (group === 'source') return t.source;
    if (group === 'status') return String(t.status).replaceAll('_', ' ');
    if (group === 'team') return t.team?.name ?? 'No group';
    return t.assignee?.full_name ?? 'Unassigned';
  };

  type Agg = { n: number; resolved: number; open: number; met: number; breached: number; frt: number[]; res: number[] };
  const groups: Record<string, Agg> = {};
  for (const t of tickets) {
    const k = keyOf(t);
    const a = (groups[k] ??= { n: 0, resolved: 0, open: 0, met: 0, breached: 0, frt: [], res: [] });
    a.n++;
    const isDone = !!t.resolved_at || t.status === 'resolved' || t.status === 'closed';
    if (isDone) a.resolved++; else a.open++;
    const sla = t.sla?.[0]?.resolution_state;
    if (sla === 'met') a.met++;
    if (sla === 'breached') a.breached++;
    if (t.first_response_at) a.frt.push((new Date(t.first_response_at).getTime() - new Date(t.created_at).getTime()) / 3600000);
    if (t.resolved_at) a.res.push((new Date(t.resolved_at).getTime() - new Date(t.created_at).getTime()) / 3600000);
  }

  const valueOf = (a: Agg, m: string): number | null => {
    switch (m) {
      case 'created': return a.n;
      case 'resolved': return a.resolved;
      case 'open': return a.open;
      case 'sla_met': return a.met;
      case 'sla_breached': return a.breached;
      case 'sla_pct': return a.met + a.breached ? Math.round((a.met / (a.met + a.breached)) * 1000) / 10 : null;
      case 'avg_frt': return avg(a.frt);
      case 'avg_res': return avg(a.res);
      default: return null;
    }
  };
  const rows = Object.entries(groups).map(([name, a]) => ({ name, values: metrics.map((m) => valueOf(a, m)) }))
    .sort((x, y) => (y.values[0] ?? 0) - (x.values[0] ?? 0));
  const chartMax = Math.max(1, ...rows.map((r) => r.values[0] ?? 0));
  const labelOf = (k: string) => METRICS.find((m) => m.key === k)?.label ?? k;

  const csv = [
    ['Group', ...metrics.map(labelOf)].join(','),
    ...rows.map((r) => [r.name, ...r.values.map((v) => (v === null ? '' : String(v)))].map((c) => `"${c.replaceAll('"', '""')}"`).join(',')),
  ].join('\n');
  const csvHref = `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`;

  return (
    <>
      <form method="get" action="/reports/builder" className="card stack" style={{ marginBottom: 20 }}>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 16 }}>
          <label className="field">Group by
            <select name="group" defaultValue={group}>{Object.entries(GROUPS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </label>
          <label className="field">Period
            <select name="days" defaultValue={String(days)}>{DAYS.map((d) => <option key={d.v} value={d.v}>{d.l}</option>)}</select>
          </label>
          <label className="field">Priority
            <select name="priority" defaultValue={priority}>
              <option value="any">Any priority</option>
              {Object.entries(PRIORITY_MAP).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}
            </select>
          </label>
          <div className="field">Actions
            <div className="row"><button className="btn" type="submit">Run report</button><a className="btn secondary" href="/reports/builder">Reset</a></div>
          </div>
        </div>
        <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
          <legend className="muted" style={{ marginBottom: 8 }}>Columns to show</legend>
          <div className="row">
            {METRICS.map((m) => (
              <label key={m.key} className="chip" style={{ cursor: 'pointer' }}>
                <input type="checkbox" name="m" value={m.key} defaultChecked={metrics.includes(m.key)} style={{ width: 16, minHeight: 16 }} />
                {m.label}
              </label>
            ))}
          </div>
        </fieldset>
      </form>

      {rows.length === 0 ? (
        <div className="card"><EmptyState icon="chart" title="No tickets match this report" body="Widen the period or clear the priority filter." /></div>
      ) : (
        <div className="grid cols-2">
          <section className="card">
            <div className="row spread" style={{ marginBottom: 12 }}>
              <h3>{labelOf(metrics[0])} by {GROUPS[group].toLowerCase()}</h3>
              <a className="btn secondary sm" href={csvHref} download="staze-report.csv">Download CSV</a>
            </div>
            <div className="stack">
              {rows.map((r) => (
                <div key={r.name}>
                  <div className="row spread"><span>{r.name}</span><span className="num">{fmt(r.values[0], metrics[0] === 'avg_frt' || metrics[0] === 'avg_res' ? 1 : 0)}</span></div>
                  <div className="hbar"><span style={{ width: `${((r.values[0] ?? 0) / chartMax) * 100}%` }} /></div>
                </div>
              ))}
            </div>
          </section>
          <section className="card" style={{ overflow: 'auto' }}>
            <h3 style={{ marginBottom: 12 }}>Table</h3>
            <table>
              <thead><tr><th>Group</th>{metrics.map((m) => <th key={m}>{labelOf(m)}</th>)}</tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.name}>
                    <td>{r.name}</td>
                    {r.values.map((v, i) => <td key={i} className="num">{fmt(v, metrics[i] === 'sla_pct' ? 1 : metrics[i].startsWith('avg') ? 1 : 0)}{metrics[i] === 'sla_pct' && v !== null ? '%' : ''}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}
      <p className="muted" style={{ marginTop: 12 }}>Bookmark this page to keep a report. The address stores your choices, so you can reopen the same view.</p>
    </>
  );
}
