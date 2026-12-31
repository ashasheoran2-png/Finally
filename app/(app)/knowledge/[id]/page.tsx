import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getContext } from '@/lib/auth';
import { Badge } from '@/components/ui';
import { updateArticleAction } from '../actions';
import { ArticleForm } from '@/components/ArticleForm';

export default async function ArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = (await getContext())!;
  const { data: a } = await ctx.supabase.from('knowledge_articles').select('id, folder, title, body_md, status, updated_at, published_at').eq('id', id).maybeSingle();
  if (!a) notFound();

  return (
    <>
      <div className="muted" style={{ marginBottom: 8 }}><Link href="/knowledge">Knowledge base</Link> › {a.folder} › {a.title}</div>
      <div className="page-head">
        <div className="row">
          <h1>{a.title}</h1>
          {a.status === 'live' ? <Badge tone="success" dot>Live</Badge> : <Badge tone="neutral" dot>Draft</Badge>}
        </div>
        <span className="muted">Last saved {new Date(a.updated_at).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}{a.published_at ? ` · published ${new Date(a.published_at).toLocaleDateString('en-GB')}` : ''}</span>
      </div>
      <div className="grid cols-2">
        <section className="card">
          <ArticleForm id={a.id} action={updateArticleAction} defaults={{ folder: a.folder, title: a.title, body_md: a.body_md, status: a.status }} submitLabel="Save article" />
        </section>
        <aside className="card">
          <h3>Preview</h3>
          <div style={{ marginTop: 12, whiteSpace: 'pre-wrap', lineHeight: '21px' }}>{a.body_md || <span className="muted">Nothing written yet.</span>}</div>
        </aside>
      </div>
    </>
  );
}
