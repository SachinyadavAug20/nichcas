import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { cn } from '../../lib/utils';

const TABS = [
  { to: '/projects', label: 'Projects', end: true },
  { to: '/projects/exports', label: 'Exports' },
  { to: '/projects/presets', label: 'Saved presets' },
  { to: '/settings', label: 'Settings', end: true },
  { to: '/settings/billing', label: 'Billing' },
];

interface AccountShellProps {
  title: string;
  eyebrow?: string;
  description?: string;
  aside?: ReactNode;
  children: ReactNode;
}

export function AccountShell({ title, eyebrow = 'YOUR WORKSPACE', description, aside, children }: AccountShellProps) {
  return (
    <div id="main" className="account-page">
      <div className="container">
        <header className="account-head">
          <div>
            <span className="eyebrow">{eyebrow}</span>
            <h1 className="account-head__title">{title}</h1>
            {description && <p className="account-head__desc">{description}</p>}
          </div>
          {aside && <div className="account-head__aside">{aside}</div>}
        </header>
        <nav className="account-tabs" aria-label="Workspace sections">
          {TABS.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) => cn('account-tab', isActive && 'is-active')}
            >
              {tab.label}
            </NavLink>
          ))}
        </nav>
        <div className="account-body">{children}</div>
      </div>
    </div>
  );
}
