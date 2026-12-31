'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from './Icon';
import { signOut } from '@/app/login/actions';
import { initials } from '@/lib/tickets';

const ITEMS = [
  { href: '/dashboard', icon: 'home', label: 'Home' },
  { href: '/inbox', icon: 'ticket', label: 'Tickets' },
  { href: '/notifications', icon: 'bell', label: 'Notifications' },
  { href: '/knowledge', icon: 'book', label: 'Knowledge base' },
  { href: '/customers', icon: 'people', label: 'Customers' },
  { href: '/reports', icon: 'chart', label: 'Reports' },
  { href: '/settings', icon: 'sliders', label: 'Settings' },
];

/** Collapsible side menu. Collapsed shows icons (names appear on hover); expanded shows names. */
export function Sidebar({ name, role }: { name: string | null | undefined; role?: string }) {
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const pathname = usePathname();

  return (
    <aside className={`sidebar${open ? ' open' : ''}`} aria-label="Main navigation">
      <div className="sidebar-top">
        <div className="logo">S</div>
        {open && <strong>Staze Support</strong>}
        <button type="button" className="sidebar-toggle" onClick={() => setOpen(!open)} aria-label={open ? 'Collapse menu' : 'Expand menu'}>
          <Icon name={open ? 'chevron-left' : 'chevron-right'} size={18} />
        </button>
      </div>

      <nav>
        {ITEMS.map((i) => (
          <Link key={i.href} href={i.href} title={i.label} aria-label={i.label} className={`nav-item${pathname.startsWith(i.href) ? ' active' : ''}`}>
            <Icon name={i.icon} />
            {open && <span>{i.label}</span>}
          </Link>
        ))}
      </nav>

      <div className="sidebar-bottom">
        {menu && (
          <div className="profile-menu" role="menu">
            <Link href="/settings/profile" role="menuitem">Profile</Link>
            <form action={signOut}>
              <button type="submit" role="menuitem"><Icon name="logout" size={16} /> Sign out</button>
            </form>
          </div>
        )}
        <button type="button" className="nav-item profile-btn" onClick={() => setMenu(!menu)} title={name ?? 'Profile'} aria-expanded={menu}>
          <span className="avatar">{initials(name)}</span>
          {open && (
            <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2, minWidth: 0 }}>
              <strong style={{ fontSize: 13 }}>{name}</strong>
              <span className="muted">{role}</span>
            </span>
          )}
        </button>
      </div>
    </aside>
  );
}
