'use client';

import { useState } from 'react';

export type IssueOpt = { id: string; label: string; level: number; parent_id: string | null };

/**
 * Issue type -> sub issue type -> sub-sub issue type. Each level appears only when the level above has options.
 * Hidden inputs carry the chosen labels to the server.
 */
export function IssueFields({ options, defaults }: { options: IssueOpt[]; defaults?: { issue_type?: string | null; sub_issue_type?: string | null; sub_sub_issue_type?: string | null } }) {
  const idOf = (label: string | null | undefined, level: number) => options.find((o) => o.label === label && o.level === level)?.id ?? '';
  const [l1, setL1] = useState(idOf(defaults?.issue_type, 1));
  const [l2, setL2] = useState(idOf(defaults?.sub_issue_type, 2));
  const [l3, setL3] = useState(idOf(defaults?.sub_sub_issue_type, 3));

  const level1 = options.filter((o) => o.level === 1);
  const level2 = options.filter((o) => o.level === 2 && o.parent_id === l1);
  const level3 = options.filter((o) => o.level === 3 && o.parent_id === l2);
  const labelOf = (id: string) => options.find((o) => o.id === id)?.label ?? '';

  return (
    <>
      <label className="field">Issue type
        <select value={l1} onChange={(e) => { setL1(e.target.value); setL2(''); setL3(''); }}>
          <option value="">Select an issue type</option>
          {level1.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </label>
      {level2.length > 0 && (
        <label className="field">Sub issue type
          <select value={l2} onChange={(e) => { setL2(e.target.value); setL3(''); }}>
            <option value="">Select a sub issue type</option>
            {level2.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </label>
      )}
      {level3.length > 0 && (
        <label className="field">Sub-sub issue type
          <select value={l3} onChange={(e) => setL3(e.target.value)}>
            <option value="">Select</option>
            {level3.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </label>
      )}
      <input type="hidden" name="issue_type" value={labelOf(l1)} />
      <input type="hidden" name="sub_issue_type" value={level2.length ? labelOf(l2) : ''} />
      <input type="hidden" name="sub_sub_issue_type" value={level3.length ? labelOf(l3) : ''} />
    </>
  );
}
