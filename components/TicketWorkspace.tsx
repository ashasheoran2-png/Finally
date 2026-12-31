'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';

type Ctx = { open: boolean; setOpen: (v: boolean) => void };
const WorkspaceCtx = createContext<Ctx>({ open: false, setOpen: () => {} });

/** Three-column ticket layout. Shares the activity open/closed state between the button and the main area. */
export function TicketWorkspace({ queue, children }: { queue: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <WorkspaceCtx.Provider value={{ open, setOpen }}>
      <div className="ticket-grid">
        {queue}
        {children}
      </div>
    </WorkspaceCtx.Provider>
  );
}

/** Small button placed above the requester card. */
export function ActivityToggle({ count }: { count: number }) {
  const { open, setOpen } = useContext(WorkspaceCtx);
  return (
    <button type="button" className="btn secondary sm activity-cta" onClick={() => setOpen(!open)} aria-expanded={open}>
      <span>{open ? 'Back to conversation' : 'Activities'}</span>
      <span className="badge b-neutral num">{count}</span>
    </button>
  );
}

/** Shows the conversation, or the full activity log with a close button. */
export function MainArea({ header, conversation, composer, activity }: { header: ReactNode; conversation: ReactNode; composer: ReactNode; activity: ReactNode }) {
  const { open, setOpen } = useContext(WorkspaceCtx);
  if (open) {
    return (
      <section style={{ minWidth: 0 }}>
        {header}
        <div className="activity-panel">
          <div className="row spread" style={{ marginBottom: 12 }}>
            <h3>Activities</h3>
            <button type="button" className="btn ghost sm" onClick={() => setOpen(false)} aria-label="Close activities">Close ✕</button>
          </div>
          {activity}
        </div>
      </section>
    );
  }
  return (
    <section style={{ minWidth: 0 }}>
      {header}
      {conversation}
      {composer}
    </section>
  );
}
