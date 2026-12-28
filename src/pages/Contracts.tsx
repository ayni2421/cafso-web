import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Alert, Badge, EmptyState, Loading, Modal, StatCard, Toast } from '../components/ui';
import { Icon } from '../components/Icon';

import { formatDate, formatDateTime, percent, titleCase } from '../lib/format';

interface ContractTabProps {
  contracts: any[];
  overview: any;
  assets: any[];
  canManage: boolean;
  onToast: (msg: string) => void;
  onDetail: (id: string) => void;
  onNewContract: () => void;
  navigate: (to: string) => void;
}

const PRIORITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
const CONTRACT_PRIORITIES = PRIORITIES;

// Pure derivations shared by the Contracts tabs and the property tests.
export const filterServiceAgreements = (contracts: any[]) =>
  contracts.filter((c) => c.contractType === 'SERVICE' || c.contractType === 'WARRANTY');

export const filterActiveContracts = (contracts: any[]) =>
  contracts.filter((c) => c.status === 'ACTIVE' || c.status === 'EXPIRING');

export const filterExpiringContracts = (contracts: any[]) =>
  contracts.filter((c) => ['ACTIVE', 'EXPIRING', 'EXPIRED'].includes(c.status));

export const sortContractsByEndDate = (contracts: any[]) =>
  [...contracts].sort((a, b) => String(a.endDate).localeCompare(String(b.endDate)));

const CONTRACT_TYPES = ['MAINTENANCE', 'SERVICE', 'LEASE', 'WARRANTY', 'INSPECTION', 'OTHER'];
const STATUS_FILTERS = ['', 'ACTIVE', 'EXPIRING', 'EXPIRED', 'SCHEDULED', 'TERMINATED'];
const DEFAULT_SLA: Record<string, { responseHours: number; resolutionHours: number }> = {
  CRITICAL: { responseHours: 1, resolutionHours: 4 },
  HIGH: { responseHours: 2, resolutionHours: 8 },
  MEDIUM: { responseHours: 4, resolutionHours: 24 },
  LOW: { responseHours: 8, resolutionHours: 72 },
};

const money = (value: number | null | undefined, currency?: string) =>
  value == null ? '—' : (currency || 'USD') + ' ' + Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 });


