import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Alert, Badge, EmptyState, Loading, Toast } from '../components/ui';
import { Icon } from '../components/Icon';
import { formatDate, formatDateTime, roleLabel, titleCase } from '../lib/format';

const ROLES = ['ORG_ADMIN', 'ASSET_MANAGER', 'MAINTENANCE_MANAGER', 'DISPATCHER', 'TECHNICIAN', 'INVENTORY_MANAGER', 'SUPERVISOR', 'REQUESTER'];
const INVITABLE = ROLES.filter((r) => r !== 'ORG_ADMIN');
type Tab = 'members' | 'invitations' | 'audit' | 'organization';

export default function Admin() {
  const { user, activeOrgId, organization, refreshUser, reloadOrganization } = useAuth();
  const [tab, setTab] = useState<Tab>('members');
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
    { key: 'members', label: 'Members', icon: 'users' },
    { key: 'invitations', label: 'Invitations', icon: 'file' },
    { key: 'audit', label: 'Audit Logs', icon: 'shield' },
    { key: 'organization', label: 'Organization', icon: 'building' },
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
