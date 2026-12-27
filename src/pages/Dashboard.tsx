import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Badge, Loading, StatCard } from '../components/ui';
import { Icon } from '../components/Icon';
import { formatDate, percent, roleLabel, titleCase } from '../lib/format';

// One shared organization dashboard for all office roles.
// The role changes the KPIs, panels and quick actions. Technicians use the
// dedicated field workspace (TechnicianDashboard) instead.
const ROLE_FOCUS: Record<string, string> = {
  ORG_ADMIN: 'Full company overview, operations pipeline and administration shortcuts.',
  ASSET_MANAGER: 'Asset health, maintenance plans due and work order activity as Asset Officer.',
  MAINTENANCE_MANAGER: 'Maintenance plan compliance, asset risk and the operations pipeline as Operations Manager.',
  DISPATCHER: 'Unassigned fault reports, active jobs and dispatch workload as Dispatch Officer.',
  SUPERVISOR: 'Submissions waiting for verification, SLA compliance and overdue jobs as Maintenance Supervisor.',
  INVENTORY_MANAGER: 'Stock alerts, purchase requisitions and inventory status as Inventory Officer.',
  CONTRACT_MANAGER: 'Contract coverage, renewals due, SLA compliance and contract breaches as Contract Manager.',
  REQUESTER: 'Your service requests and their progress.',
};

type Kpi = { label: string; value: React.ReactNode; sub: string; icon: string; tone: 'blue' | 'green' | 'amber' | 'red' | 'violet' | 'slate' };

