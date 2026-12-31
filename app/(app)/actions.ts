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

export async function updateTicketDetailsAction(formData: FormData): Promise<void> {
  const id = String(formData.get('ticket_id'));
  const v = (k: string) => String(formData.get(k) ?? '');
  await rpc('update_ticket_details', {
    p_ticket_id: id,
    p_issue_type: v('issue_type'),
    p_sub_issue_type: v('sub_issue_type'),
    p_sub_sub_issue_type: v('sub_sub_issue_type'),
    p_order_id: v('order_id'),
    p_product_name: v('product_name'),
    p_warehouse_name: v('warehouse_name'),
    p_parameter_message: v('parameter_message'),
    p_agent_comment: v('agent_comment'),
  });
  revalidatePath(`/tickets/${id}`);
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

/** New ticket: requester is typed as an email. Existing customers are matched; new ones are created. */
export async function createTicketAction(formData: FormData): Promise<string> {
  const v = (k: string) => String(formData.get(k) ?? '');
  const { data } = await rpc('create_ticket_full', {
    p_brand_id: v('brand_id'),
    p_email: v('email'),
    p_name: v('name'),
    p_subject: v('subject'),
    p_message: v('message'),
    p_priority: v('priority') || 'normal',
    p_team_id: v('team_id') || null,
    p_issue_type: v('issue_type'),
    p_sub_issue_type: v('sub_issue_type'),
    p_sub_sub_issue_type: v('sub_sub_issue_type'),
    p_order_id: v('order_id'),
    p_product_name: v('product_name'),
    p_warehouse_name: v('warehouse_name'),
    p_parameter_message: v('parameter_message'),
    p_agent_comment: v('agent_comment'),
    p_idempotency_key: crypto.randomUUID(),
  });
  revalidatePath('/inbox');
  revalidatePath('/customers');
  return data as string;
}

type MergeState = { error?: string } | null;

/** Merge: the chosen primary stays open; the others close and their conversations move into it. */
export async function mergeTicketsAction(_prev: MergeState, formData: FormData): Promise<MergeState> {
  const primary = String(formData.get('primary') ?? '');
  const secondary = formData.getAll('secondary').map(String).filter((id) => id && id !== primary);
  if (!primary) return { error: 'Choose the ticket that stays open.' };
  if (secondary.length === 0) return { error: 'Tick at least one other ticket to merge in.' };
  const ctx = await getContext();
  if (!ctx) return { error: 'Your session has ended. Sign in again.' };
  const { error } = await ctx.supabase.rpc('merge_tickets', {
    p_primary_id: primary,
    p_secondary_ids: secondary,
    p_as_notes: formData.get('as_notes') === 'yes',
  });
  if (error) return { error: error.message };
  revalidatePath('/inbox');
  revalidatePath(`/tickets/${primary}`);
  secondary.forEach((id) => revalidatePath(`/tickets/${id}`));
  redirect(`/tickets/${primary}`);
}
