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

export default function Assets() {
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
          {canWrite && <button className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}><Icon name="plus" size={15} /> Add Asset</button>}
        </div>
      </div>
      {error && <Alert kind="error">{error}</Alert>}
      <Toast message={toast} onClose={() => setToast('')} />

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
                    <td>
                      <div className="asset-cell">
                        <PhotoThumb assetId={a.id} />
                        <div><strong>{a.name}</strong><div className="muted small mono">{a.assetCode}</div></div>
                      </div>
                    </td>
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
