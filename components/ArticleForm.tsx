'use client';

import { useState, type ChangeEvent } from 'react';

type Props = {
  action: (formData: FormData) => Promise<void>;
  id?: string;
  defaults: { folder: string; title: string; body_md: string; status: string };
  submitLabel: string;
};

/** Create or edit an article. Text files (.md, .txt) can be uploaded and loaded into the editor. */
export function ArticleForm({ action, id, defaults, submitLabel }: Props) {
  const [title, setTitle] = useState(defaults.title);
  const [body, setBody] = useState(defaults.body_md);
  const [note, setNote] = useState('');

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/\.(md|txt|markdown)$/i.test(file.name)) {
      setNote('Only .md or .txt files can be uploaded here. For Word or PDF, copy the text and paste it below.');
      return;
    }
    if (file.size > 500_000) {
      setNote('That file is larger than 500 KB. Split it into smaller articles.');
      return;
    }
    const text = await file.text();
    setBody(text);
    if (!title.trim()) setTitle(file.name.replace(/\.(md|txt|markdown)$/i, '').replace(/[-_]+/g, ' '));
    setNote(`Loaded ${file.name}. Review the text, then save.`);
  }

  return (
    <form action={action} className="stack">
      {id && <input type="hidden" name="id" value={id} />}
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <label className="field">Folder<input name="folder" defaultValue={defaults.folder} required /></label>
        <label className="field">Status
          <select name="status" defaultValue={defaults.status}>
            <option value="draft">Draft (not visible to customers)</option>
            <option value="live">Live (published)</option>
          </select>
        </label>
      </div>
      <label className="field">Title<input name="title" value={title} onChange={(e) => setTitle(e.target.value)} required /></label>
      <div className="row">
        <label className="btn secondary sm" style={{ cursor: 'pointer' }}>
          Upload .md or .txt
          <input type="file" accept=".md,.txt,.markdown,text/plain,text/markdown" onChange={onFile} style={{ display: 'none' }} />
        </label>
        <span className="muted">{note}</span>
      </div>
      <label className="field">Article text (Markdown)
        <textarea name="body_md" rows={14} value={body} onChange={(e) => setBody(e.target.value)} />
      </label>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button className="btn" type="submit">{submitLabel}</button>
      </div>
    </form>
  );
}
