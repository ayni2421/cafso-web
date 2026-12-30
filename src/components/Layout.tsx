import React, { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { roleLabel, timeAgo } from '../lib/format';
import {
  NAV_CONFIG,
  BOTTOM_NAV,
  PLATFORM_NAV,
  NavItem as NavConfigItem,
  NavSection as NavConfigSection,
  ALL_ORG_ROLES,
} from '../lib/navConfig';
import { Breadcrumb } from './Breadcrumb';
import { Icon } from './Icon';

function buildNavSections(role: string, isPlatformAdmin: boolean): NavConfigSection[] {
  // Platform-only administrators have no organization role.
  if (!role) {
    return isPlatformAdmin ? [PLATFORM_NAV] : [];
  }

  // Technicians get a dedicated field workspace instead of the organization dashboard.
  if (role === 'TECHNICIAN') {
    const tech: NavConfigSection[] = [
      {
        title: 'Field Execution',
        items: [
          { key: 'field-workspace', label: 'Field Workspace', to: '/technician', icon: 'dashboard' },
          { key: 'my-jobs', label: 'My Jobs', to: '/work-orders', icon: 'workorders' },
          { key: 'my-parts', label: 'My Part Requests', to: '/technician/parts', icon: 'inventory' },
        ],
      },
      {
        title: 'Assets & Maintenance',
        items: [{ key: 'assets', label: 'All Assets', to: '/assets', icon: 'assets' }],
      },
    ];
    if (isPlatformAdmin) tech.push(PLATFORM_NAV);
    return tech;
  }

  const filtered: NavConfigSection[] = NAV_CONFIG
    .map((section) => ({
      ...section,
      items: section.items
        .filter((item) => !item.roles || item.roles.includes(role))
        .map((item) => ({
          ...item,
          subItems: item.subItems?.filter((sub) => !sub.roles || sub.roles.includes(role)),
        })),
    }))
    .filter((section) => section.items.length > 0);

  if (isPlatformAdmin) filtered.push(PLATFORM_NAV);
  return filtered;
}

interface SidebarNavItemProps {
  item: NavConfigItem;
  isExpanded: boolean;
  onToggle: () => void;
  onClose: () => void;
}

function SidebarNavItem({ item, isExpanded, onToggle, onClose }: SidebarNavItemProps) {
  const location = useLocation();
  const navigate = useNavigate();
  // In the tablet icon-only rail the submenu is hidden, so the icon opens the first page.
  const isTabletRail = () => typeof window !== 'undefined' && window.matchMedia('(min-width: 641px) and (max-width: 1024px)').matches;
  const handleParentClick = () => {
    if (isTabletRail() && item.subItems && item.subItems.length > 0) {
      navigate(item.subItems[0].to);
      onClose();
      return;
    }
    onToggle();
  };

  if (!item.subItems || item.subItems.length === 0) {
    // Plain nav link (no submenu)
    return (
      <NavLink
        to={item.to!}
        end={item.to === '/' || item.to === '/technician' || item.to === '/technician/parts'}
        className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}
        aria-current={location.pathname === item.to ? 'page' : undefined}
        onClick={onClose}
        title={item.label}
      >
        <Icon name={item.icon} size={18} />
        <span>{item.label}</span>
      </NavLink>
    );
  }

  // Expandable item with submenu
  const isActive = item.subItems.some(sub => location.pathname === sub.to || location.pathname.startsWith(sub.to + '/'));

  return (
    <div className={'nav-group' + (isExpanded ? ' expanded' : '') + (isActive ? ' active' : '')}>
      <button
        className={'nav-link nav-parent' + (isActive ? ' active' : '')}
        onClick={handleParentClick}
        aria-expanded={isExpanded}
        title={item.label}
      >
        <Icon name={item.icon} size={18} />
        <span>{item.label}</span>
        <Icon name="chevron" size={14} className={'nav-chevron' + (isExpanded ? ' rotated' : '')} />
      </button>
      {isExpanded && (
        <div className="nav-submenu">
          {item.subItems.map(sub => (
            <NavLink
              key={sub.to}
              to={sub.to}
              end
              className={({ isActive }) => 'nav-sublink' + (isActive ? ' active' : '')}
              aria-current={location.pathname === sub.to ? 'page' : undefined}
              onClick={onClose}
            >
              {sub.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

const QUICK_CREATE_ITEMS = [
  { label: 'New Work Order', to: '/work-orders?new=1', icon: 'workorders', roles: ['ORG_ADMIN','MAINTENANCE_MANAGER','DISPATCHER','SUPERVISOR'] },
  { label: 'Register Asset', to: '/assets?new=1', icon: 'assets', roles: ['ORG_ADMIN','ASSET_MANAGER'] },
  { label: 'New Maintenance Plan', to: '/plans', icon: 'plans', roles: ['ORG_ADMIN','MAINTENANCE_MANAGER','ASSET_MANAGER'] },
  { label: 'New Purchase Request', to: '/procurement/requests?new=1', icon: 'inventory', roles: ['ORG_ADMIN','INVENTORY_MANAGER'] },
  { label: 'Report Fault', to: '/work-orders?new=1', icon: 'alert', roles: ['REQUESTER'] },
];

function QuickCreateMenu({ role, activeOrgId }: { role: string; activeOrgId: string | null }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!activeOrgId) return null;
  const items = QUICK_CREATE_ITEMS.filter(i => i.roles.includes(role));
  if (items.length === 0) return null;

  return (
    <div className="topbar-pop">
      <button className="icon-btn" aria-label="Quick create" onClick={() => setOpen(v => !v)} title="Quick Create">
        <Icon name="plus" size={20} />
      </button>
      {open && (
        <>
          <div className="menu-backdrop" onClick={() => setOpen(false)} />
          <div className="quick-create-menu">
            <div className="quick-create-head">Quick Create</div>
            {items.map(item => (
              <button key={item.to} className="quick-create-item" onClick={() => { setOpen(false); navigate(item.to); }}>
                <Icon name={item.icon} size={16} />
                {item.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function HelpButton() {
  const navigate = useNavigate();
  return (
    <button className="icon-btn" aria-label="Help and support" onClick={() => navigate('/help')} title="Help & Support">
      <Icon name="help" size={20} />
    </button>
  );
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
  const [expandedItem, setExpandedItem] = useState<string | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const searchRef = useRef<HTMLInputElement>(null);

  const toggleExpand = (key: string) => {
    setExpandedItem(prev => prev === key ? null : key);
  };

  const sections = buildNavSections(role, !!user?.isPlatformAdmin);
  const displayRole = user?.isPlatformAdmin && location.pathname === '/platform' ? 'PLATFORM_ADMIN' : role;
  const allLinks = sections.flatMap(s => s.items.flatMap(item => [
    ...(item.to ? [{ label: item.label, to: item.to, icon: item.icon }] : []),
    ...(item.subItems?.map(sub => ({ label: sub.label, to: sub.to, icon: item.icon })) ?? [])
  ]));
  const results = search.trim()
    ? allLinks.filter((l) => l.label.toLowerCase().includes(search.trim().toLowerCase()))
    : [];

  useEffect(() => {
    setDrawerOpen(false);
    setSearch('');
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const path = location.pathname;
    for (const section of NAV_CONFIG) {
      for (const item of section.items) {
        if (item.subItems?.some(sub => path === sub.to || path.startsWith(sub.to + '/'))) {
          setExpandedItem(item.key);
          return;
        }
      }
    }
    // Don't collapse if already expanded — user may have manually expanded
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

  useEffect(() => {
    if (!profileOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setProfileOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [profileOpen]);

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
              <SidebarNavItem
                key={item.key}
                item={item}
                isExpanded={expandedItem === item.key}
                onToggle={() => toggleExpand(item.key)}
                onClose={() => setDrawerOpen(false)}
              />
            ))}
          </div>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-bottom-divider" />
        {BOTTOM_NAV.items.map(item => (
          <NavLink
            key={item.key}
            to={item.to!}
            className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}
            onClick={() => setDrawerOpen(false)}
          >
            <Icon name={item.icon} size={18} />
            <span>{item.label}</span>
          </NavLink>
        ))}
        <button
          className="nav-link"
          onClick={() => { logout(); navigate('/login'); }}
        >
          <Icon name="logout" size={18} />
          <span>Sign Out</span>
        </button>
      </div>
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
            <QuickCreateMenu role={role} activeOrgId={activeOrgId} />
            <HelpButton />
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
                    <button className="profile-menu-item" onClick={() => { setProfileOpen(false); navigate('/profile'); }}>
                      <Icon name="users" size={16} /> My Profile
                    </button>
                    {['TECHNICIAN','DISPATCHER','MAINTENANCE_MANAGER','SUPERVISOR'].includes(role) && (
                      <button className="profile-menu-item" onClick={() => { setProfileOpen(false); navigate('/my-tasks'); }}>
                        <Icon name="workorders" size={16} /> My Tasks
                      </button>
                    )}
                    <button className="profile-menu-item" onClick={() => { setProfileOpen(false); navigate('/settings/account'); }}>
                      <Icon name="admin" size={16} /> Account Settings
                    </button>
                    <button className="profile-menu-item" onClick={() => { setProfileOpen(false); navigate('/settings/security'); }}>
                      <Icon name="shield" size={16} /> Security &amp; Password
                    </button>
                    <button className="profile-menu-item" onClick={() => { setProfileOpen(false); navigate('/settings/sessions'); }}>
                      <Icon name="clock" size={16} /> Active Sessions
                    </button>
                    <div className="profile-menu-divider" />
                    <button className="profile-menu-item danger" onClick={() => { setProfileOpen(false); logout(); navigate('/login'); }}>
                      <Icon name="logout" size={16} /> Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="workspace">
          <Breadcrumb />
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
