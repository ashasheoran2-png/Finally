import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon } from './Icon';
import { Sidebar } from './Sidebar';

/** App frame: collapsible side menu on the left, compact header (search, online, new ticket) on the top right. */
export function Shell({ name, role, children }: { name: string | null | undefined; role?: string; children: ReactNode }) {
  return (
    <div className="shell">
      <Sidebar name={name} role={role} />
      <div className="content">
        <header className="topbar">
          <form action="/inbox" method="get" className="topbar-search" role="search">
            <Icon name="search" size={18} />
            <input name="q" placeholder="Search tickets, customers…" aria-label="Search tickets and customers" />
          </form>
          <div className="topbar-actions">
            <span className="online-widget" title="You are online">Online</span>
            <Link href="/tickets/new" className="btn btn-compact" title="Create a new ticket">
              <Icon name="plus" size={16} /> New ticket
            </Link>
          </div>
        </header>
        <main className="main">{children}</main>
      </div>
    </div>
  );
}
