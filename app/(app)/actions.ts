'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getContext } from '@/lib/auth';

async function rpc(fn: string, args: Record<string, unknown>) {
  const ctx = await getContext();
  if (!ctx) throw new Error('Not signed in');
  const { data, error } = await ctx.supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return { data, ctx };
}

export async function updateTicketAction(formData: FormData): Promise<void> {
  const id = String(formData.get('ticket_id'));
  await rpc('update_ticket', {
    p_ticket_id: id,
    p_status: (formData.get('status') as string) || null,
    p_priority: (formData.get('priority') as string) || null,
  });
  revalidatePath(`/tickets/${id}`);
  revalidatePath('/inbox');
}

export async function assignTicketAction(formData: FormData): Promise<void> {
  const id = String(formData.get('ticket_id'));
  await rpc('assign_ticket', {
    p_ticket_id: id,
    p_team_id: (formData.get('team_id') as string) || null,
    p_assignee_id: (formData.get('assignee_id') as string) || null,
    p_reason: (formData.get('reason') as string) || null,
  });
  revalidatePath(`/tickets/${id}`);
  revalidatePath('/inbox');
}

export async function addNoteAction(formData: FormData): Promise<void> {
  const id = String(formData.get('ticket_id'));
  await rpc('add_ticket_note', { p_ticket_id: id, p_body: String(formData.get('body') ?? '') });
  revalidatePath(`/tickets/${id}`);
}

/** Queues a public reply, then sends via the dummy sender until Gmail is connected at go-live. */
export async function sendReplyAction(formData: FormData): Promise<void> {
  const id = String(formData.get('ticket_id'));
  const { data: messageId } = await rpc('queue_reply', { p_ticket_id: id, p_body: String(formData.get('body') ?? '') });
  await rpc('dummy_send_reply', { p_message_id: messageId });
  revalidatePath(`/tickets/${id}`);
  revalidatePath('/inbox');
}

/** Bulk actions from the inbox: assign to me, set status or priority. Each ticket goes through the same RPC. */
export async function bulkTicketAction(formData: FormData): Promise<void> {
  const ids = formData.getAll('ids').map(String);
  const action = String(formData.get('bulk_action'));
  const value = String(formData.get('bulk_value') ?? '');
  if (ids.length === 0) return;
  const ctx = await getContext();
  if (!ctx) throw new Error('Not signed in');
  for (const id of ids) {
    if (action === 'assign_me') await rpc('assign_ticket', { p_ticket_id: id, p_team_id: null, p_assignee_id: ctx.user.id, p_reason: 'bulk assign' });
    if (action === 'status') await rpc('update_ticket', { p_ticket_id: id, p_status: value, p_priority: null });
    if (action === 'priority') await rpc('update_ticket', { p_ticket_id: id, p_status: null, p_priority: value });
  }
  revalidatePath('/inbox');
}

export async function createTicketAction(formData: FormData): Promise<string> {
  const ctx = await getContext();
  if (!ctx) throw new Error('Not signed in');
  if (!ctx.profile?.organization_id) throw new Error('Your account is not linked to an organization yet. Ask an admin.');
  const orgId = ctx.profile.organization_id;

  let customerId = String(formData.get('customer_id') ?? '');
  if (!customerId) {
    // No existing customer chosen: create one from the name and email entered on the form.
    const email = String(formData.get('new_email') ?? '').trim().toLowerCase();
    const name = String(formData.get('new_name') ?? '').trim();
    if (!name || !email) throw new Error('Choose a customer, or enter a name and email for a new one.');
    const { data: existing } = await ctx.supabase.from('customers').select('id').eq('organization_id', orgId).eq('primary_email', email).maybeSingle();
    if (existing) {
      customerId = existing.id;
    } else {
      const { data: created, error: custErr } = await ctx.supabase.from('customers')
        .insert({ organization_id: orgId, name, primary_email: email }).select('id').single();
      if (custErr) throw new Error(custErr.message);
      customerId = created.id;
      await ctx.supabase.from('customer_identifiers').insert({ organization_id: orgId, customer_id: customerId, kind: 'email', value_normalized: email });
    }
  }

  const { data, error } = await ctx.supabase.rpc('create_ticket', {
    p_brand_id: String(formData.get('brand_id')),
    p_customer_id: customerId,
    p_subject: String(formData.get('subject') ?? ''),
    p_message: String(formData.get('message') ?? ''),
    p_priority: String(formData.get('priority') ?? 'normal'),
    p_team_id: (formData.get('team_id') as string) || null,
    p_idempotency_key: crypto.randomUUID(),
  });
  if (error) throw new Error(error.message);
  revalidatePath('/inbox');
  revalidatePath('/customers');
  return data as string;
}

/** Merge: the chosen primary stays open, the other tickets close and their conversations move into it. */
export async function mergeTicketsAction(formData: FormData): Promise<void> {
  const primary = String(formData.get('primary'));
  const secondary = formData.getAll('secondary').map(String).filter((id) => id && id !== primary);
  const asNotes = formData.get('as_notes') === 'yes';
  await rpc('merge_tickets', { p_primary_id: primary, p_secondary_ids: secondary, p_as_notes: asNotes });
  revalidatePath('/inbox');
  revalidatePath(`/tickets/${primary}`);
  secondary.forEach((id) => revalidatePath(`/tickets/${id}`));
  redirect(`/tickets/${primary}`);
}
