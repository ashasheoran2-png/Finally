'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getContext } from '@/lib/auth';

function parse(fd: FormData) {
  return {
    folder: String(fd.get('folder') ?? '').trim() || 'General',
    title: String(fd.get('title') ?? '').trim(),
    body_md: String(fd.get('body_md') ?? ''),
    status: fd.get('status') === 'live' ? 'live' : 'draft',
  };
}

export async function createArticleAction(fd: FormData): Promise<void> {
  const ctx = await getContext();
  if (!ctx || !ctx.profile?.organization_id) throw new Error('Not signed in, or your account is not linked to an organization');
  const v = parse(fd);
  if (!v.title) throw new Error('Title is required');
  const { data, error } = await ctx.supabase.from('knowledge_articles').insert({
    ...v,
    organization_id: ctx.profile.organization_id,
    author_id: ctx.user.id,
    published_at: v.status === 'live' ? new Date().toISOString() : null,
  }).select('id').single();
  if (error) throw new Error(error.message);
  revalidatePath('/knowledge');
  redirect(`/knowledge/${data.id}`);
}

export async function updateArticleAction(fd: FormData): Promise<void> {
  const ctx = await getContext();
  if (!ctx) throw new Error('Not signed in');
  const id = String(fd.get('id'));
  const v = parse(fd);
  if (!v.title) throw new Error('Title is required');
  const { data: current } = await ctx.supabase.from('knowledge_articles').select('published_at').eq('id', id).maybeSingle();
  const { error } = await ctx.supabase.from('knowledge_articles').update({
    ...v,
    published_at: v.status === 'live' ? (current?.published_at ?? new Date().toISOString()) : null,
  }).eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/knowledge');
  revalidatePath(`/knowledge/${id}`);
  redirect(`/knowledge/${id}`);
}
