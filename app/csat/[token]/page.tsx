import { submitCsatAction } from './actions';

const SCALE = [
  { v: 1, l: 'Very unhappy' }, { v: 2, l: 'Unhappy' }, { v: 3, l: 'Okay' }, { v: 4, l: 'Happy' }, { v: 5, l: 'Very happy' },
];

export default async function CsatPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ done?: string; error?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  const shell = (children: React.ReactNode) => (
    <main style={{ maxWidth: 520, margin: '60px auto', padding: 16 }}>
      <div className="card" style={{ padding: 28 }}>
        <div className="logo" style={{ marginBottom: 16 }}>S</div>
        {children}
      </div>
    </main>
  );

  if (sp.done) {
    return shell(<>
      <h1>Thank you</h1>
      <p className="muted" style={{ marginTop: 8 }}>{sp.done === 'already' ? 'We already have your feedback for this request.' : 'Your feedback helps us serve you better.'}</p>
    </>);
  }

  return shell(<>
    <h1>How was your support experience?</h1>
    <p className="muted" style={{ marginTop: 8, marginBottom: 16 }}>Pick a rating from 1 (worst) to 5 (best).</p>
    {sp.error && <div className="alert danger" style={{ marginBottom: 12 }}>{sp.error}</div>}
    <form action={submitCsatAction} className="stack">
      <input type="hidden" name="token" value={token} />
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        {SCALE.map((s) => (
          <label key={s.v} className="stack" style={{ alignItems: 'center', gap: 6, cursor: 'pointer', flex: 1 }}>
            <input type="radio" name="rating" value={s.v} required style={{ width: 18, minHeight: 18 }} />
            <span style={{ fontSize: 20, fontWeight: 700 }}>{s.v}</span>
            <span className="muted" style={{ textAlign: 'center' }}>{s.l}</span>
          </label>
        ))}
      </div>
      <label className="field">Anything we could do better? (optional)<textarea name="comment" rows={3} /></label>
      <button className="btn lg" type="submit">Send feedback</button>
    </form>
  </>);
}
