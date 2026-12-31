import { redirect } from 'next/navigation';
import { getContext } from '@/lib/auth';
import { createTicketAction } from '../../actions';
import { PRIORITY_MAP } from '@/lib/tickets';

async function create(formData: FormData) {
  'use server';
  const id = await createTicketAction(formData);
  redirect(`/tickets/${id}`);
}

export default async function NewTicketPage({ searchParams }: { searchParams: Promise<{ customer?: string }> }) {
  const { customer } = await searchParams;
  const ctx = (await getContext())!;
  const [{ data: brands }, { data: customers }, { data: teams }] = await Promise.all([
    ctx.supabase.from('brands').select('id, name').order('name'),
    ctx.supabase.from('customers').select('id, name, primary_email').order('name').limit(1000),
    ctx.supabase.from('teams').select('id, name').order('name'),
  ]);

  return (
    <>
      <div className="page-head"><div><h1>New ticket</h1><p className="muted">Create a ticket on behalf of a customer. Pick an existing customer, or enter a new one's name and email.</p></div></div>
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

          <label className="field">Existing customer
            <select name="customer_id" defaultValue={customer ?? ''}>
              <option value="">— New customer (enter below) —</option>
              {(customers ?? []).map((c) => <option key={c.id} value={c.id}>{c.name} · {c.primary_email}</option>)}
            </select>
          </label>

          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <label className="field">New customer name<input name="new_name" placeholder="Only if no existing customer is chosen" /></label>
            <label className="field">New customer email<input name="new_email" type="email" placeholder="name@example.com" /></label>
          </div>

          <label className="field">Subject<input name="subject" required placeholder="Short summary of the issue" /></label>
          <label className="field">Group
            <select name="team_id" defaultValue=""><option value="">No group</option>{(teams ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
          </label>
          <label className="field">Description<textarea name="message" rows={6} required placeholder="Describe what happened…" /></label>

          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <a className="btn secondary" href="/inbox">Cancel</a>
            <button className="btn" type="submit">Create ticket</button>
          </div>
        </form>
        <aside className="card">
          <h3>Tips</h3>
          <p className="muted" style={{ marginTop: 8 }}>To add a new customer, leave the first dropdown on "New customer" and fill in the name and email. If that email already exists, the ticket is attached to the existing customer.</p>
        </aside>
      </div>
    </>
  );
}
