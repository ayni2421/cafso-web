import React, { useEffect, useMemo, useState } from 'react';
import { api, downloadCsv } from '../lib/api';
import { Alert, Badge, Loading, StatCard } from '../components/ui';
import { Icon } from '../components/Icon';
import { formatDate, percent } from '../lib/format';

export default function Reports() {
  const [overview, setOverview] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true); setError('');
    try {
      const [o, w, i] = await Promise.all([api('/api/v1/analytics/overview'), api('/api/v1/work-orders'), api('/api/v1/inventory')]);
      setOverview(o.data); setOrders(w.data); setInventory(i.data);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  const wo = overview?.workOrders || {};
  const insights = useMemo(() => {
    const list: { tone: string; title: string; text: string }[] = [];
    const methodCounts: Record<string, number> = {};
    for (const j of orders) if (j.assetName) methodCounts[j.assetName] = (methodCounts[j.assetName] || 0) + 1;
    const topAsset = Object.entries(methodCounts).sort((a, b) => b[1] - a[1])[0];
    if (topAsset && topAsset[1] >= 2) list.push({ tone: 'warning', title: 'Repeated faults: ' + topAsset[0], text: topAsset[0] + ' has ' + topAsset[1] + ' work orders. Review the root cause before more failures occur.' });
    const risky = (overview?.topRiskAssets || []).filter((a: any) => a.riskScore >= 75);
    if (risky.length) list.push({ tone: 'danger', title: risky.length + ' high-risk asset(s)', text: 'Assets in poor or critical condition: ' + risky.map((a: any) => a.name).slice(0, 3).join(', ') + '. Plan repair or replacement.' });
    if ((wo.overdue ?? 0) > 0) list.push({ tone: 'danger', title: wo.overdue + ' overdue work order(s)', text: 'Open jobs passed their SLA deadline. Reassign or escalate them to protect SLA compliance.' });
    const low = inventory.filter((i: any) => i.state !== 'OK');
    if (low.length) list.push({ tone: 'warning', title: low.length + ' item(s) need reorder', text: low.map((i: any) => i.sku + ' (' + i.available + ' available)').slice(0, 4).join(', ') + '.' });
    if (!list.length) list.push({ tone: 'success', title: 'No urgent operational risks', text: 'SLA, stock levels and asset risk are within normal ranges.' });
    return list;
  }, [overview, orders, inventory]);

  if (loading && !overview) return <Loading label="Loading analytics..." />;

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
    </div>
  );
}
