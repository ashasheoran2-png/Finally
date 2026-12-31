import Link from 'next/link';
import { getContext } from '@/lib/auth';
import { OPEN_STATUSES } from '@/lib/tickets';
import { Kpi, EmptyState, Avatar } from '@/components/ui';

const DAY = 86400000;

export default async function DashboardPage() {
  const ctx = (await getContext())!;
  const now = Date.now();
  const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
  const since7 = now - 7 * DAY;

  const { data } = await ctx.supabase.from('tickets')
    .select('id, ticket_number, status, created_at, resolved_at, assignee_id, assignee:profiles!tickets_assignee_fk(full_name), team:teams!tickets_team_fk(name), sla:ticket_sla_tracking(resolution_due_at, resolution_state)')
    .order('created_at', { ascending: false }).limit(2000);
  const all = (data ?? []) as any[];

  const isOpen = (t: any) => OPEN_STATUSES.includes(t.status);
  const dueMs = (t: any) => (t.sla?.[0]?.resolution_due_at ? new Date(t.sla[0].resolution_due_at).getTime() : null);
  const isOverdue = (t: any) => isOpen(t) && (t.sla?.[0]?.resolution_state === 'breached' || (dueMs(t) !== null && (dueMs(t) as number) < now));
  const resolvedToday = (t: any) => !!t.resolved_at && new Date(t.resolved_at).getTime() >= startOfDay.getTime();
  const createdAfter = (t: any, ms: number) => new Date(t.created_at).getTime() >= ms;

  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = (ctx.profile?.full_name ?? '').split(' ')[0];
  const dateLine = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  if (!ctx.isSupervisor) {
    const mine = all.filter((t) => t.assignee_id === ctx.user.id);
    const myOpen = mine.filter(isOpen);
    return (
      <>
        <div className="page-head"><div><h1>{greet}{firstName ? `, ${firstName}` : ''}</h1><p className="muted">{dateLine}</p></div></div>
        <div className="grid cols-kpi" style={{ marginBottom: 20 }}>
          <Kpi icon="ticket" label="My open tickets" value={myOpen.length} />
          <Kpi icon="clock" label="My overdue" value={mine.filter(isOverdue).length} tone={mine.some(isOverdue) ? 'danger' : undefined} />
          <Kpi icon="check" label="Resolved today" value={mine.filter(resolvedToday).length} />
          <Kpi icon="inbox" label="Created (7 days)" value={all.filter((t) => createdAfter(t, since7)).length} note="Whole team" />
          <Kpi icon="alert" label="SLA breaches" value={all.filter((t) => t.sla?.[0]?.resolution_state === 'breached').length} note="Whole team" />
        </div>
        <section className="card">
          <h3 style={{ marginBottom: 12 }}>Your open tickets</h3>
          {myOpen.length === 0 ? <EmptyState title="Nothing open" body="No tickets are assigned to you right now." /> : (
            <div className="table-wrap" style={{ maxHeight: 'none' }}>
              <table>
                <thead><tr><th>ID</th><th>Subject</th><th>Status</th></tr></thead>
                <tbody>
                  {myOpen.slice(0, 10).map((t) => (
                    <tr key={t.id}><td className="num"><Link href={`/tickets/${t.id}`}>#{t.ticket_number}</Link></td><td>{t.subject ?? ''}</td><td>{t.status.replaceAll('_', ' ')}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </>
    );
  }

  // Admin and supervisor: team-wide view
  const open = all.filter(isOpen);
  const inflow7 = all.filter((t) => createdAfter(t, since7)).length;
  const inflowToday = all.filter((t) => createdAfter(t, startOfDay.getTime())).length;
  const overdueCount = all.filter(isOverdue).length;
  const breachCount = all.filter((t) => t.sla?.[0]?.resolution_state === 'breached').length;
  const resolvedTodayCount = all.filter(resolvedToday).length;

  type Agent = { key: string; name: string; open: any[]; overdue: number; resolvedToday: number };
  const agents: Record<string, Agent> = {};
  const agentFor = (t: any) => {
    const key = t.assignee_id ?? 'unassigned';
    return (agents[key] ??= { key, name: t.assignee?.full_name ?? 'Unassigned', open: [], overdue: 0, resolvedToday: 0 });
  };
  for (const t of open) { const a = agentFor(t); a.open.push(t); if (isOverdue(t)) a.overdue++; }
  for (const t of all) if (resolvedToday(t) && t.assignee_id) agentFor(t).resolvedToday++;
  const agentRows = Object.values(agents).sort((a, b) => b.open.length - a.open.length);

  const groups: Record<string, { name: string; open: number; overdue: number; unassigned: number }> = {};
  for (const t of open) {
    const name = t.team?.name ?? 'No group';
    const g = (groups[name] ??= { name, open: 0, overdue: 0, unassigned: 0 });
    g.open++;
    if (isOverdue(t)) g.overdue++;
    if (!t.assignee_id) g.unassigned++;
  }
  const groupRows = Object.values(groups).sort((a, b) => b.open - a.open);

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now - (6 - i) * DAY); const key = d.toDateString();
    return { label: d.toLocaleDateString('en-GB', { weekday: 'short' }), n: all.filter((t) => new Date(t.created_at).toDateString() === key).length };
  });
  const maxDay = Math.max(1, ...days.map((d) => d.n));

  return (
    <>
      <div className="page-head"><div><h1>Team overview</h1><p className="muted">{dateLine} · who is working on what, across all groups</p></div></div>

      <div className="grid cols-kpi" style={{ marginBottom: 20 }}>
        <Kpi icon="inbox" label="Inflow (7 days)" value={inflow7} note={`${inflowToday} created today`} />
        <Kpi icon="ticket" label="Unresolved" value={open.length} note={`${agentRows.filter((a) => a.key !== 'unassigned').length} agents working`} />
        <Kpi icon="check" label="Resolved today" value={resolvedTodayCount} />
        <Kpi icon="clock" label="Overdue" value={overdueCount} tone={overdueCount ? 'danger' : undefined} note={overdueCount ? 'Past resolution target' : 'None overdue'} />
        <Kpi icon="alert" label="SLA breaches" value={breachCount} tone={breachCount ? 'danger' : undefined} note="Escalated to brand groups" />
      </div>

      <div className="grid cols-2">
        <section className="card">
          <h3 style={{ marginBottom: 12 }}>Agent workload</h3>
          {agentRows.length === 0 ? <EmptyState icon="people" title="No open tickets" body="Nobody has open work right now." /> : (
            <div className="table-wrap" style={{ maxHeight: 'none' }}>
              <table>
                <thead><tr><th>Agent</th><th>Open</th><th>Overdue</th><th>Working on</th><th>Resolved today</th></tr></thead>
                <tbody>
                  {agentRows.map((a) => (
                    <tr key={a.key}>
                      <td><span className="row" style={{ flexWrap: 'nowrap' }}><Avatar name={a.name} />{a.name}</span></td>
                      <td className="num">{a.open.length}</td>
                      <td className="num">{a.overdue}</td>
                      <td>
                        {a.open.slice(0, 4).map((t) => (
                          <Link key={t.id} href={`/tickets/${t.id}`} className="badge b-neutral" style={{ marginRight: 4 }}>#{t.ticket_number}</Link>
                        ))}
                        {a.open.length > 4 && <span className="muted"> +{a.open.length - 4}</span>}
                      </td>
                      <td className="num">{a.resolvedToday}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="stack" style={{ gap: 20 }}>
          <section className="card">
            <h3 style={{ marginBottom: 12 }}>Open tickets by status</h3>
            {(() => {
              const seg = [
                { l: 'Open', n: open.filter((t) => t.status === 'open' || t.status === 'in_progress').length, c: 'var(--info)' },
                { l: 'Pending customer', n: open.filter((t) => t.status === 'pending_customer').length, c: 'var(--warn)' },
                { l: 'On hold', n: open.filter((t) => t.status === 'pending_internal').length, c: 'var(--hold)' },
              ];
              const total = Math.max(1, open.length);
              return (
                <>
                  <div className="stack-bar">{seg.map((x) => <span key={x.l} title={`${x.l}: ${x.n}`} style={{ width: `${(x.n / total) * 100}%`, background: x.c }} />)}</div>
                  <div className="legend" style={{ marginTop: 10 }}>
                    {seg.map((x) => <span key={x.l}><span className="legend-dot" style={{ background: x.c }} />{x.l} <strong className="num">{x.n}</strong></span>)}
                  </div>
                </>
              );
            })()}
          </section>
          <section className="card">
            <h3 style={{ marginBottom: 12 }}>Groups</h3>
            <div className="stack">
              {groupRows.map((g) => (
                <div key={g.name}>
                  <div className="row spread"><span>{g.name}</span><span className="num">{g.open} open · {g.overdue} overdue · {g.unassigned} unassigned</span></div>
                  <div className="hbar"><span style={{ width: `${(g.open / Math.max(1, open.length)) * 100}%` }} /></div>
                </div>
              ))}
              {groupRows.length === 0 && <p className="muted">No open tickets.</p>}
            </div>
          </section>
          <section className="card">
            <h3 style={{ marginBottom: 12 }}>Inflow, last 7 days</h3>
            <div className="bars">
              {days.map((d) => <div key={d.label} title={`${d.label}: ${d.n}`} style={{ height: `${(d.n / maxDay) * 100}%` }} />)}
            </div>
            <div className="row spread muted" style={{ marginTop: 6 }}>{days.map((d) => <span key={d.label}>{d.label}</span>)}</div>
          </section>
        </div>
      </div>
    </>
  );
}
