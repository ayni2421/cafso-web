import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, fetchBlobUrl, readFileAsDataUrl } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Alert, Badge, EmptyState, Loading, Modal, Toast } from '../components/ui';
import { Icon } from '../components/Icon';
import { formatDate, formatDateTime, titleCase } from '../lib/format';

export function PhotoThumb({ assetId, size = 44 }: { assetId: string; size?: number }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let active = true;
    let objectUrl = '';
    fetchBlobUrl('/api/v1/assets/' + assetId + '/photo')
      .then((u) => { objectUrl = u; if (active) setUrl(u); else URL.revokeObjectURL(u); })
      .catch(() => {});
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [assetId]);
  return (
    <div className="asset-thumb" style={{ width: size, height: size }}>
      {url ? <img src={url} alt="" /> : <Icon name="assets" size={size * 0.45} />}
    </div>
  );
}

const CATEGORIES = ['MECHANICAL', 'HVAC', 'ELECTRICAL', 'PLUMBING', 'STRUCTURAL', 'IT_INFRASTRUCTURE', 'VEHICLES', 'PRODUCTION_EQUIPMENT', 'SAFETY_EQUIPMENT', 'OFFICE_EQUIPMENT', 'OTHER'];
const CONDITIONS = ['EXCELLENT', 'GOOD', 'FAIR', 'POOR', 'CRITICAL'];
const STATUSES = ['OPERATIONAL', 'UNDER_MAINTENANCE', 'OUT_OF_SERVICE', 'RETIRED'];

interface AssetTabProps {
  assets: any[];
  role: string;
  onToast: (msg: string) => void;
  onAssetsChange: (assets: any[]) => void;
}

