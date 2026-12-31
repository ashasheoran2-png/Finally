import { redirect } from 'next/navigation';
import { getContext } from '@/lib/auth';
import { createTicketAction } from '../../actions';
import { PRIORITY_MAP } from '@/lib/tickets';
import { IssueFields, type IssueOpt } from '@/components/IssueFields';

async function create(formData: FormData) {
  'use server';
  const id = await createTicketAction(formData);
  redirect(`/tickets/${id}`);
}

export default async function NewTicketPage() {
  const ctx = (await getContext())!;
  const [{ data: brands }, { data: teams }, { data: options }] = await Promise.all([
    ctx.supabase.from('brands').select('id, name').order('name'),
    ctx.supabase.from('teams').select('id, name').order('name'),
    ctx.supabase.from('issue_options').select('id, label, level, parent_id').order('sort_order'),
  ]);

  return (
    <>
      <div className="page-head"><div><h1>New ticket</h1><p className="muted">Log a ticket on behalf of a customer. Type the requester's email. New emails create a new customer.</p></div></div>
      <div className="grid cols-2">
        <form action={create} className="card stack">
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <label className="field">Brand
              <select name="brand_id" required defaultValue={brands?.[0]?.id}>
                {(brands ?? []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </label>
            <label className="field">Priority
              <select name="priority" defaultValue="normal">
                {Object.keys(PRIORITY_MAP).map((p) => <option key={p} value={p}>{PRIORITY_MAP[p].label}</option>)}
              </select>
            </label>
          </div>

          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <label className="field">Requester email<input name="email" type="email" required placeholder="customer@example.com" /></label>
            <label className="field">Requester name (for a new customer)<input name="name" placeholder="Optional" /></label>
          </div>

          <label className="field">Subject<input name="subject" required placeholder="Short summary of the issue" /></label>

          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <label className="field">Group
              <select name="team_id" defaultValue=""><option value="">No group</option>{(teams ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
            </label>
            <label className="field">Order ID<input name="order_id" placeholder="e.g. SZ104528" /></label>
          </div>

          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
            <IssueFields options={(options ?? []) as IssueOpt[]} />
          </div>

          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <label className="field">Product name (for returns)<input name="product_name" /></label>
            <label className="field">Warehouse name (return origin)<input name="warehouse_name" /></label>
          </div>

          <label className="field">Message or parameter<input name="parameter_message" placeholder="Any simple parameter or field name" /></label>
          <label className="field">Description<textarea name="message" rows={5} required placeholder="Describe what the customer said…" /></label>
          <label className="field">Internal comment (optional)<textarea name="agent_comment" rows={2} /></label>

          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <a className="btn secondary" href="/inbox">Cancel</a>
            <button className="btn" type="submit">Create ticket</button>
          </div>
        </form>
        <aside className="card">
          <h3>How it works</h3>
          <p className="muted" style={{ marginTop: 8 }}>The sub issue type appears after you pick an issue type that has options, and the sub-sub issue type after a sub issue type with options. If the requester email already exists, the ticket is added to that customer. Otherwise a new customer is created.</p>
        </aside>
      </div>
    </>
  );
}
