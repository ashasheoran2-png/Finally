import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getContext } from '@/lib/auth';
import { STATUS_MAP, PRIORITY_MAP, describeEvent } from '@/lib/tickets';
import { StatusBadge, PriorityBadge, SlaBadge, Avatar, Badge } from '@/components/ui';
import { updateTicketAction, assignTicketAction, updateTicketDetailsAction } from '../../actions';
import { Composer } from '@/components/Composer';
import { MergeDialog } from '@/components/MergeDialog';
import { IssueFields, type IssueOpt } from '@/components/IssueFields';
import { TicketWorkspace, ActivityToggle, MainArea } from '@/components/TicketWorkspace';

const OPEN = ['open', 'in_progress', 'pending_customer', 'pending_internal'];

export default async function TicketWorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = (await getContext())!;
  const s = ctx.supabase;

  const { data: t } = await s.from('tickets')
    .select(`id, ticket_number, subject, status, priority, brand_id, team_id, assignee_id, created_at,
      issue_type, sub_issue_type, sub_sub_issue_type, order_id, product_name, warehouse_name, parameter_message, agent_comment,
      brand:brands!tickets_brand_fk(name), customer:customers!tickets_customer_fk(id, name, primary_email, phone),
      assignee:profiles!tickets_assignee_fk(full_name), team:teams!tickets_team_fk(name),
      sla:ticket_sla_tracking(first_response_due_at, first_response_state, resolution_due_at, resolution_state, paused_seconds)`)
    .eq('id', id).maybeSingle();
  if (!t) notFound();

  const custId = (t.customer as any)?.id as string;
  const [{ data: messages }, { data: events }, { data: queue }, { data: teams }, { data: agents }, { data: options }, { data: candidates }, { data: mergedInto }, { data: survey }] = await Promise.all([
    s.from('ticket_messages').select('id, direction, body_text, sender_email, send_status, provider_message_id, created_at, author:profiles!ticket_messages_author_fk(full_name)').eq('ticket_id', id).order('created_at'),
    s.from('ticket_events').select('id, event_type, created_at, actor_label, actor:profiles!ticket_events_actor_fk(full_name)').eq('ticket_id', id).order('created_at', { ascending: false }).limit(100),
    s.from('tickets').select('id, ticket_number, subject, status, priority, customer:customers!tickets_customer_fk(name)').in('status', OPEN).order('last_activity_at', { ascending: false }).limit(12),
    s.from('teams').select('id, name').order('name'),
    s.from('profiles').select('id, full_name').eq('status', 'active').order('full_name'),
    s.from('issue_options').select('id, label, level, parent_id').order('sort_order'),
    s.from('tickets').select('id, ticket_number, subject, status, created_at').eq('customer_id', custId).eq('brand_id', t.brand_id).neq('id', id).in('status', OPEN).order('created_at', { ascending: false }),
    s.from('ticket_links').select('target:tickets!ticket_links_target_fk(id, ticket_number)').eq('source_ticket_id', id).eq('link_type', 'merged_into').maybeSingle(),
    s.from('csat_surveys').select('token, rating, status, comment, agent:profiles(full_name)').eq('ticket_id', id).maybeSingle(),
  ]);

  const sla = (t.sla as any)?.[0];
  const cust = t.customer as any;
  const current = { id, ticket_number: t.ticket_number, subject: t.subject, status: t.status, created_at: t.created_at };

  const header = (
    <>
      {mergedInto && (
        <div className="alert warn" style={{ marginBottom: 12 }}>
          This ticket was merged into <Link href={`/tickets/${(mergedInto as any).target.id}`}>#{(mergedInto as any).target.ticket_number}</Link> and is closed.
        </div>
      )}
      <div className="row spread" style={{ marginBottom: 8 }}>
        <div className="row"><span className="muted">#{t.ticket_number}</span><StatusBadge status={t.status} /><PriorityBadge priority={t.priority} /><SlaBadge state={sla?.resolution_state} due={sla?.resolution_due_at} /></div>
        <div className="row action-bar">
          <form action={updateTicketAction}>
            <input type="hidden" name="ticket_id" value={id} />
            <input type="hidden" name="status" value="resolved" />
            <button className="btn" type="submit" disabled={t.status === 'resolved' || t.status === 'closed'}>✓ Resolve</button>
          </form>
          <MergeDialog current={current} candidates={(candidates ?? []) as any[]} />
        </div>
      </div>
      <h1 style={{ marginBottom: 16 }}>{t.subject}</h1>
    </>
  );

  const conversation = (
    <div className="stack">
      {(messages ?? []).length === 0 && <p className="muted">No messages yet.</p>}
      {(messages ?? []).map((m: any) => {
        const cls = m.direction === 'internal' ? 'msg note' : m.direction === 'outbound' ? 'msg agent' : 'msg';
        const who = m.direction === 'inbound' ? (cust?.name ?? m.sender_email ?? 'Customer') : (m.author?.full_name ?? 'Support team');
        return (
          <div key={m.id} className={cls}>
            <header>
              <Avatar name={who} /><strong>{who}</strong>
              <span className="muted">{m.direction === 'internal' ? 'Private note' : m.direction === 'outbound' ? 'Reply' : 'Customer'} · {new Date(m.created_at).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
              {m.direction === 'outbound' && m.send_status && <Badge tone={m.send_status === 'sent' ? 'success' : 'warn'}>{m.send_status}{m.provider_message_id?.startsWith('DUMMY') ? ' · dummy' : ''}</Badge>}
            </header>
            <p>{m.body_text}</p>
          </div>
        );
      })}
    </div>
  );

  const composer = <div style={{ marginTop: 16 }}><Composer ticketId={id} customerEmail={cust?.primary_email ?? ''} /></div>;

  const activity = (
    <div>
      {(events ?? []).length === 0 && <p className="muted">No activity yet.</p>}
      {(events ?? []).map((e: any) => (
        <div key={e.id} className="activity-row">
          <div>
            <strong>{e.actor?.full_name ?? e.actor_label ?? 'System'}</strong>{' '}
            <em>{describeEvent(e.event_type)}</em>
          </div>
          <div className="activity-time">{new Date(e.created_at).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</div>
        </div>
      ))}
    </div>
  );

  return (
    <TicketWorkspace
      queue={
        <aside className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}><h3>Queue</h3><span className="muted">Open tickets</span></div>
          {(queue ?? []).map((q: any) => (
            <Link key={q.id} href={`/tickets/${q.id}`} className={`queue-item${q.id === id ? ' active' : ''}`}>
              <span className="muted">#{q.ticket_number} · {q.customer?.name}</span>
              <strong>{q.subject}</strong>
              <span className="row" style={{ gap: 6 }}><PriorityBadge priority={q.priority} /></span>
            </Link>
          ))}
        </aside>
      }
    >
      <MainArea header={header} conversation={conversation} composer={composer} activity={activity} />

      <aside className="stack">
        <div className="card">
          <h3>Properties</h3>
          <form action={updateTicketAction} className="stack" style={{ marginTop: 12 }}>
            <input type="hidden" name="ticket_id" value={id} />
            <label className="field">Status
              <select name="status" defaultValue={t.status}>{Object.keys(STATUS_MAP).map((k) => <option key={k} value={k}>{STATUS_MAP[k].label} ({k})</option>)}</select>
            </label>
            <label className="field">Priority
              <select name="priority" defaultValue={t.priority}>{Object.keys(PRIORITY_MAP).map((k) => <option key={k} value={k}>{PRIORITY_MAP[k].label}</option>)}</select>
            </label>
            <button className="btn secondary sm" type="submit">Save status and priority</button>
          </form>
          <form action={assignTicketAction} className="stack" style={{ marginTop: 16 }}>
            <input type="hidden" name="ticket_id" value={id} />
            <label className="field">Group
              <select name="team_id" defaultValue={t.team_id ?? ''}><option value="">No group</option>{(teams ?? []).map((g: any) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
            </label>
            <label className="field">Agent
              <select name="assignee_id" defaultValue={t.assignee_id ?? ''}><option value="">Unassigned</option>{(agents ?? []).map((a: any) => <option key={a.id} value={a.id}>{a.full_name}</option>)}</select>
            </label>
            <button className="btn secondary sm" type="submit">Assign</button>
          </form>
        </div>

        <div className="card">
          <h3>Ticket details</h3>
          <form action={updateTicketDetailsAction} className="stack" style={{ marginTop: 12 }}>
            <input type="hidden" name="ticket_id" value={id} />
            <IssueFields options={(options ?? []) as IssueOpt[]} defaults={{ issue_type: t.issue_type, sub_issue_type: t.sub_issue_type, sub_sub_issue_type: t.sub_sub_issue_type }} />
            <label className="field">Order ID<input name="order_id" defaultValue={t.order_id ?? ''} /></label>
            <label className="field">Product name (returns)<input name="product_name" defaultValue={t.product_name ?? ''} /></label>
            <label className="field">Warehouse name (return origin)<input name="warehouse_name" defaultValue={t.warehouse_name ?? ''} /></label>
            <label className="field">Message or parameter<input name="parameter_message" defaultValue={t.parameter_message ?? ''} /></label>
            <label className="field">Comment<textarea name="agent_comment" rows={3} defaultValue={t.agent_comment ?? ''} /></label>
            <button className="btn secondary sm" type="submit">Save details</button>
          </form>
        </div>

        <ActivityToggle count={(events ?? []).length} />

        <div className="card">
          <h3>Requester</h3>
          <div className="row" style={{ marginTop: 12 }}><Avatar name={cust?.name} /><div><strong>{cust?.name}</strong></div></div>
          <dl className="kv" style={{ marginTop: 12 }}>
            <dt>Email</dt><dd style={{ wordBreak: 'break-all' }}>{cust?.primary_email ?? '—'}</dd>
            <dt>Phone</dt><dd>{cust?.phone ?? '—'}</dd>
            <dt>Brand</dt><dd>{(t.brand as any)?.name}</dd>
          </dl>
          <Link className="btn ghost sm" href={`/customers/${cust?.id}`} style={{ marginTop: 8 }}>View customer</Link>
        </div>

        <div className="card">
          <h3>SLA timers</h3>
          <div className="stack" style={{ marginTop: 12 }}>
            <div className="row spread"><span>First response</span><SlaBadge state={sla?.first_response_state} due={sla?.first_response_due_at} /></div>
            <div className="row spread"><span>Resolution</span><SlaBadge state={sla?.resolution_state} due={sla?.resolution_due_at} /></div>
          </div>
        </div>

        <div className="card">
          <h3>CSAT</h3>
          {!survey ? <p className="muted" style={{ marginTop: 8 }}>A survey is created when this ticket is resolved.</p> : (
            <div className="stack" style={{ marginTop: 12 }}>
              <div className="row spread"><span>Mapped to</span><strong>{(survey as any).agent?.full_name ?? '—'}</strong></div>
              {(survey as any).status === 'responded'
                ? <div className="row spread"><span>Rating</span><Badge tone={(survey as any).rating >= 4 ? 'success' : (survey as any).rating <= 2 ? 'danger' : 'warn'}>{(survey as any).rating} / 5</Badge></div>
                : <div className="muted">Waiting for the customer. Survey link: <code>/csat/{(survey as any).token}</code></div>}
              {(survey as any).comment && <p className="muted">“{(survey as any).comment}”</p>}
            </div>
          )}
        </div>
      </aside>
    </TicketWorkspace>
  );
}
