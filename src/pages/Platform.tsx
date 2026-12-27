import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Alert, Badge, EmptyState, Loading, Modal, StatCard, Toast } from '../components/ui';
import { Icon } from '../components/Icon';
import { formatDate, formatDateTime, formatUptime, titleCase } from '../lib/format';

const STATUSES = ['', 'PENDING_VERIFICATION', 'VERIFIED', 'SUSPENDED', 'REJECTED'];

export default function Platform() {
  const { refreshUser } = useAuth();
  const [overview, setOverview] = useState<any>(null);
  const [orgs, setOrgs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [busy, setBusy] = useState('');
  const [confirmAction, setConfirmAction] = useState<{ org: any; action: 'reject' | 'suspend' } | null>(null);
  const [reason, setReason] = useState('');

  async function load() {
    setLoading(true); setError('');
    try {
      const [ov, list] = await Promise.all([
        api('/api/v1/platform/overview'),
        api('/api/v1/platform/organizations' + (statusFilter ? '?status=' + statusFilter : '')),
      ]);
      setOverview(ov.data);
      setOrgs(list.data);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, [statusFilter]);

  async function act(org: any, action: 'verify' | 'activate' | 'reject' | 'suspend', extra?: any) {
    setBusy(org.id + action); setError('');
    try {
      const res = await api('/api/v1/platform/organizations/' + org.id + '/' + action, { method: 'POST', body: extra || {} });
      setOrgs((list) => list.map((o) => o.id === org.id ? res.data : o));
      const ov = await api('/api/v1/platform/overview');
      setOverview(ov.data);
      setToast(res.message || 'Organization updated.');
      setConfirmAction(null); setReason('');
      await refreshUser();
    } catch (err: any) { setError(err.message); }
    setBusy('');
  }

  const counts = useMemo(() => {
    const c: Record<string, number> = { total: orgs.length, pending: 0, verified: 0, suspended: 0, rejected: 0 };
    for (const o of orgs) {
      if (o.status === 'PENDING_VERIFICATION') c.pending++;
      else if (o.status === 'VERIFIED') c.verified++;
      else if (o.status === 'SUSPENDED') c.suspended++;
      else if (o.status === 'REJECTED') c.rejected++;
    }
    return c;
  }, [orgs]);

  const orgStats = overview?.organizations || { total: 0, active: 0, pending: 0, suspended: 0, rejected: 0 };
  const subs = overview?.subscriptions || { active: 0, pending: 0, suspended: 0, rejected: 0 };
  const subTotal = Math.max(1, subs.active + subs.pending + subs.suspended + subs.rejected);
  const users = overview?.users || { total: 0, platformAdmins: 0, newLast30Days: 0 };
  const activity = overview?.activity || { auditsToday: 0, auditsLast7Days: 0, loginsLast7Days: 0 };
  const health = overview?.health;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Platform Dashboard</h1>
          <p>Manage all tenant organizations and monitor platform users, activity, health and audit records.</p>
        </div>
        <div className="page-head-actions">
          <span className="date-pill"><Icon name="calendar" size={15} /> {new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</span>
          <button className="btn btn-outline btn-sm" onClick={load}><Icon name="refresh" size={15} /> Refresh</button>
        </div>
      </div>
      {error && <Alert kind="error" onClose={() => setError('')}>{error}</Alert>}
      <Toast message={toast} onClose={() => setToast('')} />

      <div className="stats-grid">
        <StatCard label="Registered Organizations" value={orgStats.total} sub={orgStats.pending + ' waiting for verification'} icon="platform" tone="blue" />
        <StatCard label="Active Organizations" value={orgStats.active} sub="Verified and allowed to use CAFSO" icon="check" tone="green" />
        <StatCard label="Suspended / Rejected" value={orgStats.suspended + orgStats.rejected} sub={orgStats.suspended + ' suspended · ' + orgStats.rejected + ' rejected'} icon="alert" tone="red" />
        <StatCard label="Platform Users" value={users.total} sub={users.platformAdmins + ' platform admin' + (users.platformAdmins === 1 ? '' : 's')} icon="users" tone="violet" />
      </div>

      {!overview ? (
        <Loading label="Loading platform metrics..." />
      ) : (
        <div className="dash-grid">
          <section className="panel">
            <div className="panel-head"><div><h3>Subscription Overview</h3><p>Access state of every organization</p></div></div>
            <div className="asset-status-list">
              {[
                { key: 'active', label: 'Active', tone: 'operational' },
                { key: 'pending', label: 'Pending Verification', tone: 'under_maintenance' },
                { key: 'suspended', label: 'Suspended', tone: 'out_of_service' },
                { key: 'rejected', label: 'Rejected', tone: 'retired' },
              ].map((row) => {
                const value = Number((subs as any)[row.key] || 0);
                const pct = Math.round((value / subTotal) * 100);
                return (
                  <div key={row.key} className="status-line">
                    <span className={'dot dot-' + row.tone} />
                    <span className="status-line-label">{row.label}</span>
                    <div className="status-line-track"><div className={'status-line-fill fill-' + row.tone} style={{ width: value ? Math.max(pct, 4) + '%' : '0%' }} /></div>
                    <strong>{pct}%</strong>
                    <small>{value}</small>
                  </div>
                );
              })}
            </div>
            <div className="asset-total"><strong>{subTotal}</strong><span>Organizations in total</span></div>
            <p className="muted small" style={{ marginTop: 8 }}>Plan billing is not connected yet. This shows the current access level of each organization.</p>
          </section>

          <section className="panel">
            <div className="panel-head"><div><h3>Platform Health</h3><p>Service status and runtime</p></div><span className="live-pill">Healthy</span></div>
            <div className="health-grid">
              <div><span>API service</span><strong className="text-success">{titleCase(health?.status || 'ok')}</strong></div>
              <div><span>Database</span><strong className="text-success">{titleCase(health?.database || 'ok')}</strong></div>
              <div><span>Uptime</span><strong>{formatUptime(health?.uptimeSeconds)}</strong></div>
              <div><span>Memory in use</span><strong>{health?.memoryMb != null ? health.memoryMb + ' MB' : '—'}</strong></div>
              <div><span>Active memberships</span><strong>{overview.memberships?.active ?? 0}</strong></div>
              <div><span>Runtime</span><strong>{health?.nodeVersion || '—'}</strong></div>
            </div>
            <div className="muted small" style={{ marginTop: 10 }}>Modules: {(health?.modules || []).map((m: string) => titleCase(m)).join(' · ')}</div>
          </section>

          <section className="panel">
            <div className="panel-head"><div><h3>System Activity</h3><p>Audit events and sign-ins</p></div></div>
            <div className="kpi-list">
              <div><span>Audit events today</span><strong>{activity.auditsToday}</strong></div>
              <div><span>Audit events (last 7 days)</span><strong>{activity.auditsLast7Days}</strong></div>
              <div><span>Sign-ins (last 7 days)</span><strong>{activity.loginsLast7Days}</strong></div>
              <div><span>New users (last 30 days)</span><strong>{users.newLast30Days}</strong></div>
              <div><span>Active organizations</span><strong>{orgStats.active}</strong></div>
            </div>
          </section>

          <section className="panel span-2">
            <div className="panel-head"><div><h3>Platform Users</h3><p>Recently created accounts across all organizations</p></div></div>
            {(overview.recentUsers || []).length === 0 ? <div className="empty-inline">No users yet.</div> : (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>User</th><th className="hide-sm">Organizations</th><th>Type</th><th className="hide-sm">Joined</th></tr></thead>
                  <tbody>
                    {overview.recentUsers.map((u: any) => (
                      <tr key={u.id}>
                        <td><strong>{u.fullName}</strong><div className="muted small">{u.email}</div></td>
                        <td className="hide-sm">{u.orgCount}</td>
                        <td>{u.isPlatformAdmin ? <span className="badge badge-violet">Platform Admin</span> : <span className="badge badge-slate">Organization User</span>}</td>
                        <td className="hide-sm">{formatDate(u.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="panel">
            <div className="panel-head"><div><h3>Audit Monitoring</h3><p>Latest platform and organization events</p></div></div>
            {(overview.recentAudit || []).length === 0 ? <div className="empty-inline">No audit events yet.</div> : (
              <div className="audit-list">
                {overview.recentAudit.map((a: any) => (
                  <div className="audit-row" key={a.id}>
                    <div>
                      <strong className="mono small">{a.action}</strong>
                      <div className="muted small">{a.orgName || 'Platform'} · {a.actorEmail || 'System'}</div>
                    </div>
                    <span className="muted small">{formatDateTime(a.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <section className="panel">
        <div className="panel-head">
          <div><h3>Organizations</h3><p>Verify new organizations, reject invalid ones, or suspend and reactivate access.</p></div>
        </div>
        <div className="toolbar" style={{ marginBottom: 14 }}>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
            {STATUSES.map((s) => <option key={s} value={s}>{s ? titleCase(s) : 'All statuses'}</option>)}
          </select>
          <span className="toolbar-count">{orgs.length} organization{orgs.length === 1 ? '' : 's'}</span>
        </div>
        {loading ? <Loading /> : orgs.length === 0 ? <EmptyState title="No organizations found" text="Try another status filter." /> : (
          <>
            <div className="table-wrap hide-sm">
              <table>
                <thead><tr><th>Organization</th><th>Admin</th><th>Members</th><th>Status</th><th>Created</th><th></th></tr></thead>
                <tbody>
                  {orgs.map((o) => (
                    <tr key={o.id}>
                      <td><strong>{o.name}</strong><div className="muted small mono">{o.slug}{o.industry ? ' · ' + o.industry : ''}</div></td>
                      <td>{o.adminEmail || '—'}</td>
                      <td>{o.memberCount}</td>
                      <td><Badge value={o.status} /></td>
                      <td>{formatDate(o.createdAt)}</td>
                      <td>
                        <div className="row-actions">
                          {o.status === 'PENDING_VERIFICATION' && <>
                            <button className="btn btn-teal btn-xs" disabled={busy === o.id + 'verify'} onClick={() => act(o, 'verify')}>Verify</button>
                            <button className="btn btn-outline btn-xs text-danger" disabled={busy === o.id + 'reject'} onClick={() => { setConfirmAction({ org: o, action: 'reject' }); setReason(''); }}>Reject</button>
                          </>}
                          {o.status === 'VERIFIED' && <button className="btn btn-outline btn-xs text-danger" disabled={busy === o.id + 'suspend'} onClick={() => { setConfirmAction({ org: o, action: 'suspend' }); setReason(''); }}>Suspend</button>}
                          {(o.status === 'SUSPENDED' || o.status === 'REJECTED') && (
                            <button className="btn btn-teal btn-xs" disabled={busy === o.id + 'activate'} onClick={() => act(o, 'activate')}>{o.status === 'SUSPENDED' ? 'Reactivate' : 'Reopen'}</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="org-mobile-list">
              {orgs.map((o) => (
                <div className="org-mobile-card" key={o.id}>
                  <div className="org-mobile-head">
                    <div>
                      <strong>{o.name}</strong>
                      <div className="muted small mono">{o.slug}{o.industry ? ' · ' + o.industry : ''}</div>
                    </div>
                    <Badge value={o.status} />
                  </div>
                  <div className="muted small">{o.memberCount} member{o.memberCount === 1 ? '' : 's'} · {o.adminEmail || 'No admin email'} · Created {formatDate(o.createdAt)}</div>
                  <div className="row-actions">
                    {o.status === 'PENDING_VERIFICATION' && <>
                      <button className="btn btn-teal btn-xs" disabled={busy === o.id + 'verify'} onClick={() => act(o, 'verify')}>Verify</button>
                      <button className="btn btn-outline btn-xs text-danger" disabled={busy === o.id + 'reject'} onClick={() => { setConfirmAction({ org: o, action: 'reject' }); setReason(''); }}>Reject</button>
                    </>}
                    {o.status === 'VERIFIED' && <button className="btn btn-outline btn-xs text-danger" disabled={busy === o.id + 'suspend'} onClick={() => { setConfirmAction({ org: o, action: 'suspend' }); setReason(''); }}>Suspend</button>}
                    {(o.status === 'SUSPENDED' || o.status === 'REJECTED') && (
                      <button className="btn btn-teal btn-xs" disabled={busy === o.id + 'activate'} onClick={() => act(o, 'activate')}>{o.status === 'SUSPENDED' ? 'Reactivate' : 'Reopen'}</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {confirmAction && (
        <Modal
          title={confirmAction.action === 'reject' ? 'Reject organization' : 'Suspend organization'}
          subtitle={confirmAction.org.name + (confirmAction.action === 'suspend' ? ' — members will lose access until reactivation.' : ' — the organization will move to Rejected.')}
          onClose={() => setConfirmAction(null)}
          footer={<>
            <button className="btn btn-outline" onClick={() => setConfirmAction(null)}>Cancel</button>
            <button className="btn btn-danger" disabled={busy === confirmAction.org.id + confirmAction.action} onClick={() => act(confirmAction.org, confirmAction.action, { reason })}>
              {busy === confirmAction.org.id + confirmAction.action ? 'Saving...' : confirmAction.action === 'reject' ? 'Reject Organization' : 'Suspend Organization'}
            </button>
          </>}
        >
          <label className="field"><span>Reason (optional, shared with organization admins)</span><textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Explain the decision..." /></label>
        </Modal>
      )}
    </div>
  );
}