export default function Contracts({ initialTab }: { initialTab?: string } = {}) {
  const { role } = useAuth();
  const navigate = useNavigate();
  const canManage = ['ORG_ADMIN', 'CONTRACT_MANAGER'].includes(role);
  const [contracts, setContracts] = useState<any[]>([]);
  const [overview, setOverview] = useState<any>(null);
  const [assets, setAssets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);

  async function load() {
    setLoading(true); setError('');
    try {
      const [c, o, a] = await Promise.all([
        api('/api/v1/contracts'),
        api('/api/v1/contracts/overview'),
        api('/api/v1/assets'),
      ]);
      setContracts(c.data); setOverview(o.data); setAssets(a.data);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => contracts.filter((c) => {
    const q = search.trim().toLowerCase();
    const matchQ = !q || [c.contractCode, c.title, c.vendorName].some((v) => String(v || '').toLowerCase().includes(q));
    return matchQ && (!statusFilter || c.status === statusFilter);
  }), [contracts, search, statusFilter]);

  function upsertContract(updated: any, message: string) {
    setContracts((list) => list.map((c) => c.id === updated.id ? { ...c, ...updated } : c));
    setToast(message);
    api('/api/v1/contracts/overview').then((o) => setOverview(o.data)).catch(() => {});
  }

  const activeTab = initialTab || 'contracts';
  const contractTabProps: ContractTabProps = {
    contracts, overview, assets, canManage,
    onToast: setToast,
    onDetail: (id) => setDetailId(id),
    onNewContract: () => setNewOpen(true),
    navigate,
  };
  const counts = overview?.contracts || {};
  const sla = overview?.sla || {};

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Contracts &amp; SLA</h1>
          <p>Service contracts, linked assets, SLA deadlines and renewals.</p>
        </div>
        <div className="page-head-actions">
          <button className="btn btn-outline btn-sm" onClick={load}><Icon name="refresh" size={15} /> Refresh</button>
          {activeTab === 'contracts' && canManage && <button className="btn btn-primary btn-sm" onClick={() => setNewOpen(true)}><Icon name="plus" size={15} /> New Contract</button>}
        </div>
      </div>
      {error && <Alert kind="error">{error}</Alert>}
      <Toast message={toast} onClose={() => setToast('')} />
      <div className="tabs">
        <button className={activeTab === 'contracts' ? 'active' : ''} onClick={() => navigate('/contracts')}>Contracts</button>
        <button className={activeTab === 'agreements' ? 'active' : ''} onClick={() => navigate('/contracts/agreements')}>Service Agreements</button>
        <button className={activeTab === 'sla-policies' ? 'active' : ''} onClick={() => navigate('/contracts/sla-policies')}>SLA Policies</button>
        {['ORG_ADMIN','CONTRACT_MANAGER','SUPERVISOR','MAINTENANCE_MANAGER'].includes(role) && (
          <button className={activeTab === 'sla-monitoring' ? 'active' : ''} onClick={() => navigate('/contracts/sla-monitoring')}>SLA Monitoring</button>
        )}
        <button className={activeTab === 'expiry' ? 'active' : ''} onClick={() => navigate('/contracts/expiry')}>Contract Expiry</button>
      </div>

      {activeTab === 'contracts' && (
      <>
      <div className="stats-grid">
        <StatCard label="Total Contracts" value={counts.total ?? 0} sub={(counts.active ?? 0) + ' active · ' + (counts.terminated ?? 0) + ' terminated'} icon="contracts" tone="blue" />
        <StatCard label="Expiring Soon" value={counts.expiringSoon ?? 0} sub={(counts.expired ?? 0) + ' expired · ends within 30 days'} icon="clock" tone="amber" />
        <StatCard label="Open SLA Breaches" value={sla.breachedOpen ?? 0} sub={(sla.open ?? 0) + ((sla.open ?? 0) === 1 ? ' open contract work order' : ' open contract work orders')} icon="alert" tone="red" />
        <StatCard label="SLA Compliance" value={percent(sla.compliancePct)} sub={(sla.completed ?? 0) + ' completed under contract'} icon="check" tone="green" />
      </div>

      {overview && overview.renewalsDue.length > 0 && (
        <section className="panel" style={{ marginBottom: 18 }}>
          <div className="panel-head"><div><h3>Renewals &amp; Expiry Watch</h3><p>Contracts by end date</p></div></div>
          <div className="queue-list">
            {overview.renewalsDue.map((c: any) => (
              <button key={c.id} className="queue-item" onClick={() => setDetailId(c.id)}>
                <div>
                  <strong>{c.contractCode} · {c.title}</strong>
                  <div className="muted small">{c.vendorName || 'No vendor'} · Ends {formatDate(c.endDate)} · {c.daysToExpiry < 0 ? Math.abs(c.daysToExpiry) + ' days overdue' : c.daysToExpiry + ' days left'}</div>
                </div>
                <Badge value={c.status} />
              </button>
            ))}
          </div>
        </section>
      )}

      {overview && overview.breachedWorkOrders.length > 0 && (
        <section className="panel" style={{ marginBottom: 18 }}>
          <div className="panel-head"><div><h3>Breached SLA Work Orders</h3><p>Open contract jobs past their deadline</p></div></div>
          <div className="queue-list">
            {overview.breachedWorkOrders.map((w: any) => (
              <button key={w.id} className="queue-item" onClick={() => navigate('/work-orders?open=' + w.id)}>
                <div>
                  <strong>{w.code} · {w.title}</strong>
                  <div className="muted small">{w.contractCode} · {w.assetName || 'No asset'} · Due {formatDateTime(w.dueAt)}</div>
                </div>
                <Badge value={w.priority} />
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="toolbar">
        <div className="toolbar-search"><Icon name="search" size={16} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search code, title, vendor..." /></div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>
          {STATUS_FILTERS.filter(Boolean).map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
        </select>
        <span className="toolbar-count">{filtered.length} result{filtered.length === 1 ? '' : 's'}</span>
      </div>

      <div className="panel">
        {loading ? <Loading /> : filtered.length === 0 ? (
          <EmptyState
            title="No contracts found"
            text={contracts.length === 0 ? 'Add a service contract and link it to assets to apply its SLA to work orders.' : 'Try another search or filter.'}
            action={canManage ? <button className="btn btn-primary btn-sm" onClick={() => setNewOpen(true)}>New Contract</button> : undefined}
          />
        ) : (
          <>
            <div className="table-wrap hide-sm">
              <table>
                <thead><tr><th>Code</th><th>Contract</th><th className="hide-sm">Type</th><th className="hide-sm">Assets</th><th>End Date</th><th>Status</th><th className="hide-sm">SLA</th><th></th></tr></thead>
                <tbody>
                  {filtered.map((c) => (
                    <tr key={c.id} className="row-click" onClick={() => setDetailId(c.id)}>
                      <td className="mono nowrap">{c.contractCode}</td>
                      <td><strong>{c.title}</strong><div className="muted small">{c.vendorName || 'No vendor'}</div></td>
                      <td className="hide-sm">{titleCase(c.contractType)}</td>
                      <td className="hide-sm">{c.assetCount}</td>
                      <td><span className="nowrap">{formatDate(c.endDate)}</span></td>
                      <td><Badge value={c.status} /></td>
                      <td className="hide-sm">
                        {c.stats.compliancePct == null ? <span className="muted small">No closed jobs</span> : <strong className={c.stats.compliancePct >= 95 ? 'text-success' : 'text-warning'}>{c.stats.compliancePct}%</strong>}
                        {c.stats.breachedOpen > 0 && <div className="small text-danger">{c.stats.breachedOpen} breached open</div>}
                      </td>
                      <td><button className="btn btn-outline btn-xs" onClick={(e) => { e.stopPropagation(); setDetailId(c.id); }}>Open</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="org-mobile-list">
              {filtered.map((c) => (
                <div className="org-mobile-card" key={c.id}>
                  <div className="org-mobile-head">
                    <div style={{ minWidth: 0 }}>
                      <strong>{c.title}</strong>
                      <div className="muted small mono">{c.contractCode}{c.vendorName ? ' · ' + c.vendorName : ''}</div>
                    </div>
                    <Badge value={c.status} />
                  </div>
                  <div className="muted small">Ends {formatDate(c.endDate)} · {c.daysToExpiry < 0 ? Math.abs(c.daysToExpiry) + ' days overdue' : c.daysToExpiry + ' days left'} · {c.assetCount} asset{c.assetCount === 1 ? '' : 's'}</div>
                  <div className="small">
                    {c.stats.breachedOpen > 0 && <span className="text-danger">{c.stats.breachedOpen} breached open · </span>}
                    SLA compliance: {c.stats.compliancePct == null ? 'no closed jobs' : c.stats.compliancePct + '%'}
                  </div>
                  <div><button className="btn btn-outline btn-sm" onClick={() => setDetailId(c.id)}>Open Contract</button></div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      </>
      )}
      {activeTab === 'agreements' && <ServiceAgreementsTab {...contractTabProps} />}
      {activeTab === 'sla-policies' && <SlaPoliciesTab {...contractTabProps} />}
      {activeTab === 'sla-monitoring' && <SlaMonitoringTab {...contractTabProps} />}
      {activeTab === 'expiry' && <ContractExpiryTab {...contractTabProps} />}

      {newOpen && (
        <ContractFormModal
          assets={assets}
          onClose={() => setNewOpen(false)}
          onSaved={(c) => { setContracts((list) => [...list, c].sort((a, b) => a.endDate.localeCompare(b.endDate))); setNewOpen(false); setToast('Contract ' + c.contractCode + ' created.'); load(); }}
        />
      )}
      {detailId && (
        <ContractDetailModal
          id={detailId}
          canManage={canManage}
          assets={assets}
          onClose={() => setDetailId(null)}
          onUpdated={(c, message) => { upsertContract(c, message); }}
          onNavigate={(to) => { setDetailId(null); navigate(to); }}
        />
      )}
    </div>
  );
}

function ContractFormModal({ existing, assets, onClose, onSaved }: {
  existing?: any;
  assets: any[];
  onClose: () => void;
  onSaved: (c: any) => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const nextYear = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);
  const [form, setForm] = useState({
    contractCode: existing?.contractCode || '',
    title: existing?.title || '',
    vendorName: existing?.vendorName || '',
    contractType: existing?.contractType || 'MAINTENANCE',
    description: existing?.description || '',
    startDate: existing?.startDate || today,
    endDate: existing?.endDate || nextYear,
    value: existing?.value != null ? String(existing.value) : '',
    currency: existing?.currency || 'USD',
    autoRenew: Boolean(existing?.autoRenew),
  });
  const [sla, setSla] = useState<Record<string, { responseHours: string; resolutionHours: string }>>(() => {
    const out: Record<string, { responseHours: string; resolutionHours: string }> = {};
    for (const p of PRIORITIES) {
      const base = existing?.sla?.[p] || DEFAULT_SLA[p];
      out[p] = { responseHours: String(base.responseHours), resolutionHours: String(base.resolutionHours) };
    }
    return out;
  });
  const [selectedAssets, setSelectedAssets] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k: string, v: any) => setForm((f) => ({ ...f, [k]: v }));
  const setSlaValue = (p: string, k: 'responseHours' | 'resolutionHours', v: string) =>
    setSla((s) => ({ ...s, [p]: { ...s[p], [k]: v } }));
  const toggleAsset = (id: string) =>
    setSelectedAssets((list) => list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError('');
    for (const p of PRIORITIES) {
      if (Number(sla[p].responseHours) > Number(sla[p].resolutionHours)) {
        setError('Response hours cannot be more than resolution hours for ' + titleCase(p) + '.');
        return;
      }
    }
    setBusy(true);
    try {
      const body = {
        ...form,
        value: form.value === '' ? null : Number(form.value),
        autoRenew: form.autoRenew,
      };
      const slaBody: Record<string, { responseHours: number; resolutionHours: number }> = {};
      for (const p of PRIORITIES) {
        slaBody[p] = { responseHours: Number(sla[p].responseHours), resolutionHours: Number(sla[p].resolutionHours) };
      }
      if (existing) {
        await api('/api/v1/contracts/' + existing.id, { method: 'PATCH', body });
        const res = await api('/api/v1/contracts/' + existing.id + '/sla', { method: 'PUT', body: { sla: slaBody } });
        onSaved(res.data);
      } else {
        const res = await api('/api/v1/contracts', { method: 'POST', body: { ...body, assetIds: selectedAssets, sla: slaBody } });
        onSaved(res.data);
      }
    } catch (err: any) { setError(err.message); }
    setBusy(false);
  }

  return (
    <Modal
      title={existing ? 'Edit Contract' : 'New Contract'}
      subtitle={existing ? existing.contractCode : 'Define the contract period, linked assets and SLA hours by priority.'}
      onClose={onClose}
      wide
      footer={<><button className="btn btn-outline" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="contract-form" type="submit" disabled={busy}>{busy ? 'Saving...' : existing ? 'Save Contract' : 'Create Contract'}</button></>}
    >
      {error && <Alert kind="error">{error}</Alert>}
      <form id="contract-form" className="form-stack" onSubmit={submit}>
        <div className="form-grid-2">
          <label className="field"><span>Contract code <span className="req">*</span></span><input value={form.contractCode} onChange={(e) => set('contractCode', e.target.value)} placeholder="CTR-001" required minLength={2} maxLength={60} disabled={Boolean(existing)} /></label>
          <label className="field"><span>Contract type</span>
            <select value={form.contractType} onChange={(e) => set('contractType', e.target.value)}>
              {CONTRACT_TYPES.map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}
            </select>
          </label>
        </div>
        <label className="field"><span>Title <span className="req">*</span></span><input value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Generator service contract" required minLength={2} maxLength={120} /></label>
        <div className="form-grid-2">
          <label className="field"><span>Vendor / provider</span><input value={form.vendorName} onChange={(e) => set('vendorName', e.target.value)} placeholder="PowerCare Ltd" /></label>
          <label className="field"><span>Contract value</span><input type="number" min={0} step="0.01" value={form.value} onChange={(e) => set('value', e.target.value)} placeholder="0" /></label>
        </div>
        <div className="form-grid-2">
          <label className="field"><span>Start date <span className="req">*</span></span><input type="date" value={form.startDate} onChange={(e) => set('startDate', e.target.value)} required /></label>
          <label className="field"><span>End date <span className="req">*</span></span><input type="date" value={form.endDate} onChange={(e) => set('endDate', e.target.value)} required /></label>
        </div>
        <div className="form-grid-2">
          <label className="field"><span>Currency</span><input value={form.currency} onChange={(e) => set('currency', e.target.value.toUpperCase())} maxLength={3} placeholder="USD" /></label>
          <label className="field"><span>Auto renew</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 8 }}>
              <input type="checkbox" style={{ width: 'auto', flex: '0 0 auto' }} checked={form.autoRenew} onChange={(e) => set('autoRenew', e.target.checked)} /> Renew automatically at end date
            </span>
          </label>
        </div>
        <label className="field"><span>Description</span><textarea rows={2} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Scope, coverage and terms..." /></label>

        <div className="sub-card">
          <h4>SLA policy (hours by priority)</h4>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Priority</th><th>Response (h)</th><th>Resolution (h)</th></tr></thead>
              <tbody>
                {PRIORITIES.map((p) => (
                  <tr key={p}>
                    <td><Badge value={p} /></td>
                    <td><input type="number" min={1} max={8760} value={sla[p].responseHours} onChange={(e) => setSlaValue(p, 'responseHours', e.target.value)} aria-label={p + ' response hours'} required /></td>
                    <td><input type="number" min={1} max={8760} value={sla[p].resolutionHours} onChange={(e) => setSlaValue(p, 'resolutionHours', e.target.value)} aria-label={p + ' resolution hours'} required /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {!existing && (
          <div className="sub-card">
            <h4>Linked assets</h4>
            <p className="muted small">Active fault and plan work orders on these assets use this contract's SLA.</p>
            {assets.length === 0 ? <div className="muted small">No assets yet. Register assets first.</div> : (
              <div style={{ maxHeight: 180, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {assets.map((a) => (
                  <label key={a.id} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input type="checkbox" style={{ width: 'auto', flex: '0 0 auto' }} checked={selectedAssets.includes(a.id)} onChange={() => toggleAsset(a.id)} />
                    <span className="mono small">{a.assetCode}</span> <span>{a.name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        )}
      </form>
    </Modal>
  );
}

function ContractDetailModal({ id, canManage, assets, onClose, onUpdated, onNavigate }: {
  id: string;
  canManage: boolean;
  assets: any[];
  onClose: () => void;
  onUpdated: (c: any, message: string) => void;
  onNavigate: (to: string) => void;
}) {
  const [c, setC] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [assetToAdd, setAssetToAdd] = useState('');
  const [editOpen, setEditOpen] = useState(false);

  async function load() {
    setLoading(true); setError('');
    try {
      const res = await api('/api/v1/contracts/' + id);
      setC(res.data);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, [id]);

  async function post(path: string, body: any, okMessage: string, method = 'POST') {
    setBusy(path); setError('');
    try {
      const res = await api('/api/v1/contracts/' + id + path, { method, body });
      setC(res.data);
      onUpdated(res.data, res.message || okMessage);
    } catch (err: any) { setError(err.message); }
    setBusy('');
  }

  async function unlink(assetId: string) {
    setBusy('unlink:' + assetId); setError('');
    try {
      const res = await api('/api/v1/contracts/' + id + '/assets/' + assetId, { method: 'DELETE' });
      setC(res.data);
      onUpdated(res.data, res.message || 'Asset unlinked.');
    } catch (err: any) { setError(err.message); }
    setBusy('');
  }

  function terminate() {
    if (!window.confirm('Terminate this contract? New work orders will no longer use its SLA.')) return;
    post('/terminate', {}, 'Contract terminated.');
  }

  const terminated = c?.status === 'TERMINATED';
  const linkedIds = new Set((c?.assets || []).map((a: any) => a.id));
  const linkable = assets.filter((a) => !linkedIds.has(a.id));

  return (
    <>
      <Modal
        title={c ? c.contractCode + ' · ' + c.title : 'Contract'}
        subtitle={c ? (c.vendorName || 'No vendor') + ' · ' + titleCase(c.contractType) : 'Loading...'}
        onClose={onClose}
        wide
        footer={canManage && c && !terminated ? (
          <>
            {c.status !== 'TERMINATED' && <button className="btn btn-outline" onClick={terminate} disabled={busy === '/terminate'}><Icon name="trash" size={15} /> Terminate</button>}
            <button className="btn btn-primary" onClick={() => setEditOpen(true)}><Icon name="file" size={15} /> Edit Contract</button>
            <button className="btn btn-outline" onClick={onClose}>Close</button>
          </>
        ) : <button className="btn btn-outline" onClick={onClose}>Close</button>}
      >
        {error && <Alert kind="error">{error}</Alert>}
        {loading ? <Loading /> : !c ? null : (
          <div className="wo-detail">
            <div className="profile-strip">
              <div style={{ flex: 1 }}>
                <div className="profile-strip-tags">
                  <Badge value={c.status} />
                  {c.stats.breachedOpen > 0 && <span className="badge badge-red">{c.stats.breachedOpen} breached open</span>}
                  {c.autoRenew && <span className="badge badge-blue">Auto renew</span>}
                </div>
                <p style={{ marginTop: 8 }}>{c.description || 'No description.'}</p>
              </div>
            </div>

            <div className="info-grid">
              <div><span>Vendor</span><strong>{c.vendorName || '—'}</strong></div>
              <div><span>Type</span><strong>{titleCase(c.contractType)}</strong></div>
              <div><span>Period</span><strong>{formatDate(c.startDate)} → {formatDate(c.endDate)}</strong></div>
              <div><span>Days to expiry</span><strong>{c.daysToExpiry < 0 ? Math.abs(c.daysToExpiry) + ' days overdue' : c.daysToExpiry + ' days left'}</strong></div>
              <div><span>Value</span><strong>{money(c.value, c.currency)}</strong></div>
              <div><span>Linked assets</span><strong>{c.assetCount}</strong></div>
              <div><span>Work orders</span><strong>{c.stats.total} ({c.stats.open} open)</strong></div>
              <div><span>SLA compliance</span><strong>{percent(c.stats.compliancePct)}</strong></div>
              <div><span>Created</span><strong>{formatDateTime(c.createdAt)}</strong></div>
            </div>

            <div className="sub-card">
              <h4>SLA policy</h4>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Priority</th><th>Response</th><th>Resolution</th></tr></thead>
                  <tbody>
                    {PRIORITIES.map((p) => (
                      <tr key={p}>
                        <td><Badge value={p} /></td>
                        <td>{c.sla[p]?.responseHours} h</td>
                        <td><strong>{c.sla[p]?.resolutionHours} h</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="sub-card">
              <h4>Linked assets ({c.assets.length})</h4>
              {c.assets.length === 0 && <div className="muted small">No assets linked. Work orders do not use this contract's SLA.</div>}
              <div className="req-list">
                {c.assets.map((a: any) => (
                  <div className="req-row" key={a.id}>
                    <div style={{ minWidth: 0 }}>
                      <strong><span className="mono small">{a.assetCode}</span> {a.name}</strong>
                      <div className="muted small">{a.location || 'No location'} · {titleCase(a.status)} · {titleCase(a.condition)}</div>
                    </div>
                    {canManage && !terminated && (
                      <div className="req-actions">
                        <button className="btn btn-outline btn-xs" disabled={busy === 'unlink:' + a.id} onClick={() => unlink(a.id)}>Unlink</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {canManage && !terminated && linkable.length > 0 && (
                <div className="inline-form" style={{ marginTop: 10 }}>
                  <label className="field"><span>Add asset to contract</span>
                    <select value={assetToAdd} onChange={(e) => setAssetToAdd(e.target.value)}>
                      <option value="">Select asset...</option>
                      {linkable.map((a) => <option key={a.id} value={a.id}>{a.assetCode} — {a.name}</option>)}
                    </select>
                  </label>
                  <button className="btn btn-primary btn-sm" disabled={!assetToAdd || busy === '/assets'} onClick={() => { if (assetToAdd) { post('/assets', { assetIds: [assetToAdd] }, 'Asset linked.'); setAssetToAdd(''); } }}>{busy === '/assets' ? 'Linking...' : 'Link Asset'}</button>
                </div>
              )}
            </div>

            <div className="sub-card">
              <h4>Work orders under contract ({c.workOrders.length})</h4>
              {c.workOrders.length === 0 ? <div className="muted small">No work orders under this contract yet.</div> : (
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>#</th><th>Issue</th><th className="hide-sm">Priority</th><th>Status</th><th className="hide-sm">SLA Deadline</th></tr></thead>
                    <tbody>
                      {c.workOrders.map((w: any) => (
                        <tr key={w.id} className="row-click" onClick={() => onNavigate('/work-orders?open=' + w.id)}>
                          <td className="mono nowrap">{w.code}</td>
                          <td><strong>{w.title}</strong><div className="muted small">{w.assetName || 'No asset'}{w.assignedTechnician ? ' · ' + w.assignedTechnician : ''}</div></td>
                          <td className="hide-sm"><Badge value={w.priority} /></td>
                          <td><Badge value={w.status} />{w.slaBreached && w.status !== 'COMPLETED' && <div className="small text-danger">SLA breached</div>}{w.slaPaused && <div className="small text-warning">SLA on hold</div>}</td>
                          <td className="hide-sm">{w.dueAt ? formatDateTime(w.dueAt) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {editOpen && c && (
        <ContractFormModal
          existing={c}
          assets={assets}
          onClose={() => setEditOpen(false)}
          onSaved={(updated) => { setEditOpen(false); setC((prev: any) => ({ ...prev, ...updated })); onUpdated(updated, 'Contract updated.'); }}
        />
      )}
    </>
  );
}

function ServiceAgreementsTab({ contracts, canManage, onDetail, onNewContract }: ContractTabProps) {
  const filtered = useMemo(() => filterServiceAgreements(contracts), [contracts]);
  return (
    <div className="page" style={{ gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        {canManage && <button className="btn btn-primary btn-sm" onClick={onNewContract}><Icon name="plus" size={15} /> New Contract</button>}
      </div>
      <div className="panel">
        <div className="panel-head"><div><h3>Service Agreements</h3><p>Contracts of type SERVICE or WARRANTY</p></div></div>
        {filtered.length === 0
          ? <EmptyState title="No service agreements" text="No SERVICE or WARRANTY contracts on file." />
          : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Code</th><th>Contract</th><th>Type</th><th className="hide-sm">Assets</th><th>End Date</th><th>Status</th><th className="hide-sm">SLA</th><th></th></tr></thead>
                <tbody>
                  {filtered.map((c) => (
                    <tr key={c.id} className="row-click" onClick={() => onDetail(c.id)}>
                      <td className="mono nowrap">{c.contractCode}</td>
                      <td><strong>{c.title}</strong><div className="muted small">{c.vendorName || 'No vendor'}</div></td>
                      <td>{titleCase(c.contractType)}</td>
                      <td className="hide-sm">{c.assetCount}</td>
                      <td><span className="nowrap">{formatDate(c.endDate)}</span></td>
                      <td><Badge value={c.status} /></td>
                      <td className="hide-sm">{c.stats?.compliancePct == null ? <span className="muted small">No closed jobs</span> : <strong className={c.stats.compliancePct >= 95 ? 'text-success' : 'text-warning'}>{c.stats.compliancePct}%</strong>}</td>
                      <td><button className="btn btn-outline btn-xs" onClick={(e) => { e.stopPropagation(); onDetail(c.id); }}>Open</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
      </div>
    </div>
  );
}

function SlaPoliciesTab({ contracts, canManage, onDetail }: ContractTabProps) {
  const active = useMemo(() => filterActiveContracts(contracts), [contracts]);
  return (
    <div className="panel">
      <div className="panel-head"><div><h3>SLA Policies</h3><p>Response and resolution hours by priority for active contracts</p></div></div>
      {active.length === 0
        ? <EmptyState title="No active contracts" text="No active or expiring contracts with SLA policies." />
        : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Code</th><th>Title</th><th className="hide-sm">Vendor</th>{CONTRACT_PRIORITIES.map((p) => <th key={p}>{p.slice(0, 4)} R/H</th>)}{canManage && <th></th>}</tr></thead>
              <tbody>
                {active.map((c) => (
                  <tr key={c.id}>
                    <td className="mono">{c.contractCode}</td>
                    <td><strong>{c.title}</strong></td>
                    <td className="hide-sm">{c.vendorName || '—'}</td>
                    {CONTRACT_PRIORITIES.map((p) => (
                      <td key={p}>{c.sla?.[p] ? `${c.sla[p].responseHours}/${c.sla[p].resolutionHours}` : '—'}</td>
                    ))}
                    {canManage && <td><button className="btn btn-outline btn-xs" onClick={() => onDetail(c.id)}>Edit</button></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      }
    </div>
  );
}

function SlaMonitoringTab({ overview, navigate }: ContractTabProps) {
  const sla = overview?.sla || {};
  const breached = overview?.breachedWorkOrders || [];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="stats-grid">
        <div className="stat-card"><div className="stat-icon tone-green"><Icon name="check" size={22} /></div><div><div className="stat-label">SLA Compliance</div><div className="stat-value">{sla.compliancePct != null ? percent(sla.compliancePct) : 'N/A'}</div></div></div>
        <div className="stat-card"><div className="stat-icon tone-blue"><Icon name="workorders" size={22} /></div><div><div className="stat-label">Open SLA Work Orders</div><div className="stat-value">{sla.open ?? 0}</div></div></div>
        <div className="stat-card"><div className="stat-icon tone-red"><Icon name="alert" size={22} /></div><div><div className="stat-label">Breached Open</div><div className="stat-value">{sla.breachedOpen ?? 0}</div></div></div>
        <div className="stat-card"><div className="stat-icon tone-amber"><Icon name="clock" size={22} /></div><div><div className="stat-label">Completed Under Contract</div><div className="stat-value">{sla.completed ?? 0}</div></div></div>
      </div>
      <div className="panel">
        <div className="panel-head"><div><h3>Open SLA Breaches</h3><p>Work orders past their contractual deadline</p></div></div>
        {breached.length === 0
          ? <EmptyState title="No open SLA breaches" text="All open contract work orders are within their SLA deadline." />
          : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>#</th><th>Issue</th><th>Contract</th><th className="hide-sm">Asset</th><th>Priority</th><th>Due</th></tr></thead>
                <tbody>
                  {breached.map((w: any) => (
                    <tr key={w.id} className="row-click" onClick={() => navigate('/work-orders?open=' + w.id)}>
                      <td className="mono">{w.code}</td>
                      <td><strong>{w.title}</strong></td>
                      <td className="mono small">{w.contractCode}</td>
                      <td className="hide-sm">{w.assetName || '—'}</td>
                      <td><Badge value={w.priority} /></td>
                      <td className="text-danger">{formatDateTime(w.dueAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
      </div>
    </div>
  );
}

export function expiryDisplay(daysToExpiry: number) {
  if (daysToExpiry < 0) return <span className="text-danger">{Math.abs(daysToExpiry)} days overdue</span>;
  if (daysToExpiry <= 30) return <span className="text-warning">{daysToExpiry} days</span>;
  return <span>{daysToExpiry} days</span>;
}

function ContractExpiryTab({ contracts, onDetail }: ContractTabProps) {
  const sorted = useMemo(
    () => sortContractsByEndDate(filterExpiringContracts(contracts)),
    [contracts]
  );
  return (
    <div className="panel">
      <div className="panel-head"><div><h3>Contract Expiry</h3><p>Active, expiring and expired contracts sorted by end date</p></div></div>
      {sorted.length === 0
        ? <EmptyState title="No expiring contracts" text="No active, expiring, or expired contracts found." />
        : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Code</th><th>Contract</th><th className="hide-sm">Vendor</th><th>End Date</th><th>Expires In</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {sorted.map((c) => (
                  <tr key={c.id}>
                    <td className="mono">{c.contractCode}</td>
                    <td><strong>{c.title}</strong></td>
                    <td className="hide-sm">{c.vendorName || '—'}</td>
                    <td>{formatDate(c.endDate)}</td>
                    <td>{expiryDisplay(c.daysToExpiry)}</td>
                    <td><Badge value={c.status} /></td>
                    <td><button className="btn btn-outline btn-xs" onClick={() => onDetail(c.id)}>View Contract</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      }
    </div>
  );
}
