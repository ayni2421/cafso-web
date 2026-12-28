import React from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from './ui';

export type ModuleTab = { key: string; label: string; to: string; roles?: string[] };

// Tab bar for a module. Each tab is a link to its route, so the URL, the
// sidebar and the breadcrumb stay in sync.
export function ModuleTabs({ tabs, activeKey, role }: { tabs: ModuleTab[]; activeKey: string; role?: string }) {
  const visible = tabs.filter((t) => !t.roles || !role || t.roles.includes(role));
  if (visible.length <= 1) return null;
  return (
    <div className="tabs tabs-card" role="tablist" aria-label="Module pages">
      {visible.map((t) => (
        <Link
          key={t.key}
          to={t.to}
          role="tab"
          aria-selected={t.key === activeKey}
          aria-current={t.key === activeKey ? 'page' : undefined}
          className={'tab-link' + (t.key === activeKey ? ' active' : '')}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}

// Honest placeholder for a module page that is not built yet.
export function TabPlaceholder({ title, text, backTo, backLabel }: {
  title: string;
  text: string;
  backTo?: string;
  backLabel?: string;
}) {
  return (
    <div className="panel">
      <EmptyState
        title={title}
        text={text}
        action={backTo ? <Link to={backTo} className="btn btn-outline btn-sm">{backLabel || 'Go to main page'}</Link> : undefined}
      />
    </div>
  );
}
