'use server';

import { createClient } from '@supabase/supabase-js';
import { redirect } from 'next/navigation';

/** Public: the customer submits a rating through the survey link. Uses only the public submit function. */
export async function submitCsatAction(formData: FormData): Promise<void> {
  const token = String(formData.get('token') ?? '');
  const rating = Number(formData.get('rating'));
  const comment = String(formData.get('comment') ?? '');
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  const { data, error } = await supabase.rpc('submit_csat', { p_token: token, p_rating: rating, p_comment: comment });
  if (error) redirect(`/csat/${token}?error=${encodeURIComponent(error.message)}`);
  redirect(`/csat/${token}?done=${data === 'already_submitted' ? 'already' : 'ok'}`);
}
