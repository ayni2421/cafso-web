import React, { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { roleLabel, timeAgo } from '../lib/format';
import { Icon } from './Icon';

type NavItem = { label: string; to: string; icon: string; roles?: string[] };
type NavSection = { title?: string; items: NavItem[] };

const ALL_ROLES = ['ORG_ADMIN', 'ASSET_MANAGER', 'MAINTENANCE_MANAGER', 'DISPATCHER', 'TECHNICIAN', 'INVENTORY_MANAGER', 'CONTRACT_MANAGER', 'SUPERVISOR', 'REQUESTER'];
const CONTRACT_ROLES = ['ORG_ADMIN', 'CONTRACT_MANAGER', 'SUPERVISOR', 'MAINTENANCE_MANAGER', 'ASSET_MANAGER'];

function navSections(role: string, isPlatformAdmin: boolean): NavSection[] {
  // Platform-only administrators have no organization role.
  if (!role) {
    return isPlatformAdmin ? [{ title: 'Platform', items: [{ label: 'Platform Dashboard', to: '/platform', icon: 'platform' }] }] : [];
  }

  const platformSection: NavSection = {
    title: 'Platform',
    items: [{ label: 'Platform Dashboard', to: '/platform', icon: 'platform' }],
  };

  // Technicians get a dedicated field workspace instead of the organization dashboard.
  if (role === 'TECHNICIAN') {
    const tech: NavSection[] = [
      {
        title: 'Field Execution',
        items: [
          { label: 'Field Workspace', to: '/technician', icon: 'dashboard' },
          { label: 'My Jobs', to: '/work-orders', icon: 'workorders' },
          { label: 'My Part Requests', to: '/technician/parts', icon: 'inventory' },
        ],
      },
      { title: 'Assets & Maintenance', items: [{ label: 'All Assets', to: '/assets', icon: 'assets' }] },
    ];
    if (isPlatformAdmin) tech.push(platformSection);
    return tech;
  }

  const workLabel = role === 'REQUESTER' ? 'My Requests' : 'Work Orders';
  const sections: NavSection[] = [
    { items: [{ label: 'Organization Dashboard', to: '/', icon: 'dashboard' }] },
    {
      title: 'Assets & Maintenance',
      items: [
        { label: 'All Assets', to: '/assets', icon: 'assets', roles: ALL_ROLES },
        { label: 'Maintenance Plans', to: '/plans', icon: 'plans', roles: ['ORG_ADMIN', 'ASSET_MANAGER', 'MAINTENANCE_MANAGER'] },
      ],
    },
    {
      title: 'Work Orders & Dispatch',
      items: [{ label: workLabel, to: '/work-orders', icon: 'workorders', roles: ALL_ROLES }],
    },
    {
      title: 'Contracts & SLA',
      items: [{ label: 'Contracts & SLA', to: '/contracts', icon: 'contracts', roles: CONTRACT_ROLES }],
    },
    {
      title: 'Inventory & Procurement',
      items: [{ label: 'Stock & Requisitions', to: '/inventory', icon: 'inventory', roles: ['ORG_ADMIN', 'INVENTORY_MANAGER'] }],
    },
    {
      title: 'Reports & Analytics',
      items: [{ label: 'Reports & Analytics', to: '/reports', icon: 'reports', roles: ['ORG_ADMIN', 'SUPERVISOR', 'MAINTENANCE_MANAGER', 'DISPATCHER'] }],
    },
    {
      title: 'Identity & Access',
      items: [{ label: 'Organization Admin', to: '/admin', icon: 'admin', roles: ['ORG_ADMIN'] }],
    },
  ];
  const filtered = sections
    .map((s) => ({ ...s, items: s.items.filter((i) => !i.roles || i.roles.includes(role)) }))
    .filter((s) => s.items.length > 0);
  if (isPlatformAdmin) filtered.push(platformSection);
  return filtered;
}

function Logo({ compact }: { compact?: boolean }) {
  return (
    <div className="brand">
      <div className="brand-mark">
        <svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true">
          <circle cx="16" cy="16" r="15" fill="rgba(255,255,255,.08)" />
          <path d="M16 5l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8L16 5z" fill="#38bdf8" />
          <path d="M9 24c2.2 1.6 4.6 2.4 7 2.4s4.8-.8 7-2.4" stroke="#22c55e" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      </div>
      {!compact && (
        <div>
          <div className="brand-name">CAFSO</div>
          <div className="brand-sub">Asset &amp; Field Service Operations</div>
        </div>
      )}
    </div>
  );
}

function NotificationBell() {
  const [data, setData] = useState<{ unread: number; items: any[] }>({ unread: 0, items: [] });
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const load = async () => {
    try {
      const res = await api('/api/v1/notifications?limit=20');
      setData(res.data);
    } catch { /* keep previous */ }
  };

  useEffect(() => {
    load();
    const id = setInterval(load, 30000);
    return () => clearInterval(id);
  }, []);

  const openItem = async (n: any) => {
    if (!n.read) {
      try { await api('/api/v1/notifications/' + n.id + '/read', { method: 'POST' }); } catch { /* ignore */ }
      setData((d) => ({ unread: Math.max(0, d.unread - 1), items: d.items.map((i) => i.id === n.id ? { ...i, read: true } : i) }));
    }
    setOpen(false);
    if (n.link) navigate(n.link);
  };

  const markAll = async () => {
    try {
      await api('/api/v1/notifications/read-all', { method: 'POST' });
      setData((d) => ({ unread: 0, items: d.items.map((i) => ({ ...i, read: true })) }));
    } catch { /* ignore */ }
  };

  return (
    <div className="topbar-pop">
      <button className="icon-btn bell-btn" aria-label={'Notifications' + (data.unread ? ', ' + data.unread + ' unread' : '')} onClick={() => setOpen((v) => !v)}>
        <Icon name="bell" size={20} />
        {data.unread > 0 && <span className="bell-count">{data.unread > 99 ? '99+' : data.unread}</span>}
      </button>
      {open && (
        <>
          <div className="menu-backdrop" onClick={() => setOpen(false)} />
          <div className="notif-panel">
            <div className="notif-head">
              <strong>Notifications</strong>
              {data.unread > 0 && <button className="link-btn" onClick={markAll}>Mark all read</button>}
            </div>
            <div className="notif-list">
              {data.items.length === 0 && <div className="notif-empty">No notifications yet.</div>}
              {data.items.map((n) => (
                <button key={n.id} className={'notif-item' + (n.read ? '' : ' unread')} onClick={() => openItem(n)}>
                  <span className="notif-dot" />
                  <span className="notif-text">
                    <strong>{n.title}</strong>
                    <span>{n.message}</span>
                    <small>{timeAgo(n.createdAt)}</small>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function Layout() {
  const { user, activeMembership, activeOrgId, organization, role, switchOrg, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const searchRef = useRef<HTMLInputElement>(null);

  const sections = navSections(role, !!user?.isPlatformAdmin);
  const displayRole = user?.isPlatformAdmin && location.pathname === '/platform' ? 'PLATFORM_ADMIN' : role;
  const allLinks = sections.flatMap((s) => s.items);
  const results = search.trim()
    ? allLinks.filter((l) => l.label.toLowerCase().includes(search.trim().toLowerCase()))
    : [];

  useEffect(() => {
    setDrawerOpen(false);
    setSearch('');
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const usable = (user?.memberships || []).filter((m) => !['SUSPENDED', 'REJECTED'].includes(m.orgStatus));
  const initials = (user?.fullName || 'U').split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

  const sidebar = (
    <aside className="sidebar">
      <div className="sidebar-brand"><Logo /></div>
      <nav className="sidebar-nav" aria-label="Main navigation">
        {sections.map((section, idx) => (
          <div className="nav-section" key={idx}>
            {section.title && <div className="nav-title">{section.title}</div>}
            {section.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/' || item.to === '/technician' || item.to === '/technician/parts'}
                className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}
              >
                <Icon name={item.icon} size={18} />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="sidebar-footer">
        <div className="sidebar-org">
          <Icon name={activeOrgId ? 'building' : 'platform'} size={18} />
          <div>
            <strong>{organization?.name || activeMembership?.orgName || (user?.isPlatformAdmin ? 'CAFSO Platform' : 'Organization')}</strong>
            <span>{activeOrgId ? (organization?.industry || organization?.country || 'Company workspace') : 'Platform administration'}</span>
          </div>
        </div>
      </div>
    </aside>
  );

  return (
    <div className="app-shell">
      {drawerOpen && (
        <div className="drawer-overlay" onClick={() => setDrawerOpen(false)}>
          <div className="drawer" onClick={(e) => e.stopPropagation()}>{sidebar}</div>
        </div>
      )}
      <div className="desktop-sidebar">{sidebar}</div>

      <div className="app-main">
        <header className="topbar">
          <button className="icon-btn mobile-menu" aria-label="Open navigation" onClick={() => setDrawerOpen(true)}>
            <Icon name="menu" size={22} />
          </button>
          <div className="topbar-search">
            <Icon name="search" size={17} />
            <input
              ref={searchRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search modules... (Ctrl + K)"
              aria-label="Search modules"
            />
            {search && (
              <div className="search-results">
                {results.length === 0 && <div className="search-empty">No matching module.</div>}
                {results.map((r) => (
                  <button key={r.to} onClick={() => { navigate(r.to); setSearch(''); }}>
                    <Icon name={r.icon} size={16} /> {r.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="topbar-right">
            {usable.length > 1 ? (
              <label className="org-switch">
                <Icon name="building" size={16} />
                <select value={activeOrgId || ''} onChange={(e) => switchOrg(e.target.value)} aria-label="Current organization">
                  {usable.map((m) => <option key={m.orgId} value={m.orgId}>{m.orgName}</option>)}
                </select>
              </label>
            ) : activeOrgId ? (
              <div className="org-pill hide-sm">
                <Icon name="building" size={15} />
                <span>{organization?.name || activeMembership?.orgName || 'Organization'}</span>
              </div>
            ) : (
              <div className="org-pill hide-sm">
                <Icon name="platform" size={15} />
                <span>Platform Administration</span>
              </div>
            )}
            {activeOrgId && <NotificationBell />}
            <div className="topbar-pop profile-wrap">
              <button className="profile-btn" onClick={() => setProfileOpen((v) => !v)} aria-label="User menu">
                <span className="avatar">{initials}</span>
                <span className="profile-meta hide-sm">
                  <strong>{user?.fullName}</strong>
                  <small>{roleLabel(displayRole || (user?.isPlatformAdmin ? 'PLATFORM_ADMIN' : ''))}</small>
                </span>
                <Icon name="chevron" size={15} className="hide-sm" />
              </button>
              {profileOpen && (
                <>
                  <div className="menu-backdrop" onClick={() => setProfileOpen(false)} />
                  <div className="profile-menu">
                    <div className="profile-menu-head">
                      <strong>{user?.fullName}</strong>
                      <span>{user?.email}</span>
                      <span className="role-chip">{roleLabel(displayRole || (user?.isPlatformAdmin ? 'PLATFORM_ADMIN' : ''))}</span>
                    </div>
                    <button onClick={() => { setProfileOpen(false); logout(); navigate('/login'); }}>
                      <Icon name="logout" size={16} /> Sign out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="workspace">
          <Outlet />
        </main>
        <footer className="app-footer">
          <span>© {new Date().getFullYear()} CAFSO. Company Asset &amp; Field Service Operations.</span>
          <span className="hide-sm">{dateLabel}</span>
        </footer>
      </div>
    </div>
  );
}
