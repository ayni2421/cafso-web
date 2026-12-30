import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Alert, Badge, EmptyState, Loading, Modal, Toast } from '../components/ui';
import { Icon } from '../components/Icon';
import { formatDate, formatDateTime, roleLabel, titleCase } from '../lib/format';

const ROLES = ['ORG_ADMIN', 'ASSET_MANAGER', 'MAINTENANCE_MANAGER', 'DISPATCHER', 'TECHNICIAN', 'INVENTORY_MANAGER', 'SUPERVISOR', 'REQUESTER'];
const INVITABLE = ROLES.filter((r) => r !== 'ORG_ADMIN');
type Tab = 'members' | 'invitations' | 'roles' | 'departments' | 'audit' | 'organization' | 'locations' | 'integrations';
const ADMIN_INITIAL_TAB: Record<string, Tab> = {
  users: 'members',
  roles: 'roles',
  departments: 'departments',
  settings: 'organization',
  locations: 'locations',
  audit: 'audit',
  integrations: 'integrations',
};

export default function Admin({ initialTab }: { initialTab?: string } = {}) {
  const { user, activeOrgId, organization, refreshUser, reloadOrganization } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>(() => (initialTab && ADMIN_INITIAL_TAB[initialTab]) || 'members');
  const [members, setMembers] = useState<any[]>([]);
  const [invitations, setInvitations] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState('');

  async function load() {
    setLoading(true); setError('');
    try {
      const base = '/api/v1/organizations/' + activeOrgId;
      const [m, i, l] = await Promise.all([api(base + '/members'), api(base + '/invitations'), api(base + '/audit-logs?limit=100')]);
      setMembers(m.data); setInvitations(i.data); setLogs(l.data);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, [activeOrgId]);

  // The sidebar can change the Admin sub-route without a full page load.
  useEffect(() => {
    setTab((initialTab && ADMIN_INITIAL_TAB[initialTab]) || 'members');
  }, [initialTab]);

  async function changeRole(member: any, role: string) {
    setBusy('member:' + member.id); setError('');
    try {
      await api('/api/v1/organizations/' + activeOrgId + '/members/' + member.id, { method: 'PATCH', body: { role } });
      setMembers((list) => list.map((m) => m.id === member.id ? { ...m, role } : m));
      setToast(member.fullName + ' is now ' + roleLabel(role) + '.');
      if (member.id === user?.id) await refreshUser();
    } catch (err: any) { setError(err.message); }
    setBusy('');
  }

  async function removeMember(member: any) {
    if (!window.confirm('Remove ' + member.fullName + ' from this organization?')) return;
    setBusy('member:' + member.id); setError('');
    try {
      await api('/api/v1/organizations/' + activeOrgId + '/members/' + member.id, { method: 'DELETE' });
      setMembers((list) => list.filter((m) => m.id !== member.id));
      setToast(member.fullName + ' was removed from the organization.');
    } catch (err: any) { setError(err.message); }
    setBusy('');
  }

  async function revokeInvite(inv: any) {
    if (!window.confirm('Revoke the invitation for ' + inv.email + '?')) return;
    setBusy('invite:' + inv.id); setError('');
    try {
      await api('/api/v1/organizations/' + activeOrgId + '/invitations/' + inv.id, { method: 'DELETE' });
      setInvitations((list) => list.map((i) => i.id === inv.id ? { ...i, status: 'REVOKED' } : i));
      setToast('Invitation revoked.');
    } catch (err: any) { setError(err.message); }
    setBusy('');
  }

  const tabs: { key: Tab; label: string; icon: string }[] = [
    { key: 'members', label: 'Users & Employees', icon: 'users' },
    { key: 'invitations', label: 'Invitations', icon: 'file' },
    { key: 'roles', label: 'Roles & Permissions', icon: 'shield' },
    { key: 'departments', label: 'Departments & Teams', icon: 'users' },
    { key: 'organization', label: 'Company Settings', icon: 'building' },
    { key: 'locations', label: 'Locations & Branches', icon: 'building' },
    { key: 'audit', label: 'Audit Logs', icon: 'shield' },
    { key: 'integrations', label: 'Integrations', icon: 'settings' },
  ];

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Organization Admin</h1><p>Manage employees, invitations, audit trails and company settings.</p></div>
        <div className="page-head-actions"><button className="btn btn-outline btn-sm" onClick={load}><Icon name="refresh" size={15} /> Refresh</button></div>
      </div>
      {error && <Alert kind="error" onClose={() => setError('')}>{error}</Alert>}
      <Toast message={toast} onClose={() => setToast('')} />

      <div className="tabs tabs-card">
        {tabs.map((t) => <button key={t.key} className={tab === t.key ? 'active' : ''} onClick={() => setTab(t.key)}><Icon name={t.icon} size={16} /> {t.label}</button>)}
      </div>

      {tab === 'members' && (
        <div className="panel">
          <div className="panel-head"><div><h3>Members ({members.length})</h3><p>Change roles or remove access. Changes apply immediately.</p></div></div>
          {loading ? <Loading /> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Name</th><th>Email</th><th>Role</th><th className="hide-sm">Joined</th><th></th></tr></thead>
                <tbody>
                  {members.map((m) => (
                    <tr key={m.id}>
                      <td><strong>{m.fullName}</strong>{m.id === user?.id && <span className="you-chip">You</span>}</td>
                      <td>{m.email}</td>
                      <td>
                        <select className="role-sel" value={m.role} disabled={m.id === user?.id || busy === 'member:' + m.id} onChange={(e) => changeRole(m, e.target.value)} aria-label={'Role for ' + m.fullName}>
                          {ROLES.map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}
                        </select>
                      </td>
                      <td className="hide-sm">{formatDate(m.joinedAt)}</td>
                      <td>{m.id !== user?.id && <button className="btn btn-outline btn-xs text-danger" disabled={busy === 'member:' + m.id} onClick={() => removeMember(m)}>Remove</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'invitations' && (
        <InvitationsTab invitations={invitations} busy={busy} onCreated={(inv) => setInvitations((list) => [inv, ...list])} onRevoke={revokeInvite} onToast={setToast} />
      )}

      {tab === 'audit' && (
        <div className="panel">
          <div className="panel-head"><div><h3>Audit Logs</h3><p>Security and business events in your organization.</p></div></div>
          {loading ? <Loading /> : logs.length === 0 ? <EmptyState title="No audit logs yet" /> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Action</th><th>Actor</th><th className="hide-sm">Entity</th><th className="hide-sm">Details</th><th>Time</th></tr></thead>
                <tbody>
                  {logs.map((l) => (
                    <tr key={l.id}>
                      <td><strong className="mono small">{l.action}</strong></td>
                      <td>{l.actorEmail || 'System'}</td>
                      <td className="hide-sm">{titleCase(l.entityType)}</td>
                      <td className="hide-sm small muted">{l.metadata && Object.keys(l.metadata).length ? JSON.stringify(l.metadata) : '—'}</td>
                      <td className="small">{formatDateTime(l.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'organization' && (
        <OrganizationTab key={organization?.id || 'org'} organization={organization} activeOrgId={activeOrgId} onSaved={async () => { await reloadOrganization(); await refreshUser(); setToast('Organization settings saved.'); }} />
      )}

      {tab === 'roles' && <RolesTab />}
      {tab === 'departments' && <DepartmentsTab members={members} onToast={setToast} />}
      {tab === 'locations' && <LocationsTab onNavigate={navigate} />}
      {tab === 'integrations' && <IntegrationsTab onToast={setToast} />}
    </div>
  );
}

function InvitationsTab({ invitations, busy, onCreated, onRevoke, onToast }: {
  invitations: any[];
  busy: string;
  onCreated: (inv: any) => void;
  onRevoke: (inv: any) => void;
  onToast: (msg: string) => void;
}) {
  const { activeOrgId } = useAuth();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('TECHNICIAN');
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [lastInvite, setLastInvite] = useState<{ email: string; url: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setCreating(true);
    try {
      const res = await api('/api/v1/organizations/' + activeOrgId + '/invitations', { method: 'POST', body: { email, role } });
      const inv = res.data.invitation;
      onCreated(inv);
      setLastInvite({ email: inv.email, url: res.data.inviteUrl });
      setEmail('');
      onToast('Invitation created and email queued for ' + inv.email + '.');
    } catch (err: any) { setError(err.message); }
    setCreating(false);
  }

  return (
    <>
      <div className="panel" style={{ marginBottom: 18 }}>
        <div className="panel-head"><div><h3>Invite Employee</h3><p>They receive an email with a single-use link to join the organization.</p></div></div>
        {error && <Alert kind="error">{error}</Alert>}
        {lastInvite && (
          <Alert kind="success" onClose={() => setLastInvite(null)}>
            Invitation for <strong>{lastInvite.email}</strong> created. Share this link if the email does not arrive:
            <div className="copy-row">
              <code>{lastInvite.url}</code>
              <button className="btn btn-outline btn-xs" onClick={() => { navigator.clipboard?.writeText(lastInvite.url); onToast('Invite link copied.'); }}>Copy link</button>
            </div>
          </Alert>
        )}
        <form className="inline-form" onSubmit={submit}>
          <label className="field"><span>Email address</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="employee@company.com" required /></label>
          <label className="field"><span>Role</span><select value={role} onChange={(e) => setRole(e.target.value)}>{INVITABLE.map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}</select></label>
          <button type="submit" className="btn btn-primary btn-sm" disabled={creating}>{creating ? 'Sending...' : 'Send Invitation'}</button>
        </form>
      </div>
      <div className="panel">
        <div className="panel-head"><div><h3>Invitations ({invitations.length})</h3><p>Pending and past invitations</p></div></div>
        {invitations.length === 0 ? <EmptyState title="No invitations yet" text="Invite your team to start using CAFSO." /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Email</th><th>Role</th><th>Status</th><th className="hide-sm">Expires</th><th></th></tr></thead>
              <tbody>
                {invitations.map((inv) => (
                  <tr key={inv.id}>
                    <td><strong>{inv.email}</strong></td>
                    <td>{roleLabel(inv.role)}</td>
                    <td><Badge value={inv.status} /></td>
                    <td className="hide-sm">{formatDate(inv.expiresAt)}</td>
                    <td>{inv.status === 'PENDING' && <button className="btn btn-outline btn-xs" disabled={busy === 'invite:' + inv.id} onClick={() => onRevoke(inv)}>Revoke</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

function OrganizationTab({ organization, activeOrgId, onSaved }: { organization: any; activeOrgId: string | null; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState({
    name: organization?.name || '', industry: organization?.industry || '', country: organization?.country || '',
    timezone: organization?.timezone || '', phone: organization?.phone || '', website: organization?.website || '',
    address: organization?.address || '', employeeCount: organization?.employeeCount || '', businessRegNumber: organization?.businessRegNumber || '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      await api('/api/v1/organizations/' + activeOrgId, { method: 'PATCH', body: form });
      await onSaved();
    } catch (err: any) { setError(err.message); }
    setBusy(false);
  }

  return (
    <div className="panel">
      <div className="panel-head"><div><h3>Company Profile</h3><p>Organization details shown to your team and on reports.</p><div style={{ marginTop: 6 }}>{organization?.status && <Badge value={organization.status} />} <span className="muted small">Slug: {organization?.slug}</span></div></div></div>
      {error && <Alert kind="error">{error}</Alert>}
      <form className="form-stack" onSubmit={submit}>
        <div className="form-grid-2">
          <label className="field"><span>Organization name <span className="req">*</span></span><input value={form.name} onChange={(e) => set('name', e.target.value)} required minLength={2} /></label>
          <label className="field"><span>Industry</span><input value={form.industry} onChange={(e) => set('industry', e.target.value)} placeholder="Manufacturing" /></label>
        </div>
        <div className="form-grid-3">
          <label className="field"><span>Country</span><input value={form.country} onChange={(e) => set('country', e.target.value)} placeholder="Ethiopia" /></label>
          <label className="field"><span>Timezone</span><input value={form.timezone} onChange={(e) => set('timezone', e.target.value)} placeholder="Africa/Addis_Ababa" /></label>
          <label className="field"><span>Employee count</span><input value={form.employeeCount} onChange={(e) => set('employeeCount', e.target.value)} placeholder="120" /></label>
        </div>
        <div className="form-grid-2">
          <label className="field"><span>Phone</span><input value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+251 ..." /></label>
          <label className="field"><span>Website</span><input value={form.website} onChange={(e) => set('website', e.target.value)} placeholder="https://company.com" /></label>
        </div>
        <label className="field"><span>Address</span><input value={form.address} onChange={(e) => set('address', e.target.value)} placeholder="Addis Ababa, Ethiopia" /></label>
        <label className="field"><span>Business registration number</span><input value={form.businessRegNumber} onChange={(e) => set('businessRegNumber', e.target.value)} /></label>
        <div><button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save Settings'}</button></div>
      </form>
    </div>
  );
}
function RolesTab() {
  const ROLE_REFERENCE = [
    { key: 'ORG_ADMIN', label: 'Organization Admin', description: 'Full access to all modules and settings.' },
    { key: 'ASSET_MANAGER', label: 'Asset Manager', description: 'Manage assets, categories, locations and lifecycle.' },
    { key: 'MAINTENANCE_MANAGER', label: 'Maintenance Manager', description: 'Manage maintenance plans, work orders and dispatch.' },
    { key: 'DISPATCHER', label: 'Dispatcher', description: 'Assign and dispatch work orders to technicians.' },
    { key: 'TECHNICIAN', label: 'Technician', description: 'Execute assigned work orders in the field.' },
    { key: 'INVENTORY_MANAGER', label: 'Inventory Manager', description: 'Manage stock items, requisitions and reorder.' },
    { key: 'CONTRACT_MANAGER', label: 'Contract Manager', description: 'Manage service contracts and SLA policies.' },
    { key: 'SUPERVISOR', label: 'Supervisor', description: 'View all operations and approve completed work.' },
    { key: 'REQUESTER', label: 'Requester', description: 'Submit maintenance and fault requests.' },
    { key: 'PLATFORM_ADMIN', label: 'Platform Admin', description: 'Manage organizations and platform-level settings.' },
  ];
  return (
    <div className="panel">
      <div className="panel-head"><div><h3>Roles &amp; Permissions</h3><p>System-defined roles and their access levels. Roles cannot be customised.</p></div></div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Role Key</th><th>Label</th><th>Access Description</th></tr></thead>
          <tbody>
            {ROLE_REFERENCE.map(r => (
              <tr key={r.key}>
                <td><span className="mono small">{r.key}</span></td>
                <td><strong>{r.label}</strong></td>
                <td>{r.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function LocationsTab({ onNavigate }: { onNavigate: (to: string) => void }) {
  const [locations, setLocations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [locError, setLocError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [busy, setBusy] = useState('');

  async function load() {
    setLoading(true); setLocError('');
    try {
      const res = await api('/api/v1/locations');
      setLocations(res.data);
    } catch (err: any) { setLocError(err.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function toggleStatus(l: any) {
    const next = l.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    if (!window.confirm(`${next === 'INACTIVE' ? 'Deactivate' : 'Reactivate'} location "${l.name}"?`)) return;
    setBusy(l.id);
    try {
      const res = await api('/api/v1/locations/' + l.id, { method: 'PATCH', body: { status: next } });
      setLocations(list => list.map(x => x.id === l.id ? res.data : x));
    } catch (err: any) { setLocError(err.message); }
    setBusy('');
  }

  if (loading) return <Loading />;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {locError && <Alert kind="error">{locError}</Alert>}
      <div className="panel">
        <div className="panel-head">
          <div><h3>Locations &amp; Branches</h3><p>First-class location records with live asset counts.</p></div>
          <button className="btn btn-primary btn-sm" onClick={() => { setEditing(null); setModalOpen(true); }}><Icon name="plus" size={15} /> Add Location</button>
        </div>
        {locations.length === 0
          ? <EmptyState title="No locations yet" text="Create locations to group assets by branch or site." action={<button className="btn btn-primary btn-sm" onClick={() => { setEditing(null); setModalOpen(true); }}>Add Location</button>} />
          : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Name</th><th className="hide-sm">Address</th><th>Assets</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  {locations.map(l => (
                    <tr key={l.id}>
                      <td><strong>{l.name}</strong></td>
                      <td className="hide-sm">{l.address || '—'}</td>
                      <td>{l.assetCount ?? 0}</td>
                      <td><Badge value={l.status} /></td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn btn-outline btn-xs" onClick={() => onNavigate('/assets?location=' + encodeURIComponent(l.name))}>Filter Assets</button>
                          <button className="btn btn-outline btn-xs" onClick={() => { setEditing(l); setModalOpen(true); }}>Edit</button>
                          <button className="btn btn-outline btn-xs" disabled={busy === l.id} onClick={() => toggleStatus(l)}>{l.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>
      {modalOpen && (
        <LocationFormModal
          location={editing}
          onClose={() => setModalOpen(false)}
          onSaved={(l) => {
            if (editing) setLocations(list => list.map(x => x.id === l.id ? l : x));
            else setLocations(list => [...list, l].sort((a, b) => a.name.localeCompare(b.name)));
            setModalOpen(false);
          }}
        />
      )}
    </div>
  );
}

function LocationFormModal({ location, onClose, onSaved }: { location: any | null; onClose: () => void; onSaved: (l: any) => void }) {
  const [form, setForm] = useState({ name: location?.name || '', address: location?.address || '', description: location?.description || '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const res = location
        ? await api('/api/v1/locations/' + location.id, { method: 'PATCH', body: form })
        : await api('/api/v1/locations', { method: 'POST', body: form });
      onSaved(res.data);
    } catch (err: any) { setError(err.message); }
    setBusy(false);
  }

  return (
    <Modal title={location ? 'Edit Location' : 'Add Location'} subtitle={location ? 'Renaming updates the location on matching assets.' : 'Register a branch or site.'} onClose={onClose}
      footer={<><button className="btn btn-outline" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="loc-form" type="submit" disabled={busy}>{busy ? 'Saving...' : location ? 'Save Changes' : 'Add Location'}</button></>}>
      {error && <Alert kind="error">{error}</Alert>}
      <form id="loc-form" className="form-stack" onSubmit={submit}>
        <label className="field"><span>Name <span className="req">*</span></span><input value={form.name} onChange={e => set('name', e.target.value)} placeholder="Bole Branch" required minLength={2} maxLength={120} /></label>
        <label className="field"><span>Address</span><input value={form.address} onChange={e => set('address', e.target.value)} placeholder="Addis Ababa, Ethiopia" /></label>
        <label className="field"><span>Description</span><input value={form.description} onChange={e => set('description', e.target.value)} placeholder="Optional notes" /></label>
      </form>
    </Modal>
  );
}

function DepartmentsTab({ members, onToast }: { members: any[]; onToast: (msg: string) => void }) {
  const { activeOrgId } = useAuth();
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [membersModal, setMembersModal] = useState<any | null>(null);

  async function load() {
    setLoading(true); setError('');
    try {
      const res = await api('/api/v1/departments');
      setDepartments(res.data);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, [activeOrgId]);

  async function toggleStatus(dept: any) {
    const next = dept.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    if (!window.confirm(`${next === 'INACTIVE' ? 'Deactivate' : 'Reactivate'} department "${dept.name}"?`)) return;
    setBusy(dept.id);
    try {
      const res = await api('/api/v1/departments/' + dept.id, { method: 'PATCH', body: { status: next } });
      setDepartments(list => list.map(d => d.id === dept.id ? res.data : d));
      onToast(`Department "${dept.name}" is now ${next === 'ACTIVE' ? 'active' : 'inactive'}.`);
    } catch (err: any) { onToast('Error: ' + err.message); }
    setBusy('');
  }

  function openAdd() { setEditing(null); setModalOpen(true); }
  function openEdit(d: any) { setEditing(d); setModalOpen(true); }

  if (loading) return <Loading />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {error && <Alert kind="error">{error}</Alert>}
      <div className="panel">
        <div className="panel-head">
          <div><h3>Departments &amp; Teams</h3><p>Organise employees into functional groups.</p></div>
          <button className="btn btn-primary btn-sm" onClick={openAdd}><Icon name="plus" size={15} /> Add Department</button>
        </div>
        {departments.length === 0 ? (
          <EmptyState title="No departments yet" text="Create departments to organise your workforce." action={<button className="btn btn-primary btn-sm" onClick={openAdd}>Add Department</button>} />
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th className="hide-sm">Description</th><th>Members</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {departments.map(d => (
                  <tr key={d.id}>
                    <td><strong>{d.name}</strong></td>
                    <td className="hide-sm">{d.description || '—'}</td>
                    <td>{d.memberCount ?? 0}</td>
                    <td><Badge value={d.status} /></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-outline btn-xs" onClick={() => setMembersModal(d)}>Members</button>
                        <button className="btn btn-outline btn-xs" onClick={() => openEdit(d)}>Edit</button>
                        <button className="btn btn-outline btn-xs" disabled={busy === d.id} onClick={() => toggleStatus(d)}>
                          {d.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {modalOpen && (
        <DepartmentFormModal
          department={editing}
          onClose={() => setModalOpen(false)}
          onSaved={(d) => {
            if (editing) {
              setDepartments(list => list.map(x => x.id === d.id ? d : x));
              onToast('Department "' + d.name + '" updated.');
            } else {
              setDepartments(list => [...list, d]);
              onToast('Department "' + d.name + '" created.');
            }
            setModalOpen(false);
          }}
        />
      )}
      {membersModal && (
        <DepartmentMembersModal
          department={membersModal}
          orgMembers={members}
          onClose={() => setMembersModal(null)}
          onToast={onToast}
          onUpdated={(d) => setDepartments(list => list.map(x => x.id === d.id ? d : x))}
        />
      )}
    </div>
  );
}

function DepartmentFormModal({ department, onClose, onSaved }: { department: any | null; onClose: () => void; onSaved: (d: any) => void }) {
  const [form, setForm] = useState({ name: department?.name || '', description: department?.description || '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const res = department
        ? await api('/api/v1/departments/' + department.id, { method: 'PATCH', body: form })
        : await api('/api/v1/departments', { method: 'POST', body: form });
      onSaved(res.data);
    } catch (err: any) { setError(err.message); }
    setBusy(false);
  }

  return (
    <Modal title={department ? 'Edit Department' : 'Add Department'} subtitle={department ? 'Update department details.' : 'Create a new department or team.'} onClose={onClose}
      footer={<><button className="btn btn-outline" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="dept-form" type="submit" disabled={busy}>{busy ? 'Saving...' : department ? 'Save Changes' : 'Create Department'}</button></>}>
      {error && <Alert kind="error">{error}</Alert>}
      <form id="dept-form" className="form-stack" onSubmit={submit}>
        <label className="field"><span>Name <span className="req">*</span></span><input value={form.name} onChange={e => set('name', e.target.value)} placeholder="Engineering" required minLength={2} maxLength={120} /></label>
        <label className="field"><span>Description</span><input value={form.description} onChange={e => set('description', e.target.value)} placeholder="Responsible for..." /></label>
      </form>
    </Modal>
  );
}

function DepartmentMembersModal({ department, orgMembers, onClose, onToast, onUpdated }: {
  department: any;
  orgMembers: any[];
  onClose: () => void;
  onToast: (msg: string) => void;
  onUpdated: (d: any) => void;
}) {
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [addUserId, setAddUserId] = useState('');
  const [busy, setBusy] = useState('');

  async function load() {
    setLoading(true); setError('');
    try {
      const res = await api('/api/v1/departments/' + department.id);
      setMembers(res.data.members || []);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, [department.id]);

  const memberIds = new Set(members.map((m: any) => m.userId));
  const addable = orgMembers.filter(m => !memberIds.has(m.id));

  async function addMember() {
    if (!addUserId) return;
    setBusy('add'); setError('');
    try {
      await api('/api/v1/departments/' + department.id + '/members', { method: 'POST', body: { userId: addUserId } });
      const added = orgMembers.find(m => m.id === addUserId);
      setMembers(list => [...list, { userId: addUserId, fullName: added?.fullName || addUserId, email: added?.email || '', role: added?.role || '' }]);
      onUpdated({ ...department, memberCount: (department.memberCount || 0) + 1 });
      setAddUserId('');
      onToast((added?.fullName || 'User') + ' added to ' + department.name + '.');
    } catch (err: any) { setError(err.message); }
    setBusy('');
  }

  async function removeMember(userId: string, name: string) {
    if (!window.confirm('Remove ' + name + ' from ' + department.name + '?')) return;
    setBusy('rm:' + userId); setError('');
    try {
      await api('/api/v1/departments/' + department.id + '/members/' + userId, { method: 'DELETE' });
      setMembers(list => list.filter((m: any) => m.userId !== userId));
      onUpdated({ ...department, memberCount: Math.max(0, (department.memberCount || 1) - 1) });
      onToast(name + ' removed from ' + department.name + '.');
    } catch (err: any) { setError(err.message); }
    setBusy('');
  }

  return (
    <Modal title={'Members — ' + department.name} subtitle="Add or remove department members." onClose={onClose}
      footer={<button className="btn btn-outline" onClick={onClose}>Close</button>}>
      {error && <Alert kind="error">{error}</Alert>}
      {addable.length > 0 && (
        <div className="inline-form" style={{ marginBottom: 16 }}>
          <label className="field" style={{ flex: 1 }}><span>Add member</span>
            <select value={addUserId} onChange={e => setAddUserId(e.target.value)}>
              <option value="">Select employee…</option>
              {addable.map(m => <option key={m.id} value={m.id}>{m.fullName} ({roleLabel(m.role)})</option>)}
            </select>
          </label>
          <button className="btn btn-primary btn-sm" disabled={!addUserId || busy === 'add'} onClick={addMember}>{busy === 'add' ? 'Adding...' : 'Add'}</button>
        </div>
      )}
      {loading ? <Loading /> : members.length === 0 ? (
        <EmptyState title="No members yet" text="Add employees to this department above." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr></thead>
            <tbody>
              {members.map((m: any) => (
                <tr key={m.userId}>
                  <td><strong>{m.fullName}</strong></td>
                  <td>{m.email}</td>
                  <td>{roleLabel(m.role)}</td>
                  <td><button className="btn btn-outline btn-xs text-danger" disabled={busy === 'rm:' + m.userId} onClick={() => removeMember(m.userId, m.fullName)}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}

function IntegrationsTab({ onToast }: { onToast: (msg: string) => void }) {
  const [keys, setKeys] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [intError, setIntError] = useState('');
  const [busy, setBusy] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [createdKey, setCreatedKey] = useState<{ name: string; apiKey: string } | null>(null);
  const [renaming, setRenaming] = useState<any | null>(null);
  const [renameValue, setRenameValue] = useState('');

  async function load() {
    setLoading(true); setIntError('');
    try {
      const res = await api('/api/v1/api-keys');
      setKeys(res.data);
    } catch (err: any) { setIntError(err.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function revoke(key: any) {
    if (!window.confirm('Revoke API key "' + key.name + '"? Any integration using it will stop working immediately.')) return;
    setBusy(key.id);
    try {
      await api('/api/v1/api-keys/' + key.id, { method: 'DELETE' });
      setKeys(list => list.map(k => k.id === key.id ? { ...k, status: 'REVOKED' } : k));
      onToast('API key "' + key.name + '" revoked.');
    } catch (err: any) { setIntError(err.message); }
    setBusy('');
  }

  async function submitRename(e: React.FormEvent) {
    e.preventDefault();
    if (!renaming) return;
    setBusy('rename');
    try {
      const res = await api('/api/v1/api-keys/' + renaming.id, { method: 'PATCH', body: { name: renameValue } });
      setKeys(list => list.map(k => k.id === renaming.id ? res.data : k));
      setRenaming(null);
      onToast('API key renamed.');
    } catch (err: any) { setIntError(err.message); }
    setBusy('');
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {intError && <Alert kind="error">{intError}</Alert>}
      <div className="panel">
        <div className="panel-head">
          <div><h3>API Access</h3><p>Named API keys for integrating external systems with your organization's data.</p></div>
          <button className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}><Icon name="plus" size={15} /> Create API Key</button>
        </div>
        {loading ? <Loading /> : keys.length === 0 ? (
          <EmptyState title="No API keys yet" text="Create a key to allow another system to connect to CAFSO." action={<button className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}>Create API Key</button>} />
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th>Key</th><th className="hide-sm">Created</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {keys.map(k => (
                  <tr key={k.id}>
                    <td><strong>{k.name}</strong></td>
                    <td><span className="mono small">{k.keyPreview}</span></td>
                    <td className="hide-sm small">{formatDate(k.createdAt)}</td>
                    <td><Badge value={k.status} /></td>
                    <td>
                      {k.status !== 'REVOKED' && (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn btn-outline btn-xs" onClick={() => { setRenaming(k); setRenameValue(k.name); }}>Rename</button>
                          <button className="btn btn-outline btn-xs text-danger" disabled={busy === k.id} onClick={() => revoke(k)}>Revoke</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <div className="panel">
        <div className="panel-head"><div><h3>Webhooks &amp; Connectors</h3><p>Additional integration surfaces.</p></div></div>
        <div className="sub-card">
          <h4>Webhooks</h4>
          <p className="muted small">Outgoing webhooks for work order and SLA events are planned for a follow-up release. API keys created here will authenticate those deliveries.</p>
        </div>
      </div>
      {createOpen && (
        <ApiKeyCreateModal
          onClose={() => setCreateOpen(false)}
          onCreated={(data) => {
            setKeys(list => [data, ...list.map(k => k)]);
            setCreatedKey({ name: data.name, apiKey: data.apiKey });
            setCreateOpen(false);
            load();
          }}
        />
      )}
      {createdKey && (
        <Modal title="API key created" subtitle={createdKey.name} onClose={() => setCreatedKey(null)}
          footer={<button className="btn btn-primary" onClick={() => setCreatedKey(null)}>Done</button>}>
          <Alert kind="success">Copy the key now. For security it cannot be shown again.</Alert>
          <div className="copy-row">
            <code>{createdKey.apiKey}</code>
            <button className="btn btn-outline btn-xs" onClick={() => { navigator.clipboard?.writeText(createdKey.apiKey); onToast('API key copied.'); }}>Copy key</button>
          </div>
        </Modal>
      )}
      {renaming && (
        <Modal title="Rename API key" subtitle={renaming.keyPreview} onClose={() => setRenaming(null)}
          footer={<><button className="btn btn-outline" onClick={() => setRenaming(null)}>Cancel</button><button className="btn btn-primary" form="rename-key-form" type="submit" disabled={busy === 'rename'}>Save</button></>}>
          <form id="rename-key-form" className="form-stack" onSubmit={submitRename}>
            <label className="field"><span>Name <span className="req">*</span></span><input value={renameValue} onChange={e => setRenameValue(e.target.value)} required minLength={2} maxLength={120} /></label>
          </form>
        </Modal>
      )}
    </div>
  );
}

function ApiKeyCreateModal({ onClose, onCreated }: { onClose: () => void; onCreated: (data: any) => void }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const res = await api('/api/v1/api-keys', { method: 'POST', body: { name } });
      onCreated(res.data);
    } catch (err: any) { setError(err.message); }
    setBusy(false);
  }

  return (
    <Modal title="Create API Key" subtitle="Name the system that will use this key." onClose={onClose}
      footer={<><button className="btn btn-outline" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="key-form" type="submit" disabled={busy}>{busy ? 'Creating...' : 'Create Key'}</button></>}>
      {error && <Alert kind="error">{error}</Alert>}
      <form id="key-form" className="form-stack" onSubmit={submit}>
        <label className="field"><span>Key name <span className="req">*</span></span><input value={name} onChange={e => setName(e.target.value)} placeholder="ERP integration" required minLength={2} maxLength={120} /></label>
      </form>
    </Modal>
  );
}
