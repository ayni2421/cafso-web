import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { Alert, Loading } from '../components/ui';
import { Icon } from '../components/Icon';

// buildInsights: rule-based insight generator (same logic as Reports.tsx overview tab)
export function buildInsights(overview: any, orders: any[], inventory: any[]): { tone: string; title: string; text: string }[] {
  const list: { tone: string; title: string; text: string }[] = [];
  const wo = overview?.workOrders || {};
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
}

export default function Insights({ initialTab }: { initialTab?: string } = {}) {
  const [overview, setOverview] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);

  async function load() {
    setLoading(true); setErrors([]);
    const results = await Promise.allSettled([
      api('/api/v1/analytics/overview'),
      api('/api/v1/work-orders'),
      api('/api/v1/inventory'),
    ]);
    const errs: string[] = [];
    if (results[0].status === 'fulfilled') setOverview(results[0].value.data); else errs.push('Could not load analytics overview.');
    if (results[1].status === 'fulfilled') setOrders(results[1].value.data); else errs.push('Could not load work orders.');
    if (results[2].status === 'fulfilled') setInventory(results[2].value.data); else errs.push('Could not load inventory.');
    setErrors(errs);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  const insights = useMemo(() => buildInsights(overview, orders, inventory), [overview, orders, inventory]);

  const plans = overview?.plans || {};
  const active = plans.active ?? 0;
  const overdue = plans.overdue ?? 0;
  const compliancePct = active > 0 ? Math.max(0, Math.min(100, Math.round(((active - overdue) / active) * 100))) : null;

  const topRisk = overview?.topRiskAssets || [];
  const riskDist = {
    high: topRisk.filter((a: any) => a.riskScore >= 75).length,
    mid: topRisk.filter((a: any) => a.riskScore >= 50 && a.riskScore < 75).length,
    low: topRisk.filter((a: any) => a.riskScore < 50).length,
  };

  const highlighted = initialTab || 'overview';

  if (loading) return <Loading label="Loading Smart Insights..." />;

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Smart Insights</h1><p>Data-driven operational health, maintenance compliance and risk analysis.</p></div>
        <div className="page-head-actions">
          <button className="btn btn-outline btn-sm" onClick={load}><Icon name="refresh" size={15} /> Refresh</button>
        </div>
      </div>
      {errors.map((e, i) => <Alert key={i} kind="error">{e}</Alert>)}

      <div className="dash-grid">
        <section className={'panel' + (highlighted === 'overview' ? ' panel--highlighted' : '')}>
          <div className="panel-head"><div><h3>AI Overview</h3><p>Top risk assets and overdue trends</p></div></div>
          <div className="kpi-list">
            <div><span>Overdue Work Orders</span><strong className={(overview?.workOrders?.overdue ?? 0) > 0 ? 'text-danger' : ''}>{overview?.workOrders?.overdue ?? 0}</strong></div>
            <div><span>High Risk Assets</span><strong className={(overview?.assets?.highRisk ?? 0) > 0 ? 'text-warning' : ''}>{overview?.assets?.highRisk ?? 0}</strong></div>
          </div>
          <div style={{ marginTop: 12 }}>
            <div className="section-title">Top Risk Assets</div>
            {topRisk.length === 0 ? <div className="empty-inline">No risk data available.</div> : (
              <div className="risk-list">
                {topRisk.slice(0, 5).map((a: any) => (
                  <div key={a.id} className="risk-row">
                    <div><strong>{a.name}</strong><div className="muted small mono">{a.assetCode}</div></div>
                    <span className={'risk risk-' + (a.riskScore >= 75 ? 'high' : a.riskScore >= 50 ? 'mid' : 'low')}>{a.riskScore}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className={'panel' + (highlighted === 'maintenance' ? ' panel--highlighted' : '')}>
          <div className="panel-head"><div><h3>Maintenance Insights</h3><p>Plan compliance and schedule health</p></div></div>
          <div className="kpi-list">
            <div><span>Active Plans</span><strong>{active}</strong></div>
            <div><span>Overdue Plans</span><strong className={overdue > 0 ? 'text-danger' : ''}>{overdue}</strong></div>
            <div><span>Due Within 7 Days</span><strong className={(plans.dueSoon ?? 0) > 0 ? 'text-warning' : ''}>{plans.dueSoon ?? 0}</strong></div>
            <div><span>Compliance</span><strong className={compliancePct != null && compliancePct < 95 ? 'text-warning' : 'text-success'}>{compliancePct != null ? compliancePct + '%' : 'N/A'}</strong></div>
          </div>
          {overdue > 0 && <div className="alert alert-warning" style={{ marginTop: 12 }}>{overdue} plan{overdue > 1 ? 's are' : ' is'} overdue. <a href="/plans">Review Maintenance Plans →</a></div>}
        </section>

        <section className={'panel' + (highlighted === 'asset-risk' ? ' panel--highlighted' : '')}>
          <div className="panel-head"><div><h3>Asset Risk Analysis</h3><p>Risk score distribution</p></div></div>
          <div className="kpi-list">
            <div><span>High Risk (≥75)</span><strong className={riskDist.high > 0 ? 'text-danger' : ''}>{riskDist.high}</strong></div>
            <div><span>Medium Risk (50–74)</span><strong className={riskDist.mid > 0 ? 'text-warning' : ''}>{riskDist.mid}</strong></div>
            <div><span>Low Risk (&lt;50)</span><strong className="text-success">{riskDist.low}</strong></div>
          </div>
        </section>

        <section className={'panel' + (highlighted === 'recommendations' ? ' panel--highlighted' : '')}>
          <div className="panel-head"><div><h3>Operational Recommendations</h3><p>Rule-based guidance from live records</p></div></div>
          <div className="insight-list">
            {insights.map((ins, idx) => (
              <div className={'insight insight-' + ins.tone} key={idx}>
                <span className="insight-icon"><Icon name={ins.tone === 'success' ? 'check' : 'alert'} size={18} /></span>
                <div><strong>{ins.title}</strong><p>{ins.text}</p></div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