export default function Assets({ initialTab }: { initialTab?: string } = {}) {
  const { role } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const canWrite = ['ORG_ADMIN', 'ASSET_MANAGER'].includes(role);
  const [assets, setAssets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [addOpen, setAddOpen] = useState(params.get('new') === '1');
  const [detailId, setDetailId] = useState<string | null>(null);

  async function load() {
    setLoading(true); setError('');
    try {
      const res = await api('/api/v1/assets');
      setAssets(res.data);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (params.get('new') === '1') {
      setAddOpen(true);
      params.delete('new');
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  const activeTab = initialTab || 'list';
  const assetTabProps: AssetTabProps = {
    assets,
    role,
    onToast: setToast,
    onAssetsChange: setAssets,
  };

  const filtered = useMemo(() => assets.filter((a) => {
    const q = search.trim().toLowerCase();
    const matchQ = !q || [a.name, a.assetCode, a.category, a.location, a.manufacturer, a.serialNumber].some((v) => String(v || '').toLowerCase().includes(q));
    return matchQ && (!filterStatus || a.status === filterStatus);
  }), [assets, search, filterStatus]);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Assets</h1>
          <p>Asset register, condition, location and full maintenance history.</p>
        </div>
        <div className="page-head-actions">
          <button className="btn btn-outline btn-sm" onClick={load}><Icon name="refresh" size={15} /> Refresh</button>
          {activeTab === 'list' && canWrite && <button className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}><Icon name="plus" size={15} /> Add Asset</button>}
        </div>
      </div>
      {error && <Alert kind="error">{error}</Alert>}
      <Toast message={toast} onClose={() => setToast('')} />
      <div className="tabs">
        <button className={activeTab === 'list' ? 'active' : ''} onClick={() => navigate('/assets')}>All Assets</button>
        {['ORG_ADMIN','ASSET_MANAGER','MAINTENANCE_MANAGER'].includes(role) && (
          <button className={activeTab === 'categories' ? 'active' : ''} onClick={() => navigate('/assets/categories')}>Categories</button>
        )}
        {['ORG_ADMIN','ASSET_MANAGER','MAINTENANCE_MANAGER'].includes(role) && (
          <button className={activeTab === 'locations' ? 'active' : ''} onClick={() => navigate('/assets/locations')}>Locations</button>
        )}
        <button className={activeTab === 'maintenance-history' ? 'active' : ''} onClick={() => navigate('/assets/maintenance-history')}>Maintenance History</button>
        {['ORG_ADMIN','ASSET_MANAGER','MAINTENANCE_MANAGER','SUPERVISOR'].includes(role) && (
          <button className={activeTab === 'inspections' ? 'active' : ''} onClick={() => navigate('/assets/inspections')}>Inspections</button>
        )}
        {['ORG_ADMIN','ASSET_MANAGER'].includes(role) && (
          <button className={activeTab === 'lifecycle' ? 'active' : ''} onClick={() => navigate('/assets/lifecycle')}>Lifecycle</button>
        )}
        {['ORG_ADMIN','ASSET_MANAGER','MAINTENANCE_MANAGER','SUPERVISOR'].includes(role) && (
          <button className={activeTab === 'risk' ? 'active' : ''} onClick={() => navigate('/assets/risk')}>Risk &amp; Intelligence</button>
        )}
      </div>

      {activeTab === 'list' && (
        <>
          <div className="toolbar">
            <div className="toolbar-search"><Icon name="search" size={16} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, code, location..." /></div>
            <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} aria-label="Filter by status">
              <option value="">All statuses</option>
              {STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
            </select>
            <span className="toolbar-count">{filtered.length} asset{filtered.length === 1 ? '' : 's'}</span>
          </div>
          <div className="panel">
            {loading ? <Loading /> : filtered.length === 0 ? (
              <EmptyState title="No assets found" text={assets.length === 0 ? 'Register the first company asset to start maintenance tracking.' : 'Try a different search or filter.'} action={canWrite && assets.length === 0 ? <button className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}>Add Asset</button> : undefined} />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Asset</th><th className="hide-sm">Category</th><th className="hide-sm">Location</th><th>Condition</th><th>Status</th><th className="hide-sm">Risk</th><th></th></tr></thead>
                  <tbody>
                    {filtered.map((a) => (
                      <tr key={a.id} className="row-click" onClick={() => setDetailId(a.id)}>
                        <td><div className="asset-cell"><PhotoThumb assetId={a.id} /><div><strong>{a.name}</strong><div className="muted small mono">{a.assetCode}</div></div></div></td>
                        <td className="hide-sm">{titleCase(a.category)}</td>
                        <td className="hide-sm">{a.location || '—'}</td>
                        <td><Badge value={a.condition} /></td>
                        <td><Badge value={a.status} /></td>
                        <td className="hide-sm"><span className={'risk risk-' + (a.riskScore >= 75 ? 'high' : a.riskScore >= 50 ? 'mid' : 'low')}>{a.riskScore}</span></td>
                        <td><button className="btn btn-outline btn-xs" onClick={(e) => { e.stopPropagation(); setDetailId(a.id); }}>Open</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          {addOpen && <AddAssetModal onClose={() => setAddOpen(false)} onSaved={(asset) => { setAssets((list) => [asset, ...list]); setAddOpen(false); setToast('Asset ' + asset.assetCode + ' registered.'); }} />}
          {detailId && <AssetDetailModal assetId={detailId} canWrite={canWrite} onClose={() => setDetailId(null)} onChanged={(updated, msg) => { setAssets((list) => list.map((a) => a.id === updated.id ? updated : a)); setToast(msg); }} onOpenWorkOrder={(id) => { setDetailId(null); navigate('/work-orders?open=' + id); }} />}
        </>
      )}
      {activeTab === 'categories' && <AssetCategoriesTab {...assetTabProps} />}
      {activeTab === 'locations' && <AssetLocationsTab {...assetTabProps} />}
      {activeTab === 'maintenance-history' && <MaintenanceHistoryTab {...assetTabProps} />}
      {activeTab === 'inspections' && <AssetInspectionsTab {...assetTabProps} />}
      {activeTab === 'lifecycle' && <AssetLifecycleTab {...assetTabProps} />}
      {activeTab === 'risk' && <RiskIntelligenceTab {...assetTabProps} />}
    </div>
  );
}

function AddAssetModal({ onClose, onSaved }: { onClose: () => void; onSaved: (asset: any) => void }) {
  const [form, setForm] = useState({
    assetCode: '', name: '', category: 'MECHANICAL', condition: 'GOOD', status: 'OPERATIONAL',
    location: '', manufacturer: '', model: '', serialNumber: '',
  });
  const [photo, setPhoto] = useState('');
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Photo must be a JPEG, PNG or WebP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Photo must be 2 MB or smaller.');
      return;
    }
    const dataUrl = await readFileAsDataUrl(file);
    setPhoto(dataUrl);
    setPreview(dataUrl);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!photo) { setError('An asset photo is required.'); return; }
    setBusy(true);
    try {
      const res = await api('/api/v1/assets', { method: 'POST', body: { ...form, photo } });
      onSaved(res.data);
    } catch (err: any) { setError(err.message); }
    setBusy(false);
  }

  return (
    <Modal title="Register Asset" subtitle="Add a company asset with photo and identification details." onClose={onClose} wide
      footer={<><button className="btn btn-outline" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="asset-form" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Register Asset'}</button></>}>
      {error && <Alert kind="error">{error}</Alert>}
      <form id="asset-form" className="form-stack" onSubmit={submit}>
        <div className="photo-picker">
          <div className="photo-preview">{preview ? <img src={preview} alt="Asset preview" /> : <Icon name="image" size={28} />}</div>
          <div>
            <strong>Asset photo <span className="req">*</span></strong>
            <p className="muted small">JPEG, PNG or WebP. Maximum 2 MB.</p>
            <label className="btn btn-outline btn-sm file-btn">
              {preview ? 'Replace photo' : 'Choose photo'}
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={onFileChange} hidden />
            </label>
          </div>
        </div>
        <div className="form-grid-2">
          <label className="field"><span>Asset code <span className="req">*</span></span><input value={form.assetCode} onChange={(e) => set('assetCode', e.target.value)} placeholder="GEN-001" required maxLength={60} /></label>
          <label className="field"><span>Asset name <span className="req">*</span></span><input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Generator 01" required minLength={2} /></label>
        </div>
        <div className="form-grid-2">
          <label className="field"><span>Category</span><select value={form.category} onChange={(e) => set('category', e.target.value)}>{CATEGORIES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}</select></label>
          <label className="field"><span>Location</span><input value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="Plant A — Building 2" /></label>
        </div>
        <div className="form-grid-2">
          <label className="field"><span>Condition</span><select value={form.condition} onChange={(e) => set('condition', e.target.value)}>{CONDITIONS.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}</select></label>
          <label className="field"><span>Operational status</span><select value={form.status} onChange={(e) => set('status', e.target.value)}>{STATUSES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}</select></label>
        </div>
        <div className="form-grid-3">
          <label className="field"><span>Manufacturer</span><input value={form.manufacturer} onChange={(e) => set('manufacturer', e.target.value)} /></label>
          <label className="field"><span>Model</span><input value={form.model} onChange={(e) => set('model', e.target.value)} /></label>
          <label className="field"><span>Serial number</span><input value={form.serialNumber} onChange={(e) => set('serialNumber', e.target.value)} /></label>
        </div>
      </form>
    </Modal>
  );
}

function AssetDetailModal({ assetId, canWrite, onClose, onChanged, onOpenWorkOrder }: {
  assetId: string;
  canWrite: boolean;
  onClose: () => void;
  onChanged: (asset: any, message: string) => void;
  onOpenWorkOrder: (id: string) => void;
}) {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'overview' | 'history'>('overview');
  const [condition, setCondition] = useState('');
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true); setError('');
    try {
      const res = await api('/api/v1/assets/' + assetId + '/history');
      setData(res.data);
      setCondition(res.data.asset.condition);
      setStatus(res.data.asset.status);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, [assetId]);

  async function saveStatus() {
    setSaving(true); setError('');
    try {
      const res = await api('/api/v1/assets/' + assetId, { method: 'PATCH', body: { condition, status } });
      setData((d: any) => ({ ...d, asset: res.data }));
      onChanged(res.data, 'Asset updated.');
    } catch (err: any) { setError(err.message); }
    setSaving(false);
  }

  const asset = data?.asset;
  return (
    <Modal title={asset ? asset.name : 'Asset details'} subtitle={asset ? asset.assetCode + ' · ' + titleCase(asset.category) : 'Loading...'} onClose={onClose} wide>
      {error && <Alert kind="error">{error}</Alert>}
      {loading ? <Loading /> : !data ? null : (
        <div>
          <div className="profile-strip">
            <PhotoThumb assetId={asset.id} size={68} />
            <div style={{ flex: 1 }}>
              <div className="profile-strip-tags"><Badge value={asset.condition} /><Badge value={asset.status} /><span className="risk-chip">Risk {asset.riskScore}/100</span></div>
              <p className="muted small" style={{ marginTop: 6 }}>{asset.location || 'No location set'}</p>
            </div>
          </div>
          <div className="tabs">
            <button className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')}>Overview</button>
            <button className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}>Maintenance History ({data.workOrders.length + data.maintenanceLogs.length})</button>
          </div>
          {tab === 'overview' && (
            <>
              <div className="info-grid">
                <div><span>Asset code</span><strong>{asset.assetCode}</strong></div>
                <div><span>Category</span><strong>{titleCase(asset.category)}</strong></div>
                <div><span>Manufacturer</span><strong>{asset.manufacturer || '—'}</strong></div>
                <div><span>Model</span><strong>{asset.model || '—'}</strong></div>
                <div><span>Serial number</span><strong>{asset.serialNumber || '—'}</strong></div>
                <div><span>Registered</span><strong>{formatDate(asset.createdAt)}</strong></div>
                <div><span>Location</span><strong>{asset.location || '—'}</strong></div>
                <div><span>Last update</span><strong>{formatDate(asset.updatedAt)}</strong></div>
              </div>
              {canWrite && (
                <div className="sub-card">
                  <h4>Update condition and status</h4>
                  <div className="inline-form">
                    <label className="field"><span>Condition</span><select value={condition} onChange={(e) => setCondition(e.target.value)}>{CONDITIONS.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}</select></label>
                    <label className="field"><span>Status</span><select value={status} onChange={(e) => setStatus(e.target.value)}>{STATUSES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}</select></label>
                    <button className="btn btn-primary btn-sm" onClick={saveStatus} disabled={saving || (condition === asset.condition && status === asset.status)}>{saving ? 'Saving...' : 'Save changes'}</button>
                  </div>
                </div>
              )}
            </>
          )}
          {tab === 'history' && (
            <div className="history-panels">
              <div>
                <h4 className="section-title">Related Work Orders</h4>
                {data.workOrders.length === 0 ? <div className="empty-inline">No work orders for this asset yet.</div> : data.workOrders.map((w: any) => (
                  <button key={w.id} className="history-item" onClick={() => onOpenWorkOrder(w.id)}>
                    <div><strong className="mono">{w.code}</strong> <span>{w.title}</span><div className="muted small">{formatDate(w.createdAt)}{w.completedAt ? ' · Completed ' + formatDate(w.completedAt) : ''}</div></div>
                    <div className="history-tags"><Badge value={w.priority} /><Badge value={w.status} /></div>
                  </button>
                ))}
              </div>
              <div>
                <h4 className="section-title">Maintenance Logs</h4>
                {data.maintenanceLogs.length === 0 ? <div className="empty-inline">No completed maintenance records yet.</div> : data.maintenanceLogs.map((l: any) => (
                  <div key={l.id} className="history-item static">
                    <div><strong>{l.planTitle || 'Maintenance'}</strong><div className="muted small">{l.notes || 'Completed'}</div></div>
                    <div className="muted small right">{formatDateTime(l.completedAt)}<br />{l.completedBy}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

// ======= AssetCategoriesTab =======
function AssetCategoriesTab({ assets }: AssetTabProps) {
  const navigate = useNavigate();
  const groups = useMemo(() => {
    const map: Record<string, { count: number; totalRisk: number }> = {};
    for (const a of assets) {
      if (!map[a.category]) map[a.category] = { count: 0, totalRisk: 0 };
      map[a.category].count++;
      map[a.category].totalRisk += a.riskScore ?? 0;
    }
    return Object.entries(map)
      .map(([category, { count, totalRisk }]) => ({ category, count, avgRisk: Math.round(totalRisk / count) }))
      .sort((a, b) => b.avgRisk - a.avgRisk);
  }, [assets]);
  if (assets.length === 0) return <div className="panel"><EmptyState title="No assets" text="Register assets to see category groupings." /></div>;
  return (
    <div className="panel">
      <div className="panel-head"><div><h3>Asset Categories</h3><p>Assets grouped by category with average risk score</p></div></div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Category</th><th>Assets</th><th>Avg Risk</th></tr></thead>
          <tbody>
            {groups.map(g => (
              <tr key={g.category} className="row-click" onClick={() => navigate('/assets?category=' + g.category)}>
                <td><strong>{titleCase(g.category)}</strong></td>
                <td>{g.count}</td>
                <td><span className={'risk risk-' + (g.avgRisk >= 75 ? 'high' : g.avgRisk >= 50 ? 'mid' : 'low')}>{g.avgRisk}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ======= AssetLocationsTab =======
function AssetLocationsTab({ assets }: AssetTabProps) {
  const navigate = useNavigate();
  const groups = useMemo(() => {
    const map: Record<string, { total: number; underMaintenance: number }> = {};
    for (const a of assets) {
      const loc = a.location || 'No location';
      if (!map[loc]) map[loc] = { total: 0, underMaintenance: 0 };
      map[loc].total++;
      if (a.status === 'UNDER_MAINTENANCE') map[loc].underMaintenance++;
    }
    return Object.entries(map)
      .map(([location, { total, underMaintenance }]) => ({ location, total, underMaintenance }))
      .sort((a, b) => b.total - a.total);
  }, [assets]);
  if (assets.length === 0) return <div className="panel"><EmptyState title="No assets" text="Register assets to see location groupings." /></div>;
  return (
    <div className="panel">
      <div className="panel-head"><div><h3>Asset Locations</h3><p>Assets grouped by location</p></div></div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Location</th><th>Total Assets</th><th>Under Maintenance</th></tr></thead>
          <tbody>
            {groups.map(g => (
              <tr key={g.location} className="row-click" onClick={() => navigate('/assets?location=' + encodeURIComponent(g.location))}>
                <td><strong>{g.location}</strong></td>
                <td>{g.total}</td>
                <td>{g.underMaintenance > 0 ? <span className="text-warning">{g.underMaintenance}</span> : '0'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ======= MaintenanceHistoryTab =======
function MaintenanceHistoryTab(_props: AssetTabProps) {
  const [woHistory, setWoHistory] = useState<any[]>([]);
  const [histLoading, setHistLoading] = useState(true);
  const [histError, setHistError] = useState('');
  const [assetSearch, setAssetSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [activityType, setActivityType] = useState<'ALL' | 'WO' | 'LOG'>('ALL');

  async function load() {
    setHistLoading(true); setHistError('');
    try {
      const res = await api('/api/v1/work-orders');
      setWoHistory(res.data.filter((o: any) => o.status === 'COMPLETED'));
    } catch (err: any) { setHistError(err.message); }
    setHistLoading(false);
  }
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => woHistory.filter(o => {
    const q = assetSearch.trim().toLowerCase();
    if (q && !String((o.assetName || '') + (o.assetCode || '')).toLowerCase().includes(q)) return false;
    if (fromDate && o.completedAt && o.completedAt.slice(0, 10) < fromDate) return false;
    if (toDate && o.completedAt && o.completedAt.slice(0, 10) > toDate) return false;
    if (activityType === 'LOG') return false;
    return true;
  }), [woHistory, assetSearch, fromDate, toDate, activityType]);

  if (histLoading) return <Loading />;
  if (histError) return <Alert kind="error">{histError} <button className="link-btn" onClick={load}>Retry</button></Alert>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="toolbar" style={{ flexWrap: 'wrap' }}>
        <div className="toolbar-search"><Icon name="search" size={16} /><input value={assetSearch} onChange={e => setAssetSearch(e.target.value)} placeholder="Filter by asset..." /></div>
        <label className="field" style={{ flex: '0 0 auto' }}><span style={{ fontSize: '.75rem' }}>From</span><input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} style={{ width: 140 }} /></label>
        <label className="field" style={{ flex: '0 0 auto' }}><span style={{ fontSize: '.75rem' }}>To</span><input type="date" value={toDate} onChange={e => setToDate(e.target.value)} style={{ width: 140 }} /></label>
        <select value={activityType} onChange={e => setActivityType(e.target.value as any)}>
          <option value="ALL">All activity</option>
          <option value="WO">Work Orders only</option>
          <option value="LOG">Maintenance Logs only</option>
        </select>
        <span className="toolbar-count">{filtered.length} record{filtered.length === 1 ? '' : 's'}</span>
      </div>
      <div className="panel">
        {filtered.length === 0
          ? <EmptyState title="No maintenance history" text="No completed work orders match the current filters." />
          : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Asset</th><th>Type</th><th>Title</th><th>Completed</th><th className="hide-sm">Completed By</th></tr></thead>
                <tbody>
                  {filtered.map(o => (
                    <tr key={o.id}>
                      <td>{o.assetName || '—'}</td>
                      <td><span className="badge badge-blue">Work Order</span></td>
                      <td><strong>{o.title}</strong></td>
                      <td>{o.completedAt ? formatDate(o.completedAt) : '—'}</td>
                      <td className="hide-sm">{o.assignedTechnician || '—'}</td>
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

// ======= AssetInspectionsTab — full digital checklist implementation =======
function AssetInspectionsTab({ assets, role, onToast }: AssetTabProps) {
  const [view, setView] = useState<'list' | 'templates'>('list');
  const [inspections, setInspections] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [newInspOpen, setNewInspOpen] = useState(false);
  const [newTplOpen, setNewTplOpen] = useState(false);
  const [executeId, setExecuteId] = useState<string | null>(null);
  const [reviewId, setReviewId] = useState<string | null>(null);

  const canManage = ['ORG_ADMIN', 'ASSET_MANAGER', 'MAINTENANCE_MANAGER'].includes(role);
  const canReview = ['ORG_ADMIN', 'SUPERVISOR', 'MAINTENANCE_MANAGER', 'ASSET_MANAGER'].includes(role);

  async function load() {
    setLoading(true); setError('');
    try {
      const [ii, tt] = await Promise.all([api('/api/v1/inspections'), api('/api/v1/inspection-templates')]);
      setInspections(ii.data); setTemplates(tt.data);
    } catch (e: any) { setError(e.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  const STATUS_BADGE: Record<string, string> = { PENDING: 'badge-slate', IN_PROGRESS: 'badge-blue', SUBMITTED: 'badge-amber', REVIEWED: 'badge-green' };
  const RESULT_BADGE: Record<string, string> = { PASS: 'badge-green', FAIL: 'badge-red' };

  if (loading) return <Loading />;
  if (error) return <Alert kind="error">{error}</Alert>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        <button className={'btn btn-sm ' + (view === 'list' ? 'btn-primary' : 'btn-outline')} onClick={() => setView('list')}>Inspections</button>
        {canManage && <button className={'btn btn-sm ' + (view === 'templates' ? 'btn-primary' : 'btn-outline')} onClick={() => setView('templates')}>Templates ({templates.length})</button>}
        {canManage && view === 'list' && <button className="btn btn-primary btn-sm" onClick={() => setNewInspOpen(true)}><Icon name="plus" size={15} /> Schedule Inspection</button>}
        {canManage && view === 'templates' && <button className="btn btn-primary btn-sm" onClick={() => setNewTplOpen(true)}><Icon name="plus" size={15} /> New Template</button>}
      </div>

      {view === 'list' && (
        <div className="panel">
          <div className="panel-head"><div><h3>Inspections</h3><p>Checklist-based asset inspections with PASS/FAIL responses and evidence</p></div></div>
          {inspections.length === 0 ? (
            <EmptyState title="No inspections yet" text={templates.length === 0 ? 'Create a checklist template first, then schedule an inspection.' : 'Schedule an inspection to get started.'} action={canManage ? <button className="btn btn-primary btn-sm" onClick={() => setNewInspOpen(true)}>Schedule Inspection</button> : undefined} />
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Asset</th><th>Template</th><th className="hide-sm">Assigned to</th><th className="hide-sm">Scheduled</th><th>Status</th><th>Result</th><th></th></tr></thead>
                <tbody>
                  {inspections.map((i: any) => (
                    <tr key={i.id}>
                      <td><strong>{i.assetName}</strong><div className="muted small mono">{i.assetCode}</div></td>
                      <td>{i.templateName}</td>
                      <td className="hide-sm">{i.assignedToName || '—'}</td>
                      <td className="hide-sm">{i.scheduledDate ? formatDate(i.scheduledDate) : '—'}</td>
                      <td><span className={'badge ' + (STATUS_BADGE[i.status] || 'badge-slate')}>{titleCase(i.status)}</span></td>
                      <td>{i.overallResult ? <span className={'badge ' + (RESULT_BADGE[i.overallResult] || '')}>{i.overallResult}</span> : '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          {(i.status === 'PENDING' || i.status === 'IN_PROGRESS') && <button className="btn btn-primary btn-xs" onClick={() => setExecuteId(i.id)}>Execute</button>}
                          {i.status === 'SUBMITTED' && canReview && <button className="btn btn-teal btn-xs" onClick={() => setReviewId(i.id)}>Review</button>}
                          {i.status === 'REVIEWED' && <button className="btn btn-outline btn-xs" onClick={() => setReviewId(i.id)}>View</button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {view === 'templates' && canManage && (
        <div className="panel">
          <div className="panel-head"><div><h3>Inspection Templates</h3><p>Reusable checklists by asset category</p></div></div>
          {templates.length === 0 ? (
            <EmptyState title="No templates yet" text="Create a checklist template to start scheduling inspections." action={<button className="btn btn-primary btn-sm" onClick={() => setNewTplOpen(true)}>New Template</button>} />
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Name</th><th className="hide-sm">Category</th><th>Items</th><th>Status</th></tr></thead>
                <tbody>
                  {templates.map((t: any) => (
                    <tr key={t.id}>
                      <td><strong>{t.name}</strong>{t.description && <div className="muted small">{t.description}</div>}</td>
                      <td className="hide-sm">{t.category ? titleCase(t.category) : '—'}</td>
                      <td>{t.itemCount}</td>
                      <td><Badge value={t.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {newInspOpen && <ScheduleInspectionModal assets={assets} templates={templates} onClose={() => setNewInspOpen(false)} onSaved={(i) => { setInspections(list => [i, ...list]); setNewInspOpen(false); onToast('Inspection scheduled for ' + i.assetName + '.'); }} />}
      {newTplOpen && <InspectionTemplateModal onClose={() => setNewTplOpen(false)} onSaved={(t) => { setTemplates(list => [...list, t]); setNewTplOpen(false); onToast('Template "' + t.name + '" created.'); }} />}
      {executeId && <ExecuteInspectionModal inspectionId={executeId} role={role} onClose={() => { setExecuteId(null); load(); }} onToast={onToast} />}
      {reviewId && <ReviewInspectionModal inspectionId={reviewId} canReview={canReview} onClose={() => { setReviewId(null); load(); }} onToast={onToast} />}
    </div>
  );
}

function ScheduleInspectionModal({ assets, templates, onClose, onSaved }: { assets: any[]; templates: any[]; onClose: () => void; onSaved: (i: any) => void }) {
  const { activeOrgId } = useAuth();
  const [members, setMembers] = useState<any[]>([]);
  const [form, setForm] = useState({ assetId: '', templateId: '', assignedToUserId: '', scheduledDate: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => {
    api('/api/v1/organizations/' + activeOrgId + '/members')
      .then(r => setMembers(r.data.filter((m: any) => ['TECHNICIAN', 'ASSET_MANAGER', 'MAINTENANCE_MANAGER'].includes(m.role))))
      .catch(() => {});
  }, [activeOrgId]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const res = await api('/api/v1/inspections', { method: 'POST', body: { assetId: form.assetId, templateId: form.templateId, assignedToUserId: form.assignedToUserId || undefined, scheduledDate: form.scheduledDate || undefined } });
      onSaved(res.data);
    } catch (e: any) { setError(e.message); }
    setBusy(false);
  }

  const activeTemplates = templates.filter(t => t.status === 'ACTIVE');
  return (
    <Modal title="Schedule Inspection" subtitle="Assign a checklist template to an asset." onClose={onClose}
      footer={<><button className="btn btn-outline" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="sched-insp-form" type="submit" disabled={busy}>{busy ? 'Scheduling...' : 'Schedule'}</button></>}>
      {error && <Alert kind="error">{error}</Alert>}
      <form id="sched-insp-form" className="form-stack" onSubmit={submit}>
        <label className="field"><span>Asset <span className="req">*</span></span>
          <select value={form.assetId} onChange={e => set('assetId', e.target.value)} required>
            <option value="">Select asset...</option>
            {assets.map(a => <option key={a.id} value={a.id}>{a.assetCode} — {a.name}</option>)}
          </select>
        </label>
        <label className="field"><span>Checklist template <span className="req">*</span></span>
          <select value={form.templateId} onChange={e => set('templateId', e.target.value)} required>
            <option value="">Select template...</option>
            {activeTemplates.map(t => <option key={t.id} value={t.id}>{t.name} ({t.itemCount} items)</option>)}
          </select>
        </label>
        <label className="field"><span>Assign to</span>
          <select value={form.assignedToUserId} onChange={e => set('assignedToUserId', e.target.value)}>
            <option value="">Unassigned (anyone can start)</option>
            {members.map(m => <option key={m.id} value={m.id}>{m.fullName} ({m.role})</option>)}
          </select>
        </label>
        <label className="field"><span>Scheduled date</span><input type="date" value={form.scheduledDate} onChange={e => set('scheduledDate', e.target.value)} /></label>
      </form>
    </Modal>
  );
}

function InspectionTemplateModal({ onClose, onSaved }: { onClose: () => void; onSaved: (t: any) => void }) {
  const CATEGORIES = ['MECHANICAL', 'HVAC', 'ELECTRICAL', 'PLUMBING', 'STRUCTURAL', 'IT_INFRASTRUCTURE', 'VEHICLES', 'PRODUCTION_EQUIPMENT', 'SAFETY_EQUIPMENT', 'OFFICE_EQUIPMENT', 'OTHER'];
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [items, setItems] = useState([{ question: '', requiresCommentOnFail: true, requiresPhotoOnFail: false }]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function addItem() { setItems(list => [...list, { question: '', requiresCommentOnFail: true, requiresPhotoOnFail: false }]); }
  function removeItem(idx: number) { setItems(list => list.filter((_, i) => i !== idx)); }
  function setItem(idx: number, k: string, v: any) { setItems(list => list.map((it, i) => i === idx ? { ...it, [k]: v } : it)); }

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const res = await api('/api/v1/inspection-templates', { method: 'POST', body: { name, category: category || undefined, description: description || undefined, items } });
      onSaved(res.data);
    } catch (e: any) { setError(e.message); }
    setBusy(false);
  }

  return (
    <Modal title="New Inspection Template" subtitle="Define a reusable checklist for asset inspections." onClose={onClose} wide
      footer={<><button className="btn btn-outline" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="tmpl-form" type="submit" disabled={busy}>{busy ? 'Creating...' : 'Create Template'}</button></>}>
      {error && <Alert kind="error">{error}</Alert>}
      <form id="tmpl-form" className="form-stack" onSubmit={submit}>
        <div className="form-grid-2">
          <label className="field"><span>Template name <span className="req">*</span></span><input value={name} onChange={e => setName(e.target.value)} required minLength={2} maxLength={120} placeholder="Pump inspection checklist" /></label>
          <label className="field"><span>Asset category</span>
            <select value={category} onChange={e => setCategory(e.target.value)}>
              <option value="">All categories</option>
              {CATEGORIES.map(c => <option key={c} value={c}>{titleCase(c)}</option>)}
            </select>
          </label>
        </div>
        <label className="field"><span>Description</span><input value={description} onChange={e => setDescription(e.target.value)} placeholder="When and how to use this checklist" /></label>
        <div className="sub-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h4 style={{ margin: 0 }}>Checklist items ({items.length})</h4>
            <button type="button" className="btn btn-outline btn-sm" onClick={addItem}><Icon name="plus" size={14} /> Add item</button>
          </div>
          {items.map((it, idx) => (
            <div key={idx} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 10, padding: 10, background: '#f8fafc', borderRadius: 8 }}>
              <div style={{ flex: 1 }}>
                <input value={it.question} onChange={e => setItem(idx, 'question', e.target.value)} placeholder={`Check item ${idx + 1}...`} required minLength={3} style={{ marginBottom: 6 }} />
                <div style={{ display: 'flex', gap: 16, fontSize: '.8rem' }}>
                  <label style={{ display: 'flex', gap: 4, alignItems: 'center', cursor: 'pointer' }}>
                    <input type="checkbox" style={{ width: 'auto' }} checked={it.requiresCommentOnFail} onChange={e => setItem(idx, 'requiresCommentOnFail', e.target.checked)} />
                    Require comment on FAIL
                  </label>
                  <label style={{ display: 'flex', gap: 4, alignItems: 'center', cursor: 'pointer' }}>
                    <input type="checkbox" style={{ width: 'auto' }} checked={it.requiresPhotoOnFail} onChange={e => setItem(idx, 'requiresPhotoOnFail', e.target.checked)} />
                    Require photo on FAIL
                  </label>
                </div>
              </div>
              {items.length > 1 && <button type="button" className="btn btn-outline btn-xs text-danger" onClick={() => removeItem(idx)}>✕</button>}
            </div>
          ))}
        </div>
      </form>
    </Modal>
  );
}

function ExecuteInspectionModal({ inspectionId, role, onClose, onToast }: { inspectionId: string; role: string; onClose: () => void; onToast: (msg: string) => void }) {
  const [insp, setInsp] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [responses, setResponses] = useState<Record<string, { response: string; comment: string; evidence: string }>>({});
  const [submitting, setSubmitting] = useState(false);
  const [notes, setNotes] = useState('');

  async function load() {
    setLoading(true);
    try {
      const res = await api('/api/v1/inspections/' + inspectionId);
      setInsp(res.data);
      // Pre-fill existing responses
      const existing: Record<string, any> = {};
      for (const r of res.data.responses || []) {
        existing[r.itemId] = { response: r.response, comment: r.comment || '', evidence: '' };
      }
      setResponses(existing);
      // Start it if still pending
      if (res.data.status === 'PENDING') {
        await api('/api/v1/inspections/' + inspectionId + '/start', { method: 'POST', body: {} });
      }
    } catch (e: any) { setError(e.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, [inspectionId]);

  async function saveResponse(itemId: string) {
    const r = responses[itemId];
    if (!r?.response) return;
    setError('');
    try {
      await api('/api/v1/inspections/' + inspectionId + '/respond', {
        method: 'POST',
        body: { itemId, response: r.response, comment: r.comment || undefined, evidence: r.evidence || undefined },
      });
    } catch (e: any) { setError(e.message); }
  }

  async function handleEvidence(itemId: string, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError('Photo must be JPEG, PNG or WebP.'); return; }
    if (file.size > 2 * 1024 * 1024) { setError('Photo must be 2 MB or smaller.'); return; }
    const dataUrl = await readFileAsDataUrl(file);
    setResponses(prev => ({ ...prev, [itemId]: { ...prev[itemId], evidence: dataUrl } }));
  }

  async function submit() {
    // Save all unsaved responses first
    if (!insp) return;
    setSubmitting(true); setError('');
    try {
      for (const item of insp.templateItems) {
        const r = responses[item.id];
        if (r?.response) {
          await api('/api/v1/inspections/' + inspectionId + '/respond', {
            method: 'POST',
            body: { itemId: item.id, response: r.response, comment: r.comment || undefined, evidence: r.evidence || undefined },
          });
        }
      }
      await api('/api/v1/inspections/' + inspectionId + '/submit', { method: 'POST', body: { notes } });
      onToast('Inspection submitted.');
      onClose();
    } catch (e: any) { setError(e.message); }
    setSubmitting(false);
  }

  if (loading) return <Modal title="Execute Inspection" onClose={onClose} footer={null}><Loading /></Modal>;

  const totalItems = insp?.templateItems?.length || 0;
  const answered = Object.values(responses).filter((r: any) => r.response).length;

  return (
    <Modal title={insp ? 'Inspect: ' + insp.assetName : 'Inspection'} subtitle={insp?.templateName} onClose={onClose} wide
      footer={<>
        <span className="muted small">{answered}/{totalItems} items answered</span>
        <button className="btn btn-outline" onClick={onClose}>Save & close</button>
        <button className="btn btn-primary" disabled={submitting || answered < totalItems} onClick={submit}>{submitting ? 'Submitting...' : 'Submit Inspection'}</button>
      </>}>
      {error && <Alert kind="error">{error}</Alert>}
      {insp && (
        <div className="form-stack">
          {insp.templateItems.map((item: any, idx: number) => {
            const r = responses[item.id] || { response: '', comment: '', evidence: '' };
            const isFail = r.response === 'FAIL';
            return (
              <div key={item.id} className="sub-card" style={{ borderColor: isFail ? '#fca5a5' : r.response === 'PASS' ? '#86efac' : '#e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 8 }}>
                  <div><span className="muted small">#{idx + 1}</span> <strong>{item.question}</strong></div>
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    {['PASS', 'FAIL', 'NA'].map(val => (
                      <button key={val} type="button"
                        className={'btn btn-xs ' + (r.response === val ? (val === 'PASS' ? 'btn-teal' : val === 'FAIL' ? 'btn-danger' : 'btn-primary') : 'btn-outline')}
                        onClick={() => { setResponses(prev => ({ ...prev, [item.id]: { ...r, response: val } })); }}
                      >{val}</button>
                    ))}
                  </div>
                </div>
                {isFail && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 6 }}>
                    <input value={r.comment} onChange={e => setResponses(prev => ({ ...prev, [item.id]: { ...r, comment: e.target.value } }))}
                      placeholder={item.requiresCommentOnFail ? 'Comment required *' : 'Optional comment'} />
                    {(item.requiresPhotoOnFail || r.evidence) && (
                      <label className="btn btn-outline btn-xs file-btn" style={{ width: 'fit-content' }}>
                        {r.evidence ? '✓ Photo attached' : (item.requiresPhotoOnFail ? 'Upload photo (required)' : 'Upload photo')}
                        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => handleEvidence(item.id, e)} hidden />
                      </label>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          <label className="field"><span>Overall notes (optional)</span><textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="General observations..." /></label>
        </div>
      )}
    </Modal>
  );
}

function ReviewInspectionModal({ inspectionId, canReview, onClose, onToast }: { inspectionId: string; canReview: boolean; onClose: () => void; onToast: (msg: string) => void }) {
  const [insp, setInsp] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api('/api/v1/inspections/' + inspectionId)
      .then(r => { setInsp(r.data); setLoading(false); })
      .catch((e: any) => { setError(e.message); setLoading(false); });
  }, [inspectionId]);

  async function submitReview() {
    setBusy(true); setError('');
    try {
      await api('/api/v1/inspections/' + inspectionId + '/review', { method: 'POST', body: { reviewNote } });
      onToast('Inspection reviewed.');
      onClose();
    } catch (e: any) { setError(e.message); }
    setBusy(false);
  }

  const RESULT_COLOR: Record<string, string> = { PASS: 'text-success', FAIL: 'text-danger' };

  return (
    <Modal title={insp ? 'Review: ' + insp.assetName : 'Inspection'} subtitle={insp?.templateName} onClose={onClose} wide
      footer={<>
        <button className="btn btn-outline" onClick={onClose}>Close</button>
        {canReview && insp?.status === 'SUBMITTED' && <button className="btn btn-primary" disabled={busy} onClick={submitReview}>{busy ? 'Saving...' : 'Mark as Reviewed'}</button>}
      </>}>
      {error && <Alert kind="error">{error}</Alert>}
      {loading ? <Loading /> : !insp ? null : (
        <div className="form-stack">
          <div className="info-grid">
            <div><span>Asset</span><strong>{insp.assetName}</strong></div>
            <div><span>Template</span><strong>{insp.templateName}</strong></div>
            <div><span>Assigned to</span><strong>{insp.assignedToName || '—'}</strong></div>
            <div><span>Submitted</span><strong>{insp.submittedAt ? formatDateTime(insp.submittedAt) : '—'}</strong></div>
            <div><span>Overall result</span><strong className={RESULT_COLOR[insp.overallResult] || ''}>{insp.overallResult || '—'}</strong></div>
            {insp.workOrderId && <div><span>Work order created</span><strong className="text-warning">Yes (failed items)</strong></div>}
          </div>
          {insp.notes && <div className="sub-card"><h4>Inspector notes</h4><p>{insp.notes}</p></div>}
          <div className="sub-card">
            <h4>Checklist responses</h4>
            <div className="table-wrap">
              <table>
                <thead><tr><th>#</th><th>Check</th><th>Response</th><th>Comment</th></tr></thead>
                <tbody>
                  {(insp.responses || []).map((r: any, idx: number) => (
                    <tr key={r.id} className={r.response === 'FAIL' ? 'text-danger' : ''}>
                      <td>{idx + 1}</td>
                      <td>{r.question}</td>
                      <td><strong>{r.response}</strong></td>
                      <td>{r.comment || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {canReview && insp.status === 'SUBMITTED' && (
            <label className="field"><span>Review note</span><textarea rows={2} value={reviewNote} onChange={e => setReviewNote(e.target.value)} placeholder="Optional supervisor notes..." /></label>
          )}
          {insp.reviewNote && <div className="sub-card"><h4>Supervisor note</h4><p>{insp.reviewNote}</p><div className="muted small">Reviewed by {insp.reviewedByName} · {formatDateTime(insp.reviewedAt)}</div></div>}
        </div>
      )}
    </Modal>
  );
}

// ======= AssetLifecycleTab =======
const LIFECYCLE_STAGES = ['OPERATIONAL', 'UNDER_MAINTENANCE', 'OUT_OF_SERVICE', 'RETIRED'] as const;
const STAGE_LABELS: Record<string, string> = {
  OPERATIONAL: 'Operational', UNDER_MAINTENANCE: 'Under Maintenance',
  OUT_OF_SERVICE: 'Out of Service', RETIRED: 'Retired',
};

function AssetLifecycleTab({ assets, onToast, onAssetsChange }: AssetTabProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [newStatus, setNewStatus] = useState('OPERATIONAL');
  const [applying, setApplying] = useState(false);
  const [lifecycleError, setLifecycleError] = useState('');

  const grouped = useMemo(() => {
    const map: Record<string, any[]> = {};
    for (const s of LIFECYCLE_STAGES) map[s] = [];
    for (const a of assets) {
      if (map[a.status]) map[a.status].push(a);
      else map['OPERATIONAL'].push(a);
    }
    return map;
  }, [assets]);

  function toggleSelect(id: string) {
    setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }

  function daysInStatus(a: any): number {
    return Math.floor((Date.now() - Date.parse(a.updatedAt)) / 86400000);
  }

  async function applyBulk() {
    setApplying(true); setLifecycleError('');
    const ids = Array.from(selectedIds);
    const results = await Promise.allSettled(
      ids.map(id => api('/api/v1/assets/' + id, { method: 'PATCH', body: { status: newStatus } }))
    );
    const updated: any[] = [];
    const failed: string[] = [];
    results.forEach((r, i) => {
      if (r.status === 'fulfilled') updated.push(r.value.data);
      else failed.push(ids[i] + ': ' + ((r as any).reason?.message || 'Error'));
    });
    if (updated.length > 0) {
      onAssetsChange(assets.map(a => updated.find(x => x.id === a.id) ?? a));
      setSelectedIds(new Set());
      onToast(updated.length + ' asset' + (updated.length === 1 ? '' : 's') + ' updated.');
    }
    if (failed.length > 0) setLifecycleError(failed.join('; '));
    setApplying(false);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {lifecycleError && <Alert kind="error">{lifecycleError}</Alert>}
      {selectedIds.size > 0 && (
        <div className="panel" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px', background: '#eff6ff' }}>
          <strong>{selectedIds.size} selected</strong>
          <span>Move to:</span>
          <select value={newStatus} onChange={e => setNewStatus(e.target.value)} style={{ width: 'auto' }}>
            {LIFECYCLE_STAGES.map(s => <option key={s} value={s}>{STAGE_LABELS[s]}</option>)}
          </select>
          <button className="btn btn-primary btn-sm" disabled={applying} onClick={applyBulk}>{applying ? 'Applying...' : 'Apply'}</button>
          <button className="btn btn-outline btn-sm" onClick={() => setSelectedIds(new Set())}>Clear</button>
        </div>
      )}
      {LIFECYCLE_STAGES.map(stage => (
        <div key={stage} className="panel">
          <div className="panel-head"><div><h3>{STAGE_LABELS[stage]} ({grouped[stage].length})</h3></div></div>
          {grouped[stage].length === 0
            ? <div className="empty-inline">No assets in this stage.</div>
            : (
              <div className="table-wrap">
                <table>
                  <thead><tr><th style={{ width: 32 }}></th><th>Asset</th><th className="hide-sm">Code</th><th className="hide-sm">Days in Status</th></tr></thead>
                  <tbody>
                    {grouped[stage].map(a => (
                      <tr key={a.id}>
                        <td><input type="checkbox" checked={selectedIds.has(a.id)} onChange={() => toggleSelect(a.id)} aria-label={'Select ' + a.name} /></td>
                        <td><div className="asset-cell"><PhotoThumb assetId={a.id} size={36} /><strong>{a.name}</strong></div></td>
                        <td className="hide-sm"><span className="mono">{a.assetCode}</span></td>
                        <td className="hide-sm">{daysInStatus(a)} day{daysInStatus(a) === 1 ? '' : 's'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          }
        </div>
      ))}
    </div>
  );
}

// ======= Risk & Intelligence Tab =======
function RiskIntelligenceTab({ assets, role }: AssetTabProps) {
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [failureAsset, setFailureAsset] = useState<any>(null);
  const [qrAsset, setQrAsset] = useState<any>(null);

  useEffect(() => {
    setLoading(true);
    api('/api/v1/assets/risk-dashboard')
      .then(r => { setDashboard(r.data); setLoading(false); })
      .catch((e: any) => { setError(e.message); setLoading(false); });
  }, []);

  const CRIT_COLOR: Record<string, string> = { CRITICAL: 'text-danger', HIGH: 'text-warning', MEDIUM: '', LOW: 'text-success' };
  const RISK_BAR: Record<string, string> = { CRITICAL: '#ef4444', HIGH: '#f59e0b', MEDIUM: '#3b82f6', LOW: '#22c55e' };

  if (loading) return <Loading />;
  if (error) return <Alert kind="error">{error}</Alert>;
  if (!dashboard) return null;

  const { summary, assets: riskAssets } = dashboard;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Summary strip */}
      <div className="stats-grid">
        <div className="stat-card"><div className="stat-icon tone-red"><Icon name="alert" size={22} /></div><div><div className="stat-label">Critical Risk</div><div className="stat-value">{summary.critical}</div><div className="stat-sub">Score ≥ 80</div></div></div>
        <div className="stat-card"><div className="stat-icon tone-amber"><Icon name="alert" size={22} /></div><div><div className="stat-label">High Risk</div><div className="stat-value">{summary.high}</div><div className="stat-sub">Score 60–79</div></div></div>
        <div className="stat-card"><div className="stat-icon tone-blue"><Icon name="assets" size={22} /></div><div><div className="stat-label">Medium Risk</div><div className="stat-value">{summary.medium}</div><div className="stat-sub">Score 35–59</div></div></div>
        <div className="stat-card"><div className="stat-icon tone-green"><Icon name="check" size={22} /></div><div><div className="stat-label">Total Downtime</div><div className="stat-value">{Math.round(summary.totalDowntimeMinutes / 60)}h</div><div className="stat-sub">Across all assets</div></div></div>
      </div>

      {/* Risk table */}
      <div className="panel">
        <div className="panel-head"><div><h3>Asset Risk Dashboard</h3><p>Composite risk score = condition severity × criticality weight. Higher = more urgent attention.</p></div></div>
        {riskAssets.length === 0 ? (
          <EmptyState title="No assets registered" text="Register assets to see their risk scores." action={<button className="btn btn-primary btn-sm" onClick={() => navigate('/assets?new=1')}>Add Asset</button>} />
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Asset</th><th className="hide-sm">Category</th><th className="hide-sm">Location</th><th>Criticality</th><th>Condition</th><th>Risk Score</th><th className="hide-sm">Faults</th><th className="hide-sm">Downtime</th><th></th></tr></thead>
              <tbody>
                {riskAssets.map((a: any) => (
                  <tr key={a.id} className={a.riskScore >= 80 ? 'row-critical' : ''}>
                    <td><strong>{a.name}</strong><div className="muted small mono">{a.assetCode}</div></td>
                    <td className="hide-sm">{titleCase(a.category)}</td>
                    <td className="hide-sm">{a.location || '—'}</td>
                    <td><span className={CRIT_COLOR[a.criticality] || ''}><strong>{a.criticality}</strong></span></td>
                    <td><Badge value={a.condition} /></td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 60, height: 6, background: '#e2e8f0', borderRadius: 3, overflow: 'hidden' }}>
                          <div style={{ width: a.riskScore + '%', height: '100%', background: RISK_BAR[a.riskScore >= 80 ? 'CRITICAL' : a.riskScore >= 60 ? 'HIGH' : a.riskScore >= 35 ? 'MEDIUM' : 'LOW'], borderRadius: 3 }} />
                        </div>
                        <strong>{a.riskScore}</strong>
                      </div>
                    </td>
                    <td className="hide-sm">{a.faultCount}{a.openFaults > 0 && <span className="text-danger"> ({a.openFaults} open)</span>}</td>
                    <td className="hide-sm">{a.downtimeMinutes >= 60 ? Math.round(a.downtimeMinutes / 60) + 'h' : a.downtimeMinutes + 'm'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button className="btn btn-outline btn-xs" onClick={() => setFailureAsset(a)} title="Failure analysis">Analysis</button>
                        <button className="btn btn-outline btn-xs" onClick={() => setQrAsset(a)} title="QR code">QR</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Failure analysis modal */}
      {failureAsset && <FailureAnalysisModal asset={failureAsset} onClose={() => setFailureAsset(null)} />}

      {/* QR code modal */}
      {qrAsset && <QrCodeModal asset={qrAsset} onClose={() => setQrAsset(null)} />}
    </div>
  );
}

function FailureAnalysisModal({ asset, onClose }: { asset: any; onClose: () => void }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/v1/assets/' + asset.id + '/failures')
      .then(r => { setData(r.data); setLoading(false); })
      .catch((e: any) => { setError(e.message); setLoading(false); });
  }, [asset.id]);

  return (
    <Modal title={'Failure Analysis — ' + asset.name} subtitle={asset.assetCode + ' · ' + titleCase(asset.category)} onClose={onClose}
      footer={<button className="btn btn-outline" onClick={onClose}>Close</button>} wide>
      {error && <Alert kind="error">{error}</Alert>}
      {loading ? <Loading /> : !data ? null : (
        <div className="form-stack">
          <div className="info-grid">
            <div><span>Total fault reports</span><strong>{data.totalFaults}</strong></div>
            <div><span>Resolved</span><strong>{data.resolvedFaults}</strong></div>
            <div><span>Repeat risk</span><strong className={data.repeatRisk === 'HIGH' ? 'text-danger' : data.repeatRisk === 'MEDIUM' ? 'text-warning' : 'text-success'}>{data.repeatRisk}</strong></div>
          </div>

          {data.recommendation && (
            <div className="lp-callout" style={{ background: '#fff7ed', borderColor: '#fed7aa' }}>
              <div className="lp-callout-icon">⚠️</div>
              <div><strong style={{ color: '#92400e' }}>Recommendation</strong><p style={{ color: '#78350f', fontSize: '.875rem', marginTop: 4 }}>{data.recommendation}</p></div>
            </div>
          )}

          {data.repeatedPatterns.length > 0 && (
            <div className="sub-card">
              <h4>Repeated failure patterns</h4>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Pattern</th><th>Occurrences</th></tr></thead>
                  <tbody>
                    {data.repeatedPatterns.map((p: any, i: number) => (
                      <tr key={i}><td>{p.pattern}</td><td><strong className="text-danger">{p.occurrences}×</strong></td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {data.partsHistory.length > 0 && (
            <div className="sub-card">
              <h4>Parts history on this asset</h4>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>SKU</th><th>Part</th><th>Requests</th><th>Total qty</th></tr></thead>
                  <tbody>
                    {data.partsHistory.map((p: any) => (
                      <tr key={p.sku}><td className="mono small">{p.sku}</td><td>{p.partName}</td><td>{p.requestCount}</td><td>{p.totalQuantity}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {data.recentFaults.length > 0 && (
            <div className="sub-card">
              <h4>Recent fault work orders</h4>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>#</th><th>Title</th><th>Priority</th><th>Status</th><th className="hide-sm">Reported</th></tr></thead>
                  <tbody>
                    {data.recentFaults.map((w: any) => (
                      <tr key={w.id}><td className="mono small">{w.code}</td><td>{w.title}</td><td><Badge value={w.priority} /></td><td><Badge value={w.status} /></td><td className="hide-sm">{formatDate(w.createdAt)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

function QrCodeModal({ asset, onClose }: { asset: any; onClose: () => void }) {
  const [qrData, setQrData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api('/api/v1/assets/' + asset.id + '/qr')
      .then(r => { setQrData(r.data); setLoading(false); })
      .catch((e: any) => { setError(e.message); setLoading(false); });
  }, [asset.id]);

  function copy() {
    if (!qrData?.url) return;
    navigator.clipboard?.writeText(qrData.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Modal title={'Asset QR Code — ' + asset.name} subtitle={asset.assetCode} onClose={onClose}
      footer={<button className="btn btn-outline" onClick={onClose}>Close</button>}>
      {error && <Alert kind="error">{error}</Alert>}
      {loading ? <Loading /> : !qrData ? null : (
        <div style={{ textAlign: 'center', padding: '12px 0' }}>
          <p className="muted small" style={{ marginBottom: 16 }}>
            Print and attach this URL label to the physical asset. When scanned, it opens the asset record directly.
          </p>
          {/* QR rendered via a free API (browser-side, no server dependency) */}
          <img
            src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(qrData.url)}`}
            alt={'QR code for ' + asset.name}
            style={{ width: 200, height: 200, border: '1px solid #e2e8f0', borderRadius: 8 }}
          />
          <div className="copy-row" style={{ marginTop: 16 }}>
            <code style={{ fontSize: '.78rem', wordBreak: 'break-all' }}>{qrData.url}</code>
            <button className="btn btn-outline btn-xs" onClick={copy}>{copied ? 'Copied!' : 'Copy URL'}</button>
          </div>
          <div className="muted small" style={{ marginTop: 10 }}>
            Asset: <strong>{qrData.name}</strong> · Code: <strong>{qrData.assetCode}</strong>
          </div>
        </div>
      )}
    </Modal>
  );
}
