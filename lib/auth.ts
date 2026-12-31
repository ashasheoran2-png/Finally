import { cache } from 'react';
import { createClient } from './supabase/server';

/**
 * Signed-in user, profile and roles. Wrapped in React cache(), so layout and page share one lookup.
 * The profile queries run in parallel. Visibility itself is enforced by RLS.
 */
export const getContext = cache(async () => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const [profileRes, memberRes, rolesRes] = await Promise.all([
    supabase.from('profiles').select('id, full_name, email, status, organization_id, job_title, presence, accepts_new_tickets').eq('id', user.id).maybeSingle(),
    supabase.from('organization_members').select('role').eq('profile_id', user.id).maybeSingle(),
    supabase.from('user_brand_roles').select('role, brand_id').eq('profile_id', user.id).eq('is_active', true),
  ]);

  const profile = profileRes.data;
  const orgRole = memberRes.data?.role ?? null;
  const brandRoles = rolesRes.data ?? [];
  const isAdmin = orgRole === 'super_admin' || orgRole === 'organization_admin';
  const isSupervisor = isAdmin || brandRoles.some((r) => r.role === 'brand_admin' || r.role === 'team_lead');
  const roleLabel = isAdmin ? 'Admin' : brandRoles.some((r) => r.role === 'brand_admin') ? 'Brand admin'
    : brandRoles.some((r) => r.role === 'team_lead') ? 'Supervisor' : brandRoles.some((r) => r.role === 'agent') ? 'Agent' : 'Viewer';
  return { supabase, user, profile, orgRole, isAdmin, isSupervisor, brandRoles, roleLabel };
});
