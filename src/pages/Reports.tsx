import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, downloadCsv } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Alert, Badge, EmptyState, Loading, StatCard } from '../components/ui';
import { Icon } from '../components/Icon';
import { formatDate, percent, titleCase } from '../lib/format';
import { buildInsights } from './Insights';

// ─── Shared prop interface ──────────────────────────────────────────────────

interface ReportTabProps {
  overview: any;
  orders: any[];
  inventory: any[];
  contractOv: any;
  reqs: any[];
  role: string;
}

// ─── Host component ─────────────────────────────────────────────────────────

export default function Reports({ initialTab }: { initialTab?: string } = {}) {
  const { role } = useAuth();
  const navigate = useNavigate();
  const activeTab = initialTab || 'overview';

  const [overview, setOverview] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [contractOv, setContractOv] = useState<any>(null);
  const [reqs, setReqs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true); setError('');
    try {
      const results = await Promise.allSettled([
        api('/api/v1/analytics/overview'),
        api('/api/v1/work-orders'),
        api('/api/v1/inventory'),
        api('/api/v1/contracts/overview'),
        api('/api/v1/inventory/requisitions'),
      ]);
      if (results[0].status === 'fulfilled') setOverview(results[0].value.data);
      if (results[1].status === 'fulfilled') setOrders(results[1].value.data);
      if (results[2].status === 'fulfilled') setInventory(results[2].value.data);
      if (results[3].status === 'fulfilled') setContractOv(results[3].value.data);
      if (results[4].status === 'fulfilled') setReqs(results[4].value.data);
      const firstRejected = results.find(r => r.status === 'rejected') as PromiseRejectedResult | undefined;
      if (firstRejected) setError(firstRejected.reason?.message || 'Failed to load some data');
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  const wo = overview?.workOrders || {};
  const insights = useMemo(() => buildInsights(overview, orders, inventory), [overview, orders, inventory]);

  if (loading && !overview && activeTab === 'overview') return <Loading label="Loading analytics..." />;

  function exportReport() {
    downloadCsv('cafso-operations-report.csv', [
      ['Metric', 'Value'],
      ['Total assets', overview?.assets?.total ?? 0],
      ['Total work orders', wo.total ?? 0],
      ['Open work orders', wo.open ?? 0],
      ['Overdue work orders', wo.overdue ?? 0],
      ['Completed work orders', wo.completed ?? 0],
      ['SLA compliance %', wo.slaCompliancePct ?? 'N/A'],
      ['Average resolution hours', wo.avgResolutionHours ?? 'N/A'],
      ['MTBF days', wo.mtbfDays ?? 'N/A'],
      ['Active plans', overview?.plans?.active ?? 0],
      ['Overdue plans', overview?.plans?.overdue ?? 0],
      ['Low stock items', inventory.filter((i: any) => i.state !== 'OK').length],
      [],
      ['Code', 'Title', 'Asset', 'Priority', 'Status', 'Technician', 'Created', 'Completed'],
      ...orders.map((o) => [o.code, o.title, o.assetName || '', o.priority, o.status, o.assignedTechnician || '', o.createdAt, o.completedAt || '']),
    ]);
  }

  const reportTabProps: ReportTabProps = {
    overview, orders, inventory, contractOv, reqs, role,
  };

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Reports &amp; Analytics</h1><p>Operational KPIs, maintenance performance and decision support.</p></div>
        <div className="page-head-actions">
          <button className="btn btn-outline btn-sm" onClick={load}><Icon name="refresh" size={15} /> Refresh</button>
          <button className="btn btn-primary btn-sm" onClick={exportReport}><Icon name="download" size={15} /> Export report</button>
        </div>
      </div>
      {error && <Alert kind="error">{error}</Alert>}

      <div className="tabs">
        <button className={activeTab === 'overview' ? 'active' : ''} onClick={() => navigate('/reports')}>Overview</button>
        <button className={activeTab === 'operations' ? 'active' : ''} onClick={() => navigate('/reports/operations')}>Operations</button>
        <button className={activeTab === 'assets' ? 'active' : ''} onClick={() => navigate('/reports/assets')}>Assets</button>
        <button className={activeTab === 'maintenance' ? 'active' : ''} onClick={() => navigate('/reports/maintenance')}>Maintenance</button>
        {['ORG_ADMIN','INVENTORY_MANAGER','SUPERVISOR'].includes(role) && (
          <button className={activeTab === 'inventory' ? 'active' : ''} onClick={() => navigate('/reports/inventory')}>Inventory</button>
        )}
        {['ORG_ADMIN','CONTRACT_MANAGER','SUPERVISOR','MAINTENANCE_MANAGER'].includes(role) && (
          <button className={activeTab === 'sla' ? 'active' : ''} onClick={() => navigate('/reports/sla')}>SLA</button>
        )}
        {role === 'ORG_ADMIN' && (
          <button className={activeTab === 'custom' ? 'active' : ''} onClick={() => navigate('/reports/custom')}>Custom</button>
        )}
        {['ORG_ADMIN','INVENTORY_MANAGER'].includes(role) && (
          <button className={activeTab === 'procurement' ? 'active' : ''} onClick={() => navigate('/reports/procurement')}>Procurement</button>
        )}
      </div>

      {activeTab === 'overview' && (
        <>
          <div className="stats-grid">
            <StatCard label="SLA Compliance" value={percent(wo.slaCompliancePct)} sub={(wo.completed ?? 0) + ' completed jobs'} icon="check" tone="green" />
            <StatCard label="Average Repair Time" value={wo.avgResolutionHours != null ? wo.avgResolutionHours + ' h' : 'N/A'} sub="Mean time to resolve" icon="clock" tone="blue" />
            <StatCard label="MTBF" value={wo.mtbfDays != null ? wo.mtbfDays + ' days' : 'N/A'} sub="Mean time between failures" icon="plans" tone="violet" />
            <StatCard label="Overdue Work Orders" value={wo.overdue ?? 0} sub={wo.open ?? 0} icon="alert" tone="red" />
          </div>

          <div className="dash-grid">
            <section className="panel span-2">
              <div className="panel-head"><div><h3>Operational Insights</h3><p>Rule-based recommendations from your live records. A person must approve every action.</p></div></div>
              <div className="insight-list">
                {insights.map((ins, idx) => (
                  <div className={'insight insight-' + ins.tone} key={idx}>
                    <span className="insight-icon"><Icon name={ins.tone === 'success' ? 'check' : 'alert'} size={18} /></span>
                    <div><strong>{ins.title}</strong><p>{ins.text}</p></div>
                  </div>
                ))}
              </div>
            </section>

            <section className="panel">
              <div className="panel-head"><div><h3>Maintenance Plans</h3><p>Schedule compliance</p></div></div>
              <div className="kpi-list">
                <div><span>Active plans</span><strong>{overview?.plans?.active ?? 0}</strong></div>
                <div><span>Paused plans</span><strong>{overview?.plans?.paused ?? 0}</strong></div>
                <div><span>Overdue plans</span><strong>{overview?.plans?.overdue ?? 0}</strong></div>
                <div><span>Due in 7 days</span><strong>{overview?.plans?.dueSoon ?? 0}</strong></div>
                <div><span>High risk assets</span><strong>{overview?.assets?.highRisk ?? 0}</strong></div>
              </div>
            </section>

            <section className="panel span-2">
              <div className="panel-head"><div><h3>Technician Workload</h3><p>Open work orders by technician</p></div></div>
              {(overview?.technicians || []).length === 0 ? <div className="empty-inline">No active technicians.</div> : (
                <div className="workload-list">
                  {overview.technicians.map((t: any) => {
                    const max = Math.max(1, ...overview.technicians.map((x: any) => x.openWorkOrders ?? 0));
                    return (
                      <div className="workload-row" key={t.id || t.userId || t.name}>
                        <span className="workload-name">{t.fullName || t.name}</span>
                        <div className="pipeline-track"><div className="pipeline-fill fill-in_progress" style={{ width: Math.max(((t.openWorkOrders ?? 0) / max) * 100, t.openWorkOrders ? 5 : 0) + '%' }} /></div>
                        <strong>{t.openWorkOrders ?? 0} open</strong>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="panel">
              <div className="panel-head"><div><h3>Top Risk Assets</h3><p>Condition-based risk score</p></div></div>
              {(overview?.topRiskAssets || []).length === 0 ? <div className="empty-inline">No assets registered.</div> : (
                <div className="risk-list">
                  {overview.topRiskAssets.map((a: any) => (
                    <div key={a.id} className="risk-row">
                      <div><strong>{a.name}</strong><div className="muted small mono">{a.assetCode} · {a.condition}</div></div>
                      <span className={'risk risk-' + (a.riskScore >= 75 ? 'high' : a.riskScore >= 50 ? 'mid' : 'low')}>{a.riskScore}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="panel span-3">
              <div className="panel-head"><div><h3>Overdue Work Orders</h3><p>Open jobs past the SLA deadline</p></div></div>
              {(overview?.overdueWorkOrders || []).length === 0 ? <div className="empty-inline">No open work orders are overdue.</div> : (
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>#</th><th>Issue</th><th>Technician</th><th>Priority</th><th>Due</th><th>Status</th></tr></thead>
                    <tbody>
                      {overview.overdueWorkOrders.map((o: any) => (
                        <tr key={o.id}>
                          <td className="mono">{o.code}</td>
                          <td>{o.title}</td>
                          <td>{o.assignedTechnician || 'Unassigned'}</td>
                          <td><Badge value={o.priority} /></td>
                          <td className="text-danger">{formatDate(o.dueAt)}</td>
                          <td><Badge value={o.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      )}
      {activeTab === 'operations' && <OperationsReportTab {...reportTabProps} />}
      {activeTab === 'assets' && <AssetReportTab {...reportTabProps} />}
      {activeTab === 'maintenance' && <MaintenanceReportTab {...reportTabProps} />}
      {activeTab === 'inventory' && <InventoryReportTab {...reportTabProps} />}
      {activeTab === 'sla' && <SlaReportTab {...reportTabProps} />}
      {activeTab === 'custom' && <CustomReportTab {...reportTabProps} />}
      {activeTab === 'procurement' && <ProcurementReportTab {...reportTabProps} />}
    </div>
  );
}

// ─── Task 4.3 — OperationsReportTab ─────────────────────────────────────────

function OperationsReportTab({ overview, orders }: ReportTabProps) {
  const wo = overview?.workOrders || {};
  const statusOrder = ['REPORTED','ASSIGNED','ACCEPTED','IN_PROGRESS','SUBMITTED','RETURNED','COMPLETED'];
  const statusCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of statusOrder) map[s] = 0;
    for (const o of orders) if (map[o.status] !== undefined) map[o.status]++;
    return map;
  }, [orders]);
  const max = Math.max(1, ...Object.values(statusCounts));

  if (orders.length === 0) return <div className="panel"><EmptyState title="No work orders" text="No work order data to report on yet." /></div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="panel">
        <div className="panel-head"><div><h3>Work Order Pipeline</h3><p>Orders by current status</p></div></div>
        <div className="pipeline">
          {statusOrder.map(s => {
            const count = statusCounts[s];
            const pct = Math.round((count / max) * 100);
            return (
              <div className="pipeline-row" key={s}>
                <span className="pipeline-label"><Badge value={s} /></span>
                <div className="pipeline-track"><div className={'pipeline-fill fill-' + s.toLowerCase()} style={{ width: Math.max(pct, count ? 4 : 0) + '%' }} /></div>
                <strong>{count}</strong>
              </div>
            );
          })}
        </div>
      </div>
      <div className="panel">
        <div className="panel-head"><div><h3>KPI Summary</h3></div><button className="btn btn-outline btn-sm" onClick={() => downloadCsv('cafso-operations-report.csv', [['Metric','Value'],['Total',wo.total??0],['Open',wo.open??0],['Completed',wo.completed??0],['Overdue',wo.overdue??0],['Avg Resolution (h)',wo.avgResolutionHours??'N/A'],['MTBF (days)',wo.mtbfDays??'N/A'],['SLA Compliance %',wo.slaCompliancePct??'N/A']])}><Icon name="download" size={15} /> Export CSV</button></div>
        <div className="kpi-list">
          <div><span>Total Work Orders</span><strong>{wo.total ?? 0}</strong></div>
          <div><span>Open</span><strong>{wo.open ?? 0}</strong></div>
          <div><span>Completed</span><strong>{wo.completed ?? 0}</strong></div>
          <div><span>Overdue</span><strong className={wo.overdue ? 'text-danger' : ''}>{wo.overdue ?? 0}</strong></div>
          <div><span>Avg Resolution Time</span><strong>{wo.avgResolutionHours != null ? wo.avgResolutionHours + ' h' : 'N/A'}</strong></div>
          <div><span>MTBF</span><strong>{wo.mtbfDays != null ? wo.mtbfDays + ' days' : 'N/A'}</strong></div>
          <div><span>SLA Compliance</span><strong>{wo.slaCompliancePct != null ? wo.slaCompliancePct + '%' : 'N/A'}</strong></div>
        </div>
      </div>
      {(overview?.overdueWorkOrders || []).length > 0 && (
        <div className="panel">
          <div className="panel-head"><div><h3>Overdue Work Orders</h3></div></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>#</th><th>Issue</th><th>Technician</th><th>Priority</th><th>Due</th><th>Status</th></tr></thead>
              <tbody>
                {overview.overdueWorkOrders.map((o: any) => (
                  <tr key={o.id}><td className="mono">{o.code}</td><td>{o.title}</td><td>{o.assignedTechnician || 'Unassigned'}</td><td><Badge value={o.priority} /></td><td className="text-danger">{formatDate(o.dueAt)}</td><td><Badge value={o.status} /></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Task 4.6 — AssetReportTab ───────────────────────────────────────────────

const CONDITION_ORDER = ['EXCELLENT','GOOD','FAIR','POOR','CRITICAL'];
function AssetReportTab({ overview }: ReportTabProps) {
  const [assets, setAssets] = useState<any[]>([]);
  const [assetsLoading, setAssetsLoading] = useState(true);
  const [assetsError, setAssetsError] = useState('');

  useEffect(() => {
    setAssetsLoading(true); setAssetsError('');
    api('/api/v1/assets')
      .then(res => { setAssets(res.data); setAssetsLoading(false); })
      .catch((err: any) => { setAssetsError(err.message); setAssetsLoading(false); });
  }, []);

  const conditionDist = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of CONDITION_ORDER) map[c] = 0;
    for (const a of assets) if (map[a.condition] !== undefined) map[a.condition]++;
    return CONDITION_ORDER.map(c => ({ condition: c, count: map[c], pct: assets.length ? Math.round((map[c] / assets.length) * 100) : 0 }));
  }, [assets]);

  const categoryGroups = useMemo(() => {
    const map: Record<string, number> = {};
    for (const a of assets) map[a.category] = (map[a.category] || 0) + 1;
    return Object.entries(map).map(([cat, count]) => ({ cat, count })).sort((a, b) => b.count - a.count);
  }, [assets]);

  if (assetsLoading) return <Loading />;
  if (assetsError) return <Alert kind="error">{assetsError}</Alert>;
  if (assets.length === 0) return <div className="panel"><EmptyState title="No assets" text="Register assets to generate asset reports." /></div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="panel">
        <div className="panel-head"><div><h3>Condition Distribution</h3></div><button className="btn btn-outline btn-sm" onClick={() => downloadCsv('cafso-asset-report.csv', [['Condition','Count','%',...CONDITION_ORDER.map(() => '')], ...conditionDist.map(d => [d.condition, d.count, d.pct + '%']), [], ['Code','Name','Category','Condition','Status','Risk'], ...assets.map(a => [a.assetCode, a.name, a.category, a.condition, a.status, a.riskScore])])}><Icon name="download" size={15} /> Export CSV</button></div>
        <div className="asset-status-list">
          {conditionDist.map(d => (
            <div key={d.condition} className="status-line">
              <span className={'dot dot-' + d.condition.toLowerCase()} />
              <span className="status-line-label">{titleCase(d.condition)}</span>
              <div className="status-line-track"><div className="status-line-fill" style={{ width: d.pct + '%', background: d.condition === 'CRITICAL' || d.condition === 'POOR' ? 'var(--red)' : d.condition === 'FAIR' ? 'var(--amber)' : 'var(--green)' }} /></div>
              <strong>{d.pct}%</strong><small>{d.count}</small>
            </div>
          ))}
        </div>
      </div>
      <div className="dash-grid">
        <div className="panel">
          <div className="panel-head"><div><h3>Top Risk Assets</h3></div></div>
          <div className="risk-list">
            {(overview?.topRiskAssets || []).map((a: any) => (
              <div key={a.id} className="risk-row">
                <div><strong>{a.name}</strong><div className="muted small mono">{a.assetCode} · {a.condition}</div></div>
                <span className={'risk risk-' + (a.riskScore >= 75 ? 'high' : a.riskScore >= 50 ? 'mid' : 'low')}>{a.riskScore}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="panel">
          <div className="panel-head"><div><h3>By Category</h3></div></div>
          <div className="kpi-list">
            {categoryGroups.map(g => <div key={g.cat}><span>{titleCase(g.cat)}</span><strong>{g.count}</strong></div>)}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Task 4.8 — MaintenanceReportTab ────────────────────────────────────────

function MaintenanceReportTab({ overview }: ReportTabProps) {
  const plans = overview?.plans || {};
  const active = plans.active ?? 0;
  const overdue = plans.overdue ?? 0;
  const dueSoon = plans.dueSoon ?? 0;
  const compliancePct = active > 0 ? Math.max(0, Math.min(100, Math.round(((active - overdue) / active) * 100))) : null;
  if (active === 0) return <div className="panel"><EmptyState title="No maintenance plans" text="Create maintenance plans to generate maintenance reports." /></div>;
  return (
    <div className="panel">
      <div className="panel-head"><div><h3>Maintenance Plan Compliance</h3></div><button className="btn btn-outline btn-sm" onClick={() => downloadCsv('cafso-maintenance-report.csv', [['Metric','Value'],['Active Plans',active],['Overdue Plans',overdue],['Due Within 7 Days',dueSoon],['Compliance %',compliancePct ?? 'N/A']])}><Icon name="download" size={15} /> Export CSV</button></div>
      <div className="kpi-list">
        <div><span>Active Plans</span><strong>{active}</strong></div>
        <div><span>Overdue Plans</span><strong className={overdue > 0 ? 'text-danger' : ''}>{overdue}</strong></div>
        <div><span>Due Within 7 Days</span><strong className={dueSoon > 0 ? 'text-warning' : ''}>{dueSoon}</strong></div>
        <div><span>Compliance</span><strong className={compliancePct != null && compliancePct < 80 ? 'text-danger' : compliancePct != null && compliancePct < 95 ? 'text-warning' : 'text-success'}>{compliancePct != null ? compliancePct + '%' : 'N/A'}</strong></div>
      </div>
      {overdue > 0 && <div className="alert alert-warning" style={{ marginTop: 14 }}>{overdue} maintenance plan{overdue > 1 ? 's are' : ' is'} overdue. <a href="/plans">Review Maintenance Plans →</a></div>}
    </div>
  );
}

// ─── Task 4.10 — InventoryReportTab ─────────────────────────────────────────

function InventoryReportTab({ inventory }: ReportTabProps) {
  const summary = useMemo(() => ({ ok: inventory.filter(i => i.state === 'OK').length, low: inventory.filter(i => i.state === 'LOW').length, out: inventory.filter(i => i.state === 'OUT').length }), [inventory]);
  const lowStock = useMemo(() => inventory.filter(i => i.state !== 'OK'), [inventory]);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="panel">
        <div className="panel-head"><div><h3>Stock Status Summary</h3></div><button className="btn btn-outline btn-sm" onClick={() => downloadCsv('cafso-inventory-report.csv', [['Status','Count'],['OK',summary.ok],['Low',summary.low],['Out of Stock',summary.out],[],['SKU','Name','On Hand','Available','Reorder Level','State'],...inventory.map(i => [i.sku,i.name,i.onHand,i.available,i.reorderLevel,i.state])])}><Icon name="download" size={15} /> Export CSV</button></div>
        <div className="kpi-list">
          <div><span>OK</span><strong className="text-success">{summary.ok}</strong></div>
          <div><span>Low Stock</span><strong className={summary.low > 0 ? 'text-warning' : ''}>{summary.low}</strong></div>
          <div><span>Out of Stock</span><strong className={summary.out > 0 ? 'text-danger' : ''}>{summary.out}</strong></div>
        </div>
      </div>
      <div className="panel">
        <div className="panel-head"><div><h3>Low Stock Items</h3></div></div>
        {lowStock.length === 0 ? <div className="empty-inline">All stock levels are healthy.</div> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>SKU</th><th>Name</th><th>On Hand</th><th>Available</th><th>Reorder At</th><th>Status</th></tr></thead>
              <tbody>
                {lowStock.map(i => <tr key={i.id}><td className="mono">{i.sku}</td><td><strong>{i.name}</strong></td><td>{i.onHand}</td><td className={i.available <= 0 ? 'text-danger' : 'text-warning'}>{i.available}</td><td>{i.reorderLevel}</td><td><Badge value={i.state} /></td></tr>)}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Task 4.12 — SlaReportTab ────────────────────────────────────────────────

function SlaReportTab({ contractOv }: ReportTabProps) {
  const sla = contractOv?.sla || {};
  const breached = contractOv?.breachedWorkOrders || [];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="panel">
        <div className="panel-head"><div><h3>SLA Performance</h3></div><button className="btn btn-outline btn-sm" onClick={() => downloadCsv('cafso-sla-report.csv', [['Metric','Value'],['Compliance %',sla.compliancePct??'N/A'],['Open SLA Work Orders',sla.open??0],['Breached Open',sla.breachedOpen??0],['Completed Under Contract',sla.completed??0],[],['Code','Title','Contract','Asset','Priority','Due'],...breached.map((w: any) => [w.code,w.title,w.contractCode,w.assetName||'',w.priority,w.dueAt||''])])}><Icon name="download" size={15} /> Export CSV</button></div>
        <div className="kpi-list">
          <div><span>SLA Compliance</span><strong className={sla.compliancePct != null && sla.compliancePct < 95 ? 'text-warning' : 'text-success'}>{sla.compliancePct != null ? sla.compliancePct + '%' : 'N/A'}</strong></div>
          <div><span>Open SLA Work Orders</span><strong>{sla.open ?? 0}</strong></div>
          <div><span>Breached Open</span><strong className={sla.breachedOpen > 0 ? 'text-danger' : ''}>{sla.breachedOpen ?? 0}</strong></div>
        </div>
      </div>
      <div className="panel">
        <div className="panel-head"><div><h3>Breached Work Orders</h3></div></div>
        {breached.length === 0 ? <div className="empty-inline">No open SLA breaches.</div> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>#</th><th>Issue</th><th>Contract</th><th className="hide-sm">Asset</th><th>Priority</th><th>Due</th></tr></thead>
              <tbody>
                {breached.map((w: any) => <tr key={w.id}><td className="mono">{w.code}</td><td><strong>{w.title}</strong></td><td className="mono small">{w.contractCode}</td><td className="hide-sm">{w.assetName||'—'}</td><td><Badge value={w.priority} /></td><td className="text-danger">{formatDate(w.dueAt)}</td></tr>)}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Task 4.14 — CustomReportTab ─────────────────────────────────────────────

const WO_STATUSES_CUSTOM = ['REPORTED','ASSIGNED','ACCEPTED','IN_PROGRESS','SUBMITTED','RETURNED','COMPLETED'];
const WO_PRIORITIES_CUSTOM = ['CRITICAL','HIGH','MEDIUM','LOW'];
const ASSET_CONDITIONS = ['EXCELLENT','GOOD','FAIR','POOR','CRITICAL'];
const ASSET_STATUSES_CUSTOM = ['OPERATIONAL','UNDER_MAINTENANCE','OUT_OF_SERVICE','RETIRED'];
const INV_STATES = ['OK','LOW','OUT'];

function CustomReportTab({ orders, inventory }: ReportTabProps) {
  const [dataType, setDataType] = useState<'work-orders'|'assets'|'inventory'>('work-orders');
  const [assets, setAssets] = useState<any[]>([]);
  const [woStatusFilter, setWoStatusFilter] = useState<string[]>([]);
  const [woPriorityFilter, setWoPriorityFilter] = useState<string[]>([]);
  const [woFrom, setWoFrom] = useState('');
  const [woTo, setWoTo] = useState('');
  const [assetCondFilter, setAssetCondFilter] = useState<string[]>([]);
  const [assetStatusFilter, setAssetStatusFilter] = useState<string[]>([]);
  const [invStateFilter, setInvStateFilter] = useState<string[]>([]);
  const [previewRows, setPreviewRows] = useState<any[]>([]);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    if (dataType === 'assets') api('/api/v1/assets').then(r => setAssets(r.data)).catch(() => {});
  }, [dataType]);

  function toggle(arr: string[], setArr: (v: string[]) => void, val: string) {
    setArr(arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val]);
  }

  function getFiltered() {
    if (dataType === 'work-orders') {
      return orders.filter(o => {
        if (woStatusFilter.length && !woStatusFilter.includes(o.status)) return false;
        if (woPriorityFilter.length && !woPriorityFilter.includes(o.priority)) return false;
        if (woFrom && o.createdAt && o.createdAt.slice(0, 10) < woFrom) return false;
        if (woTo && o.createdAt && o.createdAt.slice(0, 10) > woTo) return false;
        return true;
      });
    }
    if (dataType === 'assets') {
      return assets.filter(a => {
        if (assetCondFilter.length && !assetCondFilter.includes(a.condition)) return false;
        if (assetStatusFilter.length && !assetStatusFilter.includes(a.status)) return false;
        return true;
      });
    }
    return inventory.filter(i => !invStateFilter.length || invStateFilter.includes(i.state));
  }

  function preview() { setPreviewRows(getFiltered().slice(0, 5)); setShowPreview(true); }
  function download() {
    const filtered = getFiltered();
    if (dataType === 'work-orders') downloadCsv('cafso-custom-report.csv', [['Code','Title','Asset','Priority','Status','Created','Completed'], ...filtered.map(o => [o.code,o.title,o.assetName||'',o.priority,o.status,o.createdAt,o.completedAt||''])]);
    else if (dataType === 'assets') downloadCsv('cafso-custom-report.csv', [['Code','Name','Category','Condition','Status','Risk'], ...filtered.map(a => [a.assetCode,a.name,a.category,a.condition,a.status,a.riskScore])]);
    else downloadCsv('cafso-custom-report.csv', [['SKU','Name','On Hand','Available','Reorder Level','State'], ...filtered.map(i => [i.sku,i.name,i.onHand,i.available,i.reorderLevel,i.state])]);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="panel">
        <div className="panel-head"><div><h3>Custom Report Builder</h3><p>Select a data type, apply filters, preview and download.</p></div></div>
        <div className="form-stack">
          <label className="field"><span>Data type</span>
            <select value={dataType} onChange={e => { setDataType(e.target.value as any); setShowPreview(false); }} style={{ width: 'auto' }}>
              <option value="work-orders">Work Orders</option>
              <option value="assets">Assets</option>
              <option value="inventory">Inventory</option>
            </select>
          </label>
          {dataType === 'work-orders' && (
            <>
              <div className="form-grid-2">
                <label className="field"><span>From</span><input type="date" value={woFrom} onChange={e => setWoFrom(e.target.value)} /></label>
                <label className="field"><span>To</span><input type="date" value={woTo} onChange={e => setWoTo(e.target.value)} /></label>
              </div>
              <div className="form-grid-2">
                <div className="field"><span>Status</span><div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingTop: 4 }}>{WO_STATUSES_CUSTOM.map(s => <label key={s} style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: '.8rem' }}><input type="checkbox" checked={woStatusFilter.includes(s)} onChange={() => toggle(woStatusFilter, setWoStatusFilter, s)} style={{ width: 'auto' }} />{titleCase(s)}</label>)}</div></div>
                <div className="field"><span>Priority</span><div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingTop: 4 }}>{WO_PRIORITIES_CUSTOM.map(p => <label key={p} style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: '.8rem' }}><input type="checkbox" checked={woPriorityFilter.includes(p)} onChange={() => toggle(woPriorityFilter, setWoPriorityFilter, p)} style={{ width: 'auto' }} />{titleCase(p)}</label>)}</div></div>
              </div>
            </>
          )}
          {dataType === 'assets' && (
            <div className="form-grid-2">
              <div className="field"><span>Condition</span><div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingTop: 4 }}>{ASSET_CONDITIONS.map(c => <label key={c} style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: '.8rem' }}><input type="checkbox" checked={assetCondFilter.includes(c)} onChange={() => toggle(assetCondFilter, setAssetCondFilter, c)} style={{ width: 'auto' }} />{titleCase(c)}</label>)}</div></div>
              <div className="field"><span>Status</span><div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingTop: 4 }}>{ASSET_STATUSES_CUSTOM.map(s => <label key={s} style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: '.8rem' }}><input type="checkbox" checked={assetStatusFilter.includes(s)} onChange={() => toggle(assetStatusFilter, setAssetStatusFilter, s)} style={{ width: 'auto' }} />{titleCase(s)}</label>)}</div></div>
            </div>
          )}
          {dataType === 'inventory' && (
            <div className="field"><span>State</span><div style={{ display: 'flex', gap: 12, paddingTop: 4 }}>{INV_STATES.map(s => <label key={s} style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: '.8rem' }}><input type="checkbox" checked={invStateFilter.includes(s)} onChange={() => toggle(invStateFilter, setInvStateFilter, s)} style={{ width: 'auto' }} />{s}</label>)}</div></div>
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-outline btn-sm" onClick={preview}>Preview (5 rows)</button>
            <button className="btn btn-primary btn-sm" onClick={download}><Icon name="download" size={15} /> Download CSV</button>
          </div>
        </div>
      </div>
      {showPreview && (
        <div className="panel">
          <div className="panel-head"><div><h3>Preview — first {previewRows.length} rows</h3></div></div>
          {previewRows.length === 0 ? <div className="empty-inline">No records match the selected filters.</div> : (
            <div className="table-wrap">
              <table>
                <thead><tr>{Object.keys(previewRows[0]).slice(0, 6).map(k => <th key={k}>{k}</th>)}</tr></thead>
                <tbody>{previewRows.map((r, i) => <tr key={i}>{Object.values(r).slice(0, 6).map((v, j) => <td key={j}>{String(v ?? '')}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Task 4.16 — ProcurementReportTab ───────────────────────────────────────

const REQ_STATUSES_REPORT = ['REQUESTED','APPROVED','ORDERED','RECEIVED','REJECTED'];
function ProcurementReportTab({ reqs }: ReportTabProps) {
  const [statusFilter, setStatusFilter] = useState('');
  const summary = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of REQ_STATUSES_REPORT) map[s] = 0;
    for (const r of reqs) if (map[r.status] !== undefined) map[r.status]++;
    return map;
  }, [reqs]);
  const filtered = useMemo(() => {
    const sorted = [...reqs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return statusFilter ? sorted.filter(r => r.status === statusFilter) : sorted;
  }, [reqs, statusFilter]);
  if (reqs.length === 0) return <div className="panel"><EmptyState title="No requisitions" text="No purchase requisitions have been created yet." /></div>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="panel">
        <div className="panel-head"><div><h3>Requisition Summary</h3></div><button className="btn btn-outline btn-sm" onClick={() => downloadCsv('cafso-procurement-report.csv', [['Status','Count'],...REQ_STATUSES_REPORT.map(s => [s,summary[s]]),[],['Date','SKU','Item','Qty','Unit','Status','Requested By'],...reqs.sort((a,b) => b.createdAt.localeCompare(a.createdAt)).map(r => [r.createdAt.slice(0,10),r.itemSku,r.itemName,r.quantity,r.itemUnit,r.status,r.requestedBy||''])])}><Icon name="download" size={15} /> Export CSV</button></div>
        <div className="kpi-list">
          {REQ_STATUSES_REPORT.map(s => <div key={s}><span>{titleCase(s)}</span><strong>{summary[s]}</strong></div>)}
        </div>
      </div>
      <div className="panel">
        <div className="panel-head"><div><h3>Requisition List</h3></div>
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ width: 'auto' }} aria-label="Filter by status">
            <option value="">All statuses</option>
            {REQ_STATUSES_REPORT.map(s => <option key={s} value={s}>{titleCase(s)}</option>)}
          </select>
        </div>
        {filtered.length === 0 ? <div className="empty-inline">No requisitions match the selected filter.</div> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th className="hide-sm">Date</th><th>SKU</th><th>Item</th><th>Qty</th><th className="hide-sm">Unit</th><th>Status</th><th className="hide-sm">Requested By</th></tr></thead>
              <tbody>
                {filtered.map(r => <tr key={r.id}><td className="hide-sm small">{r.createdAt.slice(0,10)}</td><td className="mono">{r.itemSku}</td><td><strong>{r.itemName}</strong></td><td>{r.quantity}</td><td className="hide-sm">{r.itemUnit}</td><td><Badge value={r.status} /></td><td className="hide-sm">{r.requestedBy||'—'}</td></tr>)}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