export default function Dashboard() {
  const { user, role, organization } = useAuth();
  const navigate = useNavigate();
  const [overview, setOverview] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [reqs, setReqs] = useState<any[]>([]);
  const [notifs, setNotifs] = useState<any[]>([]);
  const [contractOv, setContractOv] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    const results = await Promise.allSettled([
      api('/api/v1/analytics/overview'),
      api('/api/v1/work-orders'),
      api('/api/v1/assets'),
      api('/api/v1/inventory'),
      api('/api/v1/inventory/requisitions'),
      api('/api/v1/notifications?limit=5'),
      api('/api/v1/contracts/overview'),
    ]);
    if (results[0].status === 'fulfilled') setOverview(results[0].value.data);
    else setError('Could not load the operations overview.');
    if (results[1].status === 'fulfilled') setOrders(results[1].value.data);
    if (results[2].status === 'fulfilled') setAssets(results[2].value.data);
    if (results[3].status === 'fulfilled') setItems(results[3].value.data);
    if (results[4].status === 'fulfilled') setReqs(results[4].value.data);
    if (results[5].status === 'fulfilled') setNotifs(results[5].value.data.items);
    if (results[6].status === 'fulfilled') setContractOv(results[6].value.data);
    setLoading(false);
  }

  useEffect(() => { load(); }, [role]);

  const lowStock = useMemo(() => items.filter((i) => i.state !== 'OK').length, [items]);
  const outStock = useMemo(() => items.filter((i) => i.state === 'OUT').length, [items]);
  const openReqs = useMemo(() => reqs.filter((r) => ['REQUESTED', 'APPROVED', 'ORDERED'].includes(r.status)).length, [reqs]);
  const conditionCounts = useMemo(() => {
    const c: Record<string, number> = { OPERATIONAL: 0, UNDER_MAINTENANCE: 0, OUT_OF_SERVICE: 0, RETIRED: 0 };
    for (const a of assets) c[a.status] = (c[a.status] || 0) + 1;
    return c;
  }, [assets]);

  const wo = overview?.workOrders || {};
  const byStatus = wo.byStatus || {};
  const totalStatus = Math.max(1, Object.values(byStatus).reduce((a: number, b: any) => a + Number(b), 0));
  const completedOrders = orders.filter((o) => o.status === 'COMPLETED');
  const openOrders = orders.filter((o) => o.status !== 'COMPLETED');
  const overdueOrders = orders.filter((o) => o.overdue);
  const pendingReview = orders.filter((o) => o.status === 'SUBMITTED');
  const unassigned = orders.filter((o) => o.status === 'REPORTED');
  const duePlans = (overview?.plans?.overdue ?? 0) + (overview?.plans?.dueSoon ?? 0);

  const isContract = role === 'CONTRACT_MANAGER';
  const isInventory = role === 'INVENTORY_MANAGER';
  const isRequester = role === 'REQUESTER';
  const isSupervisor = role === 'SUPERVISOR';
  const isDispatcher = role === 'DISPATCHER';
  const isAssetRole = role === 'ASSET_MANAGER' || role === 'MAINTENANCE_MANAGER';

  let kpis: Kpi[];
  if (isContract) {
    kpis = [
      { label: 'Active Contracts', value: contractOv?.contracts?.active ?? '—', sub: (contractOv?.contracts?.total ?? 0) + ' contracts in total', icon: 'contracts', tone: 'blue' },
      { label: 'Expiring Soon', value: contractOv?.contracts?.expiringSoon ?? '—', sub: 'End within 30 days', icon: 'clock', tone: 'amber' },
      { label: 'Open SLA Breaches', value: contractOv?.sla?.breachedOpen ?? '—', sub: 'Contract jobs past deadline', icon: 'alert', tone: 'red' },
      { label: 'SLA Compliance', value: percent(contractOv?.sla?.compliancePct), sub: 'On-time completion target ≥ 95%', icon: 'check', tone: 'green' },
    ];
  } else if (isInventory) {
    kpis = [
      { label: 'Total SKUs', value: items.length, sub: 'Catalog items', icon: 'inventory', tone: 'blue' },
      { label: 'Low Stock Items', value: lowStock, sub: lowStock ? 'At or below reorder level' : 'Stock levels are healthy', icon: 'alert', tone: 'amber' },
      { label: 'Out of Stock', value: outStock, sub: 'Nothing available', icon: 'alert', tone: 'red' },
      { label: 'Open Requisitions', value: openReqs, sub: reqs.length + ' total requisitions', icon: 'file', tone: 'violet' },
    ];
  } else if (isSupervisor) {
    kpis = [
      { label: 'Pending Verification', value: pendingReview.length, sub: 'Submitted jobs to review', icon: 'check', tone: 'violet' },
      { label: 'Overdue Work Orders', value: wo.overdue ?? 0, sub: 'Past the SLA deadline', icon: 'alert', tone: 'red' },
      { label: 'SLA Compliance', value: percent(wo.slaCompliancePct), sub: 'On-time completion target ≥ 95%', icon: 'check', tone: 'green' },
      { label: 'Completed Work Orders', value: wo.completed ?? 0, sub: 'Verified and closed', icon: 'workorders', tone: 'blue' },
    ];
  } else if (isDispatcher) {
    kpis = [
      { label: 'Unassigned Requests', value: unassigned.length, sub: 'Reported faults waiting for dispatch', icon: 'alert', tone: 'amber' },
      { label: 'Open Work Orders', value: wo.open ?? 0, sub: (wo.overdue ?? 0) + ' overdue', icon: 'workorders', tone: 'blue' },
      { label: 'In Progress', value: byStatus.IN_PROGRESS ?? 0, sub: 'Technicians working now', icon: 'clock', tone: 'violet' },
      { label: 'Total Assets', value: overview?.assets?.total ?? assets.length, sub: 'Registered in your company', icon: 'assets', tone: 'green' },
    ];
  } else if (isAssetRole) {
    kpis = [
      { label: 'Total Assets', value: overview?.assets?.total ?? assets.length, sub: (overview?.assets?.highRisk ?? 0) + ' high risk assets', icon: 'assets', tone: 'blue' },
      { label: 'High Risk Assets', value: overview?.assets?.highRisk ?? 0, sub: 'Poor or critical condition', icon: 'alert', tone: 'red' },
      { label: 'Plans Due', value: duePlans, sub: (overview?.plans?.overdue ?? 0) + ' overdue maintenance plans', icon: 'plans', tone: 'amber' },
      { label: 'Open Work Orders', value: wo.open ?? 0, sub: (wo.overdue ?? 0) + ' overdue', icon: 'workorders', tone: 'green' },
    ];
  } else if (isRequester) {
    kpis = [
      { label: 'My Requests', value: orders.length, sub: 'Faults you reported', icon: 'workorders', tone: 'blue' },
      { label: 'Open Requests', value: openOrders.length, sub: 'Still in progress', icon: 'clock', tone: 'amber' },
      { label: 'Completed', value: completedOrders.length, sub: 'Verified by supervisor', icon: 'check', tone: 'green' },
      { label: 'Notifications', value: notifs.length, sub: 'Recent updates for you', icon: 'bell', tone: 'violet' },
    ];
  } else {
    kpis = [
      { label: 'Total Assets', value: overview?.assets?.total ?? assets.length, sub: overview?.assets?.highRisk ? overview.assets.highRisk + ' high risk assets' : 'Registered in your company', icon: 'assets', tone: 'blue' },
      { label: 'Open Work Orders', value: wo.open ?? 0, sub: (wo.overdue ?? 0) + ' overdue', icon: 'workorders', tone: 'green' },
      { label: 'Low Stock Items', value: lowStock, sub: lowStock ? 'Needs attention' : 'Stock levels are healthy', icon: 'inventory', tone: 'amber' },
      { label: 'SLA Compliance', value: percent(wo.slaCompliancePct), sub: 'On-time completion target ≥ 95%', icon: 'check', tone: 'violet' },
    ];
  }

  const quickActions: { label: string; icon: string; to: string; roles?: string[] }[] = [
    { label: 'Report Fault', icon: 'alert', to: '/work-orders?new=1', roles: ['ORG_ADMIN', 'REQUESTER', 'ASSET_MANAGER', 'MAINTENANCE_MANAGER', 'DISPATCHER'] },
    { label: isRequester ? 'My Requests' : 'Work Orders', icon: 'workorders', to: '/work-orders' },
    { label: 'Register Asset', icon: 'assets', to: '/assets?new=1', roles: ['ORG_ADMIN', 'ASSET_MANAGER'] },
    { label: 'Maintenance Plans', icon: 'plans', to: '/plans', roles: ['ORG_ADMIN', 'ASSET_MANAGER', 'MAINTENANCE_MANAGER'] },
    { label: 'Check Inventory', icon: 'inventory', to: '/inventory', roles: ['ORG_ADMIN', 'INVENTORY_MANAGER'] },
    { label: 'Contracts & SLA', icon: 'contracts', to: '/contracts', roles: ['ORG_ADMIN', 'CONTRACT_MANAGER', 'SUPERVISOR', 'MAINTENANCE_MANAGER', 'ASSET_MANAGER'] },
    { label: 'All Assets', icon: 'assets', to: '/assets', roles: ['SUPERVISOR', 'DISPATCHER', 'INVENTORY_MANAGER', 'REQUESTER', 'MAINTENANCE_MANAGER'] },
    { label: 'View Reports', icon: 'reports', to: '/reports', roles: ['ORG_ADMIN', 'SUPERVISOR', 'MAINTENANCE_MANAGER', 'DISPATCHER'] },
    { label: 'Manage Users', icon: 'users', to: '/admin', roles: ['ORG_ADMIN'] },
  ].filter((a) => !a.roles || a.roles.includes(role));

  if (loading) return <Loading label="Loading dashboard..." />;

  const queueList = isSupervisor ? pendingReview : isDispatcher ? unassigned : [];
  const queueTitle = isSupervisor ? 'Awaiting Verification' : 'Unassigned Dispatch Queue';
  const queueHint = isSupervisor ? 'Submitted jobs that need your review' : 'Fault reports that need a technician';
  const showPipeline = !isInventory && !isRequester;
  const showAssetStatus = !isInventory && !isRequester;

  return (
    <div className="page">
      {error && <div className="alert alert-error">{error}</div>}
      <div className="page-head">
        <div>
          <h1>Organization Dashboard</h1>
          <p>Welcome back, {user?.fullName?.split(' ')[0]}. {ROLE_FOCUS[role] || 'Here is what is happening in your organization today.'}</p>
        </div>
        <div className="page-head-actions">
          <span className="role-chip">{roleLabel(role)}</span>
          <span className="date-pill"><Icon name="calendar" size={15} /> {new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</span>
          <span className="live-pill">Live</span>
        </div>
      </div>

      <div className="stats-grid">
        {kpis.map((k) => <StatCard key={k.label} label={k.label} value={k.value} sub={k.sub} icon={k.icon} tone={k.tone} />)}
      </div>

      <div className="dash-grid">
        {showPipeline && (
          <section className={'panel ' + (showAssetStatus ? 'span-2' : 'span-3')}>
            <div className="panel-head">
              <div><h3>Work Order Pipeline</h3><p>Open work orders by current stage</p></div>
              <Link to="/work-orders" className="link-btn">View all <Icon name="arrow" size={14} /></Link>
            </div>
            <div className="pipeline">
              {['REPORTED', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'SUBMITTED', 'RETURNED', 'COMPLETED'].map((status) => {
                const count = Number(byStatus[status] || 0);
                const pct = Math.round((count / totalStatus) * 100);
                return (
                  <div className="pipeline-row" key={status}>
                    <span className="pipeline-label"><Badge value={status} /></span>
                    <div className="pipeline-track"><div className={'pipeline-fill fill-' + status.toLowerCase()} style={{ width: Math.max(pct, count ? 4 : 0) + '%' }} /></div>
                    <strong>{count}</strong>
                  </div>
                );
              })}
            </div>
            <div className="mini-kpis">
              <div><span>Avg. repair time</span><strong>{wo.avgResolutionHours != null ? wo.avgResolutionHours + ' h' : 'N/A'}</strong></div>
              <div><span>MTBF</span><strong>{wo.mtbfDays != null ? wo.mtbfDays + ' days' : 'N/A'}</strong></div>
              <div><span>Completed</span><strong>{wo.completed ?? 0}</strong></div>
              <div><span>Due plans</span><strong>{duePlans}</strong></div>
            </div>
          </section>
        )}

        {showAssetStatus && (
          <section className="panel">
            <div className="panel-head"><div><h3>Asset Status</h3><p>Current operational state</p></div></div>
            <div className="asset-status-list">
              {Object.entries(conditionCounts).map(([status, count]) => {
                const pct = assets.length ? Math.round((count / assets.length) * 100) : 0;
                return (
                  <div key={status} className="status-line">
                    <span className={'dot dot-' + status.toLowerCase()} />
                    <span className="status-line-label">{titleCase(status)}</span>
                    <div className="status-line-track"><div className={'status-line-fill fill-' + status.toLowerCase()} style={{ width: pct + '%' }} /></div>
                    <strong>{pct}%</strong>
                    <small>{count}</small>
                  </div>
                );
              })}
            </div>
            <div className="asset-total">
              <strong>{assets.length}</strong><span>Total assets</span>
            </div>
          </section>
        )}

        {queueList.length > 0 && (
          <section className="panel">
            <div className="panel-head">
              <div><h3>{queueTitle} ({queueList.length})</h3><p>{queueHint}</p></div>
              <Link to="/work-orders" className="link-btn">Open <Icon name="arrow" size={14} /></Link>
            </div>
            <div className="queue-list">
              {queueList.slice(0, 5).map((o) => (
                <button key={o.id} className="queue-item" onClick={() => navigate('/work-orders?open=' + o.id)}>
                  <div>
                    <strong>{o.assetName || o.title}</strong>
                    <div className="muted small"><span className="mono">{o.code}</span>{o.assignedTechnician ? ' · ' + o.assignedTechnician : ''}</div>
                  </div>
                  <Badge value={isSupervisor ? 'SUBMITTED' : o.priority} />
                </button>
              ))}
              {queueList.length > 5 && <div className="muted small">And {queueList.length - 5} more.</div>}
            </div>
          </section>
        )}

        {isInventory && (
          <>
            <section className="panel span-2">
              <div className="panel-head">
                <div><h3>Stock Attention</h3><p>Items at or below reorder level</p></div>
                <Link to="/inventory" className="link-btn">Open inventory <Icon name="arrow" size={14} /></Link>
              </div>
              {lowStock === 0 ? <div className="empty-inline">All stock levels are healthy.</div> : (
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>SKU</th><th>Item</th><th>Available</th><th>Reorder At</th><th>Status</th></tr></thead>
                    <tbody>
                      {items.filter((i) => i.state !== 'OK').slice(0, 6).map((i) => (
                        <tr key={i.id} className="row-click" onClick={() => navigate('/inventory')}>
                          <td className="mono">{i.sku}</td>
                          <td><strong>{i.name}</strong></td>
                          <td>{i.available} {i.unit}</td>
                          <td>{i.reorderLevel}</td>
                          <td><Badge value={i.state} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            <section className="panel">
              <div className="panel-head"><div><h3>Open Requisitions ({openReqs})</h3><p>Requested → Approved → Ordered</p></div></div>
              {openReqs === 0 ? <div className="empty-inline">No open purchase requisitions.</div> : (
                <div className="queue-list">
                  {reqs.filter((r) => ['REQUESTED', 'APPROVED', 'ORDERED'].includes(r.status)).slice(0, 5).map((r) => (
                    <button key={r.id} className="queue-item" onClick={() => navigate('/inventory')}>
                      <div><strong>{r.itemSku} — {r.itemName}</strong><div className="muted small">Qty {r.quantity} {r.itemUnit} · {r.requestedBy || '—'}</div></div>
                      <Badge value={r.status} />
                    </button>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        <section className="panel">
          <div className="panel-head"><div><h3>Quick Actions</h3><p>Common tasks for your role</p></div></div>
          <div className="quick-grid">
            {quickActions.map((a) => (
              <button key={a.label} className="quick-action" onClick={() => navigate(a.to)}>
                <span className="quick-icon"><Icon name={a.icon} size={20} /></span>
                <span>{a.label}</span>
              </button>
            ))}
          </div>
        </section>

        {!isInventory && (
          <section className={'panel ' + (isRequester ? 'span-2' : 'span-2')}>
            <div className="panel-head">
              <div><h3>{isRequester ? 'My Service Requests' : 'Recent Work Orders'}</h3><p>{isRequester ? 'Faults you reported and their status' : 'Latest maintenance activity'}</p></div>
              <Link to="/work-orders" className="link-btn">View all <Icon name="arrow" size={14} /></Link>
            </div>
            {orders.length === 0 ? (
              <div className="empty-inline">No work orders yet. Report a fault to start the workflow.</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>#</th><th>Asset / Issue</th><th className="hide-sm">Priority</th><th>Status</th><th className="hide-sm">Due</th></tr></thead>
                  <tbody>
                    {orders.slice(0, 6).map((o) => (
                      <tr key={o.id} className="row-click" onClick={() => navigate('/work-orders?open=' + o.id)}>
                        <td className="mono nowrap">{o.code}</td>
                        <td><strong>{o.assetName || o.title}</strong><div className="muted small">{o.title}</div></td>
                        <td className="hide-sm"><Badge value={o.priority} /></td>
                        <td><Badge value={o.status} /></td>
                        <td className="hide-sm">{o.dueAt ? formatDate(o.dueAt) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        <section className={'panel ' + (isInventory ? 'span-2' : 'span-3')}>
          <div className="panel-head"><div><h3>Notifications</h3><p>Recent alerts for you</p></div></div>
          <div className="dash-notifs">
            {notifs.length === 0 && <div className="empty-inline">You have no notifications.</div>}
            {notifs.map((n) => (
              <div key={n.id} className={'dash-notif' + (n.read ? '' : ' unread')}>
                <span className="notif-dot" />
                <div><strong>{n.title}</strong><p>{n.message}</p></div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel span-3 company-card">
          <div className="company-logo"><Icon name="building" size={26} /></div>
          <div style={{ flex: 1 }}>
            <h3>{organization?.name || 'Your organization'}</h3>
            <p className="muted">{organization?.industry || 'Company workspace'}{organization?.country ? ' · ' + organization.country : ''}{organization?.phone ? ' · ' + organization.phone : ''}</p>
            <div className="company-meta">
              <span className="role-chip">{roleLabel(role)}</span>
              <span className={'badge ' + (organization?.status === 'VERIFIED' ? 'badge-green' : 'badge-amber')}>{titleCase(organization?.status || 'PENDING_VERIFICATION')}</span>
            </div>
          </div>
          <Link to={role === 'ORG_ADMIN' ? '/admin' : isContract ? '/contracts' : isInventory ? '/inventory' : '/assets'} className="btn btn-outline btn-sm">Open workspace</Link>
        </section>
      </div>
    </div>
  );
}
