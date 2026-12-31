import { getContext } from '@/lib/auth';
import { setThemeAction, updateProfileAction } from '../actions';
import { Avatar, Badge } from '@/components/ui';
import { cookies } from 'next/headers';

const PRESENCE = [
  { value: 'online', label: 'Online', tone: 'success' },
  { value: 'busy', label: 'Busy', tone: 'warn' },
  { value: 'away', label: 'Away', tone: 'hold' },
  { value: 'offline', label: 'Offline', tone: 'neutral' },
];

export default async function ProfilePage() {
  const ctx = (await getContext())!;
  const p = ctx.profile as any;
  const theme = (await cookies()).get('theme')?.value ?? 'auto';
  return (
    <>
      <div className="page-head"><div><h1>Personal settings</h1><p className="muted">Your profile, availability and appearance</p></div></div>
      <div className="grid cols-2">
        <section className="card">
          <h3>Profile</h3>
          <div className="row" style={{ marginTop: 12 }}>
            <Avatar name={p?.full_name ?? ctx.user.email} />
            <div>
              <strong>{p?.full_name ?? 'No name yet'}</strong>
              <div className="muted">{p?.job_title ?? 'No job title yet'}</div>
              <div style={{ marginTop: 4 }}><Badge tone={ctx.isAdmin ? 'success' : 'info'}>{ctx.roleLabel}</Badge></div>
            </div>
          </div>
          <form action={updateProfileAction} className="stack" style={{ marginTop: 16 }}>
            <label className="field">Full name<input name="full_name" defaultValue={p?.full_name ?? ''} required /></label>
            <label className="field">Job title (designation)<input name="job_title" defaultValue={p?.job_title ?? ''} placeholder="e.g. Customer Support Manager" /></label>
            <label className="field">Status shown to teammates
              <select name="presence" defaultValue={p?.presence ?? 'online'}>
                {PRESENCE.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </label>
            <label className="row" style={{ flexWrap: 'nowrap' }}>
              <input type="checkbox" name="accepts_new_tickets" defaultChecked={p?.accepts_new_tickets ?? true} style={{ width: 16, minHeight: 16 }} />
              <span>Accept new tickets (round-robin assignment includes me while this is on)</span>
            </label>
            <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" type="submit">Save changes</button></div>
          </form>
          <dl className="kv" style={{ marginTop: 16 }}>
            <dt>Work email</dt><dd>{ctx.user.email}</dd>
            <dt>Account</dt><dd>{p?.status ?? '—'}</dd>
          </dl>
        </section>
        <section className="card">
          <h3>Appearance</h3>
          <p className="muted" style={{ marginTop: 6 }}>Light and dark use the same colours. Auto follows your device.</p>
          <div className="row" style={{ marginTop: 12 }}>
            {(['light', 'dark', 'auto'] as const).map((t) => (
              <form key={t} action={setThemeAction}>
                <input type="hidden" name="theme" value={t} />
                <button type="submit" className={`chip${theme === t ? ' active' : ''}`}>{t[0].toUpperCase() + t.slice(1)}</button>
              </form>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
