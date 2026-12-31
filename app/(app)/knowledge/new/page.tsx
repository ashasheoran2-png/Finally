import Link from 'next/link';
import { createArticleAction } from '../actions';
import { ArticleForm } from '@/components/ArticleForm';

export default function NewArticlePage() {
  return (
    <>
      <div className="muted" style={{ marginBottom: 8 }}><Link href="/knowledge">Knowledge base</Link> › New article</div>
      <div className="page-head"><div><h1>New article</h1><p className="muted">Write the article here, or upload a .md or .txt file to fill it in.</p></div></div>
      <div className="card">
        <ArticleForm action={createArticleAction} defaults={{ folder: 'General', title: '', body_md: '', status: 'draft' }} submitLabel="Create article" />
      </div>
    </>
  );
}
