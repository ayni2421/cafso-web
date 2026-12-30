import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, downloadCsv, fetchBlobUrl, readFileAsDataUrl } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Alert, Badge, EmptyState, Loading, Modal, StatCard, Toast } from '../components/ui';
import { Icon } from '../components/Icon';
import { formatDate, formatDateTime, titleCase } from '../lib/format';

const STATUSES = ['REPORTED', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'SUBMITTED', 'RETURNED', 'COMPLETED'];
const PRIORITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

interface WOTabProps {
  orders: any[];
  assets: any[];
  members: any[];
  role: string;
  userId: string;
  activeOrgId: string;
  onToast: (msg: string) => void;
  onOrdersChange: (orders: any[]) => void;
  onLoad: () => void;
}

function EvidenceImage({ woId }: { woId: string }) {
  const [url, setUrl] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    let active = true;
    let objectUrl = '';
    fetchBlobUrl('/api/v1/work-orders/' + woId + '/evidence')
      .then((u) => { objectUrl = u; if (active) setUrl(u); else URL.revokeObjectURL(u); })
      .catch((e) => { if (active) setErr(e.message || 'Evidence is not available.'); });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [woId]);
  if (err) return <div className="muted small">{err}</div>;
  if (!url) return <div className="muted small">Loading evidence photo...</div>;
  return <img className="evidence-img" src={url} alt="Work evidence" />;
}

export default function WorkOrders({ initialTab }: { initialTab?: string } = {}) {
  const { user, role, activeOrgId } = useAuth();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const activeTab = initialTab || 'work-orders';
  const tabProps: WOTabProps = {
    orders,
    assets,
    members,
    role,
    userId: user?.id || '',
    activeOrgId: activeOrgId || '',
    onToast: setToast,
    onOrdersChange: setOrders,
    onLoad: load,
  };
  const heading = role === 'TECHNICIAN' ? 'My Jobs' : role === 'REQUESTER' ? 'My Service Requests' : 'Work Orders';
  const sub = role === 'TECHNICIAN' ? 'Assigned field jobs. Accept, execute and submit work with evidence.'
    : role === 'REQUESTER' ? 'Report equipment faults and track repair progress.'
    : 'Create, prioritize, assign and verify maintenance work.';

  async function load() {
    setLoading(true); setError('');
    try {
      const reqs: Promise<any>[] = [api('/api/v1/work-orders'), api('/api/v1/assets')];
      if (['ORG_ADMIN', 'DISPATCHER', 'SUPERVISOR'].includes(role)) reqs.push(api('/api/v1/organizations/' + activeOrgId + '/members'));
      const results = await Promise.all(reqs);
      setOrders(results[0].data);
      setAssets(results[1].data);
      if (results[2]) setMembers(results[2].data);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, [role, activeOrgId]);

  useEffect(() => {
    if (params.get('new') === '1') { setNewOpen(true); params.delete('new'); setParams(params, { replace: true }); }
    const open = params.get('open');
    if (open) { setSelectedId(open); params.delete('open'); setParams(params, { replace: true }); }
  }, [params, setParams]);

  const technicians = useMemo(() => members.filter((m) => m.role === 'TECHNICIAN'), [members]);
  const filtered = useMemo(() => orders.filter((o) => {
    const q = search.trim().toLowerCase();
    const matchQ = !q || [o.code, o.title, o.description, o.assetName, o.assetCode, o.assignedTechnician, o.reportedBy].some((v) => String(v || '').toLowerCase().includes(q));
    return matchQ && (!statusFilter || o.status === statusFilter) && (!priorityFilter || o.priority === priorityFilter);
  }), [orders, search, statusFilter, priorityFilter]);

  const openCount = orders.filter((o) => o.status !== 'COMPLETED').length;
  const pendingReview = orders.filter((o) => o.status === 'SUBMITTED').length;
  const overdue = orders.filter((o) => o.overdue).length;

  function updateOrder(updated: any, message: string) {
    setOrders((list) => list.map((o) => o.id === updated.id ? updated : o));
    setToast(message);
  }

  function exportCsv() {
    downloadCsv('cafso-work-orders.csv', [
      ['Code', 'Title', 'Asset', 'Priority', 'Status', 'Reported by', 'Technician', 'Due', 'Created', 'Completed'],
      ...filtered.map((o) => [o.code, o.title, o.assetName || o.assetCode || '', o.priority, o.status, o.reportedBy || '', o.assignedTechnician || '', o.dueAt || '', o.createdAt, o.completedAt || '']),
    ]);
  }

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>{heading}</h1><p>{sub}</p></div>
        <div className="page-head-actions">
          <button className="btn btn-outline btn-sm" onClick={load}><Icon name="refresh" size={15} /> Refresh</button>
          {activeTab === 'work-orders' && <button className="btn btn-outline btn-sm hide-sm" onClick={exportCsv}><Icon name="download" size={15} /> Export CSV</button>}
          {activeTab === 'work-orders' && <button className="btn btn-teal btn-sm" onClick={() => setNewOpen(true)}><Icon name="plus" size={15} /> Report Fault</button>}
        </div>
      </div>
      {error && <Alert kind="error">{error}</Alert>}
      <Toast message={toast} onClose={() => setToast('')} />
      {role !== 'TECHNICIAN' && (
      <div className="tabs">
        <button className={activeTab === 'work-orders' ? 'active' : ''} onClick={() => navigate('/work-orders')}>Work Orders</button>
        <button className={activeTab === 'maintenance-requests' ? 'active' : ''} onClick={() => navigate('/maintenance-requests')}>Maintenance Requests</button>
        {['ORG_ADMIN','DISPATCHER','MAINTENANCE_MANAGER','SUPERVISOR'].includes(role) && (
          <button className={activeTab === 'dispatch' ? 'active' : ''} onClick={() => navigate('/dispatch')}>Dispatch</button>
        )}
        <button className={activeTab === 'field-activities' ? 'active' : ''} onClick={() => navigate('/field-activities')}>Field Activities</button>
        <button className={activeTab === 'calendar' ? 'active' : ''} onClick={() => navigate('/work-orders/calendar')}>Calendar</button>
        <button className={activeTab === 'history' ? 'active' : ''} onClick={() => navigate('/work-orders/history')}>History</button>
      </div>
      )}

      {activeTab === 'work-orders' && (
      <>
      <div className="stats-grid">
        <StatCard label="Total Work Orders" value={orders.length} sub="Visible to your role" icon="workorders" tone="blue" />
        <StatCard label="Open" value={openCount} sub="Not yet completed" icon="clock" tone="amber" />
        <StatCard label="Pending Verification" value={pendingReview} sub="Waiting for supervisor" icon="check" tone="violet" />
        <StatCard label="Overdue" value={overdue} sub="Past SLA deadline" icon="alert" tone="red" />
      </div>

      <div className="toolbar">
        <div className="toolbar-search"><Icon name="search" size={16} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search code, asset, issue..." /></div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
        </select>
        <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} aria-label="Filter by priority">
          <option value="">All priorities</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{titleCase(p)}</option>)}
        </select>
        <span className="toolbar-count">{filtered.length} result{filtered.length === 1 ? '' : 's'}</span>
      </div>

      <div className="panel">
        {loading ? <Loading /> : filtered.length === 0 ? (
          <EmptyState title="No work orders found" text={orders.length === 0 ? 'No work orders yet. Report a fault to create one.' : 'Try another search or filter.'} action={<button className="btn btn-teal btn-sm" onClick={() => setNewOpen(true)}>Report Fault</button>} />
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>#</th><th>Issue</th><th className="hide-sm">Asset</th><th className="hide-sm">Priority</th><th>Status</th><th className="hide-sm">Technician</th><th className="hide-sm">Due</th><th></th></tr></thead>
              <tbody>
                {filtered.map((o) => (
                  <tr key={o.id} className="row-click" onClick={() => setSelectedId(o.id)}>
                    <td className="mono nowrap">{o.code}</td>
                    <td><strong>{o.title}</strong><div className="muted small">{o.source === 'PLAN' ? 'From maintenance plan' : 'Reported by ' + (o.reportedBy || '—')}</div></td>
                    <td className="hide-sm">{o.assetName || '—'}{o.assetCode && <div className="muted small mono">{o.assetCode}</div>}</td>
                    <td className="hide-sm"><Badge value={o.priority} /></td>
                    <td><Badge value={o.status} /></td>
                    <td className="hide-sm">{o.assignedTechnician || '—'}</td>
                    <td className="hide-sm">{o.dueAt ? <span className={o.overdue ? 'text-danger' : ''}>{formatDate(o.dueAt)}</span> : '—'}</td>
                    <td><button className="btn btn-outline btn-xs" onClick={(e) => { e.stopPropagation(); setSelectedId(o.id); }}>Open</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {newOpen && <ReportFaultModal assets={assets} onClose={() => setNewOpen(false)} onCreated={(wo) => { setOrders((list) => [wo, ...list]); setNewOpen(false); setToast('Fault reported as work order ' + wo.code + '.'); }} />}
      {selectedId && (
        <WorkOrderDetailModal
          id={selectedId}
          role={role}
          userId={user?.id || ''}
          technicians={technicians}
          onClose={() => setSelectedId(null)}
          onUpdated={updateOrder}
        />
      )}
      </>
      )}

      {activeTab === 'maintenance-requests' && <MaintenanceRequestsTab {...tabProps} />}
      {activeTab === 'dispatch' && <DispatchTab {...tabProps} />}
      {activeTab === 'field-activities' && <FieldActivitiesTab {...tabProps} />}
      {activeTab === 'calendar' && <WorkOrderCalendarTab {...tabProps} />}
      {activeTab === 'history' && <WorkOrderHistoryTab {...tabProps} />}
    </div>
  );
}

function MaintenanceRequestsTab({ orders, assets, role, userId, onToast, onOrdersChange }: WOTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [newOpen, setNewOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const isManager = ['ORG_ADMIN', 'MAINTENANCE_MANAGER', 'ASSET_MANAGER'].includes(role);
  const visible = useMemo(() =>
    orders.filter(o => isManager ? true : o.reportedByUserId === userId),
    [orders, isManager, userId]
  );
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visible.filter(o =>
      (!q || [o.code, o.title, o.assetName, o.reportedBy].some(v => String(v || '').toLowerCase().includes(q))) &&
      (!statusFilter || o.status === statusFilter)
    );
  }, [visible, search, statusFilter]);

  return (
    <div className="page" style={{ gap: 14 }}>
      <div className="toolbar">
        <div className="toolbar-search">
          <Icon name="search" size={16} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search requests..." />
        </div>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>
          {STATUSES.map(s => <option key={s} value={s}>{titleCase(s)}</option>)}
        </select>
        <span className="toolbar-count">{filtered.length} result{filtered.length === 1 ? '' : 's'}</span>
        <button className="btn btn-teal btn-sm" onClick={() => setNewOpen(true)}>
          <Icon name="plus" size={15} /> New Maintenance Request
        </button>
      </div>
      <div className="panel">
        {filtered.length === 0
          ? <EmptyState title="No maintenance requests" text={visible.length === 0 ? 'No requests found.' : 'Try another search or filter.'} />
          : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>#</th><th>Issue</th><th className="hide-sm">Asset</th><th className="hide-sm">Priority</th><th>Status</th><th className="hide-sm">Technician</th><th className="hide-sm">Due</th><th></th></tr>
                </thead>
                <tbody>
                  {filtered.map(o => (
                    <tr key={o.id} className="row-click" onClick={() => setSelectedId(o.id)}>
                      <td className="mono nowrap">{o.code}</td>
                      <td><strong>{o.title}</strong><div className="muted small">{'Reported by ' + (o.reportedBy || '—')}</div></td>
                      <td className="hide-sm">{o.assetName || '—'}</td>
                      <td className="hide-sm"><Badge value={o.priority} /></td>
                      <td><Badge value={o.status} /></td>
                      <td className="hide-sm">{o.assignedTechnician || '—'}</td>
                      <td className="hide-sm">{o.dueAt ? formatDate(o.dueAt) : '—'}</td>
                      <td><button className="btn btn-outline btn-xs" onClick={e => { e.stopPropagation(); setSelectedId(o.id); }}>Open</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
      </div>
      {newOpen && (
        <NewMaintenanceRequestModal
          assets={assets}
          onClose={() => setNewOpen(false)}
          onCreated={wo => { onOrdersChange([wo, ...orders]); setNewOpen(false); onToast('Maintenance request ' + wo.code + ' submitted.'); }}
        />
      )}
      {selectedId && (
        <WorkOrderDetailModal
          id={selectedId}
          role={role}
          userId={userId}
          technicians={[]}
          onClose={() => setSelectedId(null)}
          onUpdated={(updated, msg) => { onOrdersChange(orders.map(o => o.id === updated.id ? updated : o)); onToast(msg); }}
        />
      )}
    </div>
  );
}

function NewMaintenanceRequestModal({ assets, onClose, onCreated }: { assets: any[]; onClose: () => void; onCreated: (wo: any) => void }) {
  const [form, setForm] = useState({ assetId: '', title: '', description: '', priority: 'MEDIUM' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError('');
    if (form.title.trim().length < 2) { setError('Title is required (at least 2 characters).'); return; }
    if (form.description.trim().length < 4) { setError('Describe the issue in a few words.'); return; }
    setBusy(true);
    try {
      const res = await api('/api/v1/work-orders', { method: 'POST', body: { ...form, assetId: form.assetId || undefined } });
      onCreated(res.data);
    } catch (err: any) { setError(err.message); }
    setBusy(false);
  }
  return (
    <Modal title="New Maintenance Request" subtitle="Submit a maintenance request to your operations team." onClose={onClose}
      footer={<><button className="btn btn-outline" onClick={onClose}>Cancel</button><button className="btn btn-teal" form="maint-req-form" type="submit" disabled={busy}>{busy ? 'Submitting...' : 'Submit Request'}</button></>}>
      {error && <Alert kind="error">{error}</Alert>}
      <form id="maint-req-form" className="form-stack" onSubmit={submit}>
        <label className="field"><span>Asset / equipment</span>
          <select value={form.assetId} onChange={e => set('assetId', e.target.value)}>
            <option value="">Not specified</option>
            {assets.map(a => <option key={a.id} value={a.id}>{a.assetCode} — {a.name}</option>)}
          </select>
        </label>
        <label className="field"><span>Issue title <span className="req">*</span></span>
          <input value={form.title} onChange={e => set('title', e.target.value)} placeholder="e.g. HVAC unit not cooling" required minLength={2} maxLength={120} />
        </label>
        <label className="field"><span>Description <span className="req">*</span></span>
          <textarea rows={4} value={form.description} onChange={e => set('description', e.target.value)} placeholder="Describe the issue, symptoms and when it started..." required />
        </label>
        <label className="field"><span>Priority</span>
          <select value={form.priority} onChange={e => set('priority', e.target.value)}>
            <option value="LOW">LOW — Minor issue, no operational impact</option>
            <option value="MEDIUM">MEDIUM — Reduced performance</option>
            <option value="HIGH">HIGH — Significant operational impact</option>
            <option value="CRITICAL">CRITICAL — Complete failure or safety risk</option>
          </select>
        </label>
      </form>
    </Modal>
  );
}

function DispatchTab({ orders, members, role, onToast, onOrdersChange, onLoad }: WOTabProps) {
  const [workload, setWorkload] = useState<any>(null);
  const [loadingWL, setLoadingWL] = useState(true);
  const [wlError, setWlError] = useState('');
  const [assigning, setAssigning] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [pendingAssign, setPendingAssign] = useState<{ woId: string; woCode: string; techName: string; warns: string[] } | null>(null);

  async function loadWorkload() {
    setLoadingWL(true); setWlError('');
    try {
      const res = await api('/api/v1/dispatch/workload');
      setWorkload(res.data);
    } catch (err: any) { setWlError(err.message); }
    setLoadingWL(false);
  }
  useEffect(() => { loadWorkload(); }, []);

  async function doAssign(orderId: string, techId: string, force = false) {
    setBusy(orderId);
    try {
      const res = await api('/api/v1/work-orders/' + orderId + '/assign', { method: 'POST', body: { technicianUserId: techId } });
      if (res.warnings && res.warnings.length > 0 && !force) {
        const tech = workload?.technicians?.find((t: any) => t.id === techId);
        setPendingAssign({ woId: orderId, woCode: res.data.code, techName: tech?.name || techId, warns: res.warnings });
        setBusy(null);
        return;
      }
      onOrdersChange(orders.map(o => o.id === orderId ? res.data : o));
      onToast('Work order assigned to ' + (res.data.assignedTechnician || 'technician') + '.');
      setAssigning(prev => { const n = { ...prev }; delete n[orderId]; return n; });
      loadWorkload();
    } catch (err: any) { onToast('Error: ' + err.message); }
    setBusy(null);
  }

  async function confirmAssign() {
    if (!pendingAssign) return;
    const techId = assigning[pendingAssign.woId];
    setPendingAssign(null);
    if (techId) await doAssign(pendingAssign.woId, techId, true);
  }

  const unassigned = workload?.unassigned || orders.filter(o => o.status === 'REPORTED');
  const technicians = workload?.technicians || [];
  const summary = workload?.summary;

  const AVAIL_COLOR: Record<string, string> = { AVAILABLE: 'text-success', BUSY: 'text-warning', OVERLOADED: 'text-danger' };
  const AVAIL_DOT: Record<string, string>  = { AVAILABLE: '#22c55e', BUSY: '#f59e0b', OVERLOADED: '#ef4444' };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

      {/* Summary strip */}
      {summary && (
        <div className="stats-grid">
          <StatCard label="Unassigned Jobs"      value={summary.unassignedJobs}  sub={summary.urgentUnassigned + ' critical/high priority'} icon="alert"      tone="amber" />
          <StatCard label="Available Technicians" value={summary.available}       sub={summary.totalTechnicians + ' total technicians'}     icon="users"      tone="green" />
          <StatCard label="Busy Technicians"      value={summary.busy}            sub={summary.overloaded + ' overloaded'}                   icon="clock"      tone="red" />
          <StatCard label="Total Open Jobs"       value={orders.filter(o => o.status !== 'COMPLETED').length} sub="Across all technicians"  icon="workorders" tone="blue" />
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 14, alignItems: 'start' }}>

        {/* Unassigned queue */}
        <div className="panel">
          <div className="panel-head">
            <div><h3>Unassigned Work Orders ({unassigned.length})</h3><p>Sorted by priority then deadline — assign to an available technician</p></div>
            <button className="btn btn-outline btn-sm" onClick={() => { loadWorkload(); onLoad(); }}><Icon name="refresh" size={15} /></button>
          </div>
          {wlError && <Alert kind="error">{wlError}</Alert>}
          {loadingWL ? <Loading /> : unassigned.length === 0 ? (
            <EmptyState title="No unassigned work orders" text="All reported faults have been dispatched." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>#</th><th>Issue</th><th className="hide-sm">Asset</th><th>Priority</th><th className="hide-sm">Created</th><th style={{ minWidth: 180 }}>Assign to</th><th></th></tr></thead>
                <tbody>
                  {unassigned.map((o: any) => (
                    <tr key={o.id} className={o.overdue ? 'text-danger' : ''}>
                      <td className="mono nowrap">{o.code}</td>
                      <td><strong>{o.title}</strong>{o.reportedBy && <div className="muted small">{o.reportedBy}</div>}</td>
                      <td className="hide-sm">{o.assetName || '—'}{o.location ? <div className="muted small">{o.location}</div> : null}</td>
                      <td><Badge value={o.priority} /></td>
                      <td className="hide-sm small">{formatDate(o.dueAt || o.createdAt)}</td>
                      <td>
                        <select
                          value={assigning[o.id] || ''}
                          onChange={e => setAssigning(prev => ({ ...prev, [o.id]: e.target.value }))}
                          aria-label="Select technician"
                          style={{ width: '100%' }}
                        >
                          <option value="">Select technician...</option>
                          {technicians.map((t: any) => (
                            <option key={t.id} value={t.id}>
                              {t.name} ({t.openJobs} open · {t.availability})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <button
                          className="btn btn-primary btn-xs"
                          disabled={!assigning[o.id] || busy === o.id}
                          onClick={() => doAssign(o.id, assigning[o.id])}
                        >
                          {busy === o.id ? '...' : 'Assign'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Technician workload panel */}
        <div className="panel">
          <div className="panel-head"><div><h3>Technician Workload</h3><p>Live availability from open assignments</p></div></div>
          {loadingWL ? <Loading /> : technicians.length === 0 ? (
            <div className="empty-inline">No active technicians.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {technicians.map((t: any) => (
                <div key={t.id} className="tech-workload-card">
                  <div className="tech-workload-head">
                    <div className="tech-avail-dot" style={{ background: AVAIL_DOT[t.availability] || '#94a3b8' }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <strong className="tech-name">{t.name}</strong>
                      <div className="muted small">{t.openJobs} open job{t.openJobs === 1 ? '' : 's'}</div>
                    </div>
                    <span className={'small ' + (AVAIL_COLOR[t.availability] || '')}><strong>{t.availability}</strong></span>
                  </div>
                  {t.inProgressCount > 0 && (
                    <div className="small text-warning" style={{ paddingLeft: 20 }}>
                      {t.inProgressCount} job{t.inProgressCount > 1 ? 's' : ''} in progress
                    </div>
                  )}
                  {t.overdueCount > 0 && (
                    <div className="small text-danger" style={{ paddingLeft: 20 }}>
                      {t.overdueCount} overdue
                    </div>
                  )}
                  {t.jobs.length > 0 && (
                    <div className="tech-jobs-list">
                      {t.jobs.slice(0, 3).map((j: any) => (
                        <div key={j.id} className="tech-job-row">
                          <span className="mono small">{j.code}</span>
                          <Badge value={j.status} />
                          <Badge value={j.priority} />
                        </div>
                      ))}
                      {t.jobs.length > 3 && <div className="muted small">+{t.jobs.length - 3} more</div>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Conflict warning modal */}
      {pendingAssign && (
        <Modal
          title="Workload warning"
          subtitle={pendingAssign.woCode + ' → ' + pendingAssign.techName}
          onClose={() => setPendingAssign(null)}
          footer={
            <>
              <button className="btn btn-outline" onClick={() => setPendingAssign(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={confirmAssign}>Assign anyway</button>
            </>
          }
        >
          <Alert kind="warning">
            <strong>This assignment has scheduling concerns:</strong>
            <ul style={{ margin: '8px 0 0 16px' }}>
              {pendingAssign.warns.map((w, i) => <li key={i}>{w}</li>)}
            </ul>
          </Alert>
          <p style={{ marginTop: 12, fontSize: '.875rem', color: '#64748b' }}>
            You can still proceed — warnings are advisory, not a block.
          </p>
        </Modal>
      )}
    </div>
  );
}

function FieldActivitiesTab({ orders, role, userId, onToast, onOrdersChange, onLoad }: WOTabProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const active = useMemo(() => orders.filter(o => o.status === 'IN_PROGRESS'), [orders]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button className="btn btn-outline btn-sm" onClick={onLoad}><Icon name="refresh" size={15} /> Refresh</button>
      </div>
      <div className="panel">
        <div className="panel-head"><div><h3>Active Field Work ({active.length})</h3><p>Work orders currently in progress</p></div></div>
        {active.length === 0
          ? <EmptyState title="No active field work" text="No work orders are currently in progress." />
          : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Technician</th><th>Issue</th><th className="hide-sm">Asset</th><th className="hide-sm">Location</th><th>Priority</th><th className="hide-sm">Started</th><th></th></tr></thead>
                <tbody>
                  {active.map(o => (
                    <tr key={o.id} className="row-click" onClick={() => setSelectedId(o.id)}>
                      <td><strong>{o.assignedTechnician || '—'}</strong></td>
                      <td>{o.title}</td>
                      <td className="hide-sm">{o.assetName || '—'}</td>
                      <td className="hide-sm">{o.location || '—'}</td>
                      <td><Badge value={o.priority} /></td>
                      <td className="hide-sm">{o.startedAt ? formatDateTime(o.startedAt) : '—'}</td>
                      <td><button className="btn btn-outline btn-xs" onClick={e => { e.stopPropagation(); setSelectedId(o.id); }}>Open</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
      </div>
      {selectedId && (
        <WorkOrderDetailModal
          id={selectedId}
          role={role}
          userId={userId}
          technicians={[]}
          onClose={() => setSelectedId(null)}
          onUpdated={(updated, msg) => { onOrdersChange(orders.map(o => o.id === updated.id ? updated : o)); onToast(msg); }}
        />
      )}
    </div>
  );
}

const PRIORITY_ORDER: Record<string, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
const PRIORITY_CHIP_CLASS: Record<string, string> = {
  CRITICAL: 'badge badge-red',
  HIGH: 'badge badge-orange',
  MEDIUM: 'badge badge-amber',
  LOW: 'badge badge-blue',
};

export function buildCalendarDays(year: number, month: number, orders: any[]): {
  date: Date; isCurrentMonth: boolean; isToday: boolean; workOrders: any[];
}[] {
  const firstDay = new Date(Date.UTC(year, month, 1));
  const lastDay = new Date(Date.UTC(year, month + 1, 0));
  const startDow = firstDay.getUTCDay(); // 0=Sun
  const startOffset = startDow === 0 ? 6 : startDow - 1; // Monday-first
  const start = new Date(firstDay);
  start.setUTCDate(start.getUTCDate() - startOffset);
  const endDow = lastDay.getUTCDay();
  const endOffset = endDow === 0 ? 0 : 7 - endDow;
  const end = new Date(lastDay);
  end.setUTCDate(end.getUTCDate() + endOffset);

  const todayStr = new Date().toISOString().slice(0, 10);
  const days: { date: Date; isCurrentMonth: boolean; isToday: boolean; workOrders: any[] }[] = [];
  const cur = new Date(start);
  while (cur <= end) {
    const dateStr = cur.toISOString().slice(0, 10);
    days.push({
      date: new Date(cur),
      isCurrentMonth: cur.getUTCMonth() === month,
      isToday: dateStr === todayStr,
      workOrders: orders.filter(o => o.dueAt && o.dueAt.slice(0, 10) === dateStr),
    });
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return days;
}

function WorkOrderCalendarTab({ orders, role, userId, onToast, onOrdersChange }: WOTabProps) {
  const today = new Date();
  const [currentMonth, setCurrentMonth] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const days = useMemo(
    () => buildCalendarDays(currentMonth.year, currentMonth.month, orders),
    [currentMonth, orders]
  );

  function prevMonth() {
    setCurrentMonth(({ year, month }) =>
      month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 }
    );
  }
  function nextMonth() {
    setCurrentMonth(({ year, month }) =>
      month === 11 ? { year: year + 1, month: 0 } : { year, month: month + 1 }
    );
  }

  const monthLabel = new Date(Date.UTC(currentMonth.year, currentMonth.month, 1))
    .toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  return (
    <div className="panel" style={{ padding: 16 }}>
      <div className="wo-cal-header">
        <div className="wo-cal-nav">
          <button className="btn btn-outline btn-sm" onClick={prevMonth}>&lsaquo; Prev</button>
          <strong>{monthLabel}</strong>
          <button className="btn btn-outline btn-sm" onClick={nextMonth}>Next &rsaquo;</button>
        </div>
      </div>
      <div className="wo-cal-weekdays">
        {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => (
          <div key={d} className="wo-cal-weekday">{d}</div>
        ))}
      </div>
      <div className="wo-cal-grid">
        {days.map((day, i) => {
          const sorted = [...day.workOrders].sort((a, b) => {
            const pd = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
            if (pd !== 0) return pd;
            return (a.dueAt || '').localeCompare(b.dueAt || '');
          });
          const shown = sorted.slice(0, 3);
          const extra = sorted.length - 3;
          return (
            <div key={i} className={'wo-cal-day' + (!day.isCurrentMonth ? ' other-month' : '') + (day.isToday ? ' today' : '')}>
              <div className="wo-cal-day-num">{day.date.getUTCDate()}</div>
              {shown.map(o => (
                <button key={o.id} className={'wo-cal-chip ' + (PRIORITY_CHIP_CLASS[o.priority] || 'badge badge-slate')} onClick={() => setSelectedId(o.id)} title={o.title}>
                  {o.code}
                </button>
              ))}
              {extra > 0 && <div className="wo-cal-more">+{extra} more</div>}
            </div>
          );
        })}
      </div>
      {selectedId && (
        <WorkOrderDetailModal
          id={selectedId}
          role={role}
          userId={userId}
          technicians={[]}
          onClose={() => setSelectedId(null)}
          onUpdated={(updated, msg) => { onOrdersChange(orders.map(o => o.id === updated.id ? updated : o)); onToast(msg); }}
        />
      )}
    </div>
  );
}

function WorkOrderHistoryTab({ orders, onToast }: WOTabProps) {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [priority, setPriority] = useState('');
  const [techSearch, setTechSearch] = useState('');
  const [assetSearch, setAssetSearch] = useState('');

  const completed = useMemo(() => orders.filter(o => o.status === 'COMPLETED'), [orders]);
  const filtered = useMemo(() => completed.filter(o => {
    if (fromDate && o.completedAt && o.completedAt.slice(0, 10) < fromDate) return false;
    if (toDate && o.completedAt && o.completedAt.slice(0, 10) > toDate) return false;
    if (priority && o.priority !== priority) return false;
    const q = techSearch.trim().toLowerCase();
    if (q && !String(o.assignedTechnician || '').toLowerCase().includes(q)) return false;
    const aq = assetSearch.trim().toLowerCase();
    if (aq && !String((o.assetName || '') + (o.assetCode || '')).toLowerCase().includes(aq)) return false;
    return true;
  }), [completed, fromDate, toDate, priority, techSearch, assetSearch]);

  function resolutionHours(o: any): string {
    if (!o.completedAt || !o.createdAt) return '—';
    return (Math.round((Date.parse(o.completedAt) - Date.parse(o.createdAt)) / 3600000 * 10) / 10) + ' h';
  }

  function exportCsv() {
    downloadCsv('cafso-wo-history.csv', [
      ['Code', 'Title', 'Asset', 'Priority', 'Technician', 'Completed At', 'Resolution Time (hrs)'],
      ...filtered.map(o => [
        o.code, o.title, o.assetName || '', o.priority, o.assignedTechnician || '',
        o.completedAt || '', resolutionHours(o),
      ]),
    ]);
    onToast('CSV exported.');
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="toolbar" style={{ flexWrap: 'wrap' }}>
        <label className="field" style={{ flex: '0 0 auto' }}>
          <span style={{ fontSize: '.75rem' }}>From</span>
          <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} style={{ width: 140 }} />
        </label>
        <label className="field" style={{ flex: '0 0 auto' }}>
          <span style={{ fontSize: '.75rem' }}>To</span>
          <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} style={{ width: 140 }} />
        </label>
        <select value={priority} onChange={e => setPriority(e.target.value)} aria-label="Filter by priority">
          <option value="">All priorities</option>
          {PRIORITIES.map(p => <option key={p} value={p}>{titleCase(p)}</option>)}
        </select>
        <div className="toolbar-search" style={{ maxWidth: 180 }}>
          <Icon name="search" size={15} />
          <input value={techSearch} onChange={e => setTechSearch(e.target.value)} placeholder="Technician..." />
        </div>
        <div className="toolbar-search" style={{ maxWidth: 180 }}>
          <Icon name="search" size={15} />
          <input value={assetSearch} onChange={e => setAssetSearch(e.target.value)} placeholder="Asset..." />
        </div>
        <span className="toolbar-count">{filtered.length} record{filtered.length === 1 ? '' : 's'}</span>
        <button className="btn btn-outline btn-sm" onClick={exportCsv}><Icon name="download" size={15} /> Export CSV</button>
      </div>
      <div className="panel">
        {filtered.length === 0
          ? <EmptyState title="No completed work orders" text={completed.length === 0 ? 'No completed work orders yet.' : 'Try adjusting the filters.'} />
          : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>#</th><th>Issue</th><th className="hide-sm">Asset</th><th className="hide-sm">Priority</th><th className="hide-sm">Technician</th><th>Completed</th><th className="hide-sm">Resolution</th></tr></thead>
                <tbody>
                  {filtered.map(o => (
                    <tr key={o.id}>
                      <td className="mono nowrap">{o.code}</td>
                      <td><strong>{o.title}</strong></td>
                      <td className="hide-sm">{o.assetName || '—'}</td>
                      <td className="hide-sm"><Badge value={o.priority} /></td>
                      <td className="hide-sm">{o.assignedTechnician || '—'}</td>
                      <td>{o.completedAt ? formatDate(o.completedAt) : '—'}</td>
                      <td className="hide-sm">{resolutionHours(o)}</td>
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

function ReportFaultModal({ assets, onClose, onCreated }: { assets: any[]; onClose: () => void; onCreated: (wo: any) => void }) {
  const [form, setForm] = useState({ assetId: '', title: '', description: '', priority: 'MEDIUM' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError('');
    if (form.description.trim().length < 4) { setError('Describe the fault in a few words.'); return; }
    setBusy(true);
    try {
      const res = await api('/api/v1/work-orders', { method: 'POST', body: { ...form, assetId: form.assetId || undefined } });
      onCreated(res.data);
    } catch (err: any) { setError(err.message); }
    setBusy(false);
  }

  return (
    <Modal title="Report a Fault" subtitle="Send a maintenance request to dispatch." onClose={onClose}
      footer={<><button className="btn btn-outline" onClick={onClose}>Cancel</button><button className="btn btn-teal" form="fault-form" type="submit" disabled={busy}>{busy ? 'Submitting...' : 'Submit Request'}</button></>}>
      {error && <Alert kind="error">{error}</Alert>}
      <form id="fault-form" className="form-stack" onSubmit={submit}>
        <label className="field"><span>Asset / equipment</span>
          <select value={form.assetId} onChange={(e) => set('assetId', e.target.value)}>
            <option value="">Not specified</option>
            {assets.map((a) => <option key={a.id} value={a.id}>{a.assetCode} — {a.name}</option>)}
          </select>
        </label>
        <label className="field"><span>Issue title</span><input value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Generator not starting" required minLength={2} maxLength={120} /></label>
        <label className="field"><span>Description of problem</span><textarea rows={4} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Describe the fault, symptoms and when it started..." required /></label>
        <label className="field"><span>Priority</span>
          <select value={form.priority} onChange={(e) => set('priority', e.target.value)}>
            <option value="LOW">LOW — Minor issue, no operational impact</option>
            <option value="MEDIUM">MEDIUM — Reduced performance</option>
            <option value="HIGH">HIGH — Significant operational impact</option>
            <option value="CRITICAL">CRITICAL — Complete failure or safety risk</option>
          </select>
        </label>
      </form>
    </Modal>
  );
}

export function WorkOrderDetailModal({ id, role, userId, technicians, onClose, onUpdated }: {
  id: string;
  role: string;
  userId: string;
  technicians: any[];
  onClose: () => void;
  onUpdated: (wo: any, message: string) => void;
}) {
  const [wo, setWo] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [techId, setTechId] = useState('');
  const [note, setNote] = useState('');
  const [submitForm, setSubmitForm] = useState({ diagnosis: '', workPerformed: '', partsUsed: '', evidence: '' });
  const [evidencePreview, setEvidencePreview] = useState('');
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [partItemId, setPartItemId] = useState('');
  const [partQty, setPartQty] = useState('1');
  const [partNote, setPartNote] = useState('');
  const [partsError, setPartsError] = useState('');
  const [partsBusy, setPartsBusy] = useState(false);

  async function load() {
    setLoading(true); setError('');
    try {
      const res = await api('/api/v1/work-orders/' + id);
      setWo(res.data);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, [id]);

  // Technicians and inventory managers need the catalog to request parts
  const canRequestParts = ['TECHNICIAN', 'ORG_ADMIN', 'INVENTORY_MANAGER', 'MAINTENANCE_MANAGER'].includes(role);
  useEffect(() => {
    if (!canRequestParts) return;
    api('/api/v1/inventory').then(r => setInventoryItems(r.data || [])).catch(() => {});
  }, [canRequestParts]);

  async function action(path: string, body: any, successMessage?: string) {
    setBusy(path); setError('');
    try {
      const res = await api('/api/v1/work-orders/' + id + '/' + path, { method: 'POST', body });
      setWo(res.data);
      setNote('');
      if (path === 'submit') { setSubmitForm({ diagnosis: '', workPerformed: '', partsUsed: '', evidence: '' }); setEvidencePreview(''); }
      onUpdated(res.data, successMessage || res.message || 'Work order updated.');
    } catch (err: any) { setError(err.message); }
    setBusy('');
  }

  async function requestPart(e: React.FormEvent) {
    e.preventDefault(); setPartsError(''); setPartsBusy(true);
    try {
      await api('/api/v1/work-orders/' + id + '/parts-requests', {
        method: 'POST', body: { itemId: partItemId, quantity: Number(partQty), notes: partNote || undefined },
      });
      setPartItemId(''); setPartQty('1'); setPartNote('');
      await load(); // refresh to show new request
    } catch (err: any) { setPartsError(err.message); }
    setPartsBusy(false);
  }

  async function evidenceFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError('Evidence must be a JPEG, PNG or WebP image.'); return; }
    if (file.size > 2 * 1024 * 1024) { setError('Evidence photo must be 2 MB or smaller.'); return; }
    const dataUrl = await readFileAsDataUrl(file);
    setSubmitForm((f) => ({ ...f, evidence: dataUrl }));
    setEvidencePreview(dataUrl);
  }

  const isAdminOrDispatch = role === 'ORG_ADMIN' || role === 'DISPATCHER';
  const isReviewer = role === 'ORG_ADMIN' || role === 'SUPERVISOR';
  const isAssignedTech = role === 'TECHNICIAN' && wo?.assignedTechnicianId === userId;
  const canHoldSla = ['ORG_ADMIN', 'SUPERVISOR', 'MAINTENANCE_MANAGER', 'CONTRACT_MANAGER'].includes(role) && Boolean(wo?.contractId) && wo?.status !== 'COMPLETED';

  const TX_TYPE_LABEL: Record<string, string> = {
    RECEIPT: 'Receipt', RESERVATION: 'Reserved', RESERVATION_RELEASE: 'Reservation released',
    ISSUE: 'Issued', RETURN: 'Returned', ADJUSTMENT: 'Adjustment',
    TRANSFER_IN: 'Transfer in', TRANSFER_OUT: 'Transfer out',
  };

  return (
    <Modal title={wo ? wo.code + ' · ' + wo.title : 'Work Order'} subtitle={wo ? (wo.assetName || 'No asset') + ' · ' + (wo.location || 'No location') : 'Loading...'} onClose={onClose} wide>
      {error && <Alert kind="error">{error}</Alert>}
      {loading ? <Loading /> : !wo ? null : (
        <div className="wo-detail">
          <div className="profile-strip">
            <div style={{ flex: 1 }}>
              <div className="profile-strip-tags"><Badge value={wo.priority} /><Badge value={wo.status} />{wo.overdue && <span className="badge badge-red">Overdue</span>}{wo.slaBreached && <span className="badge badge-red">SLA Breached</span>}{wo.slaOnHold && <span className="badge badge-amber">SLA On Hold</span>}{wo.contractCode && <span className="badge badge-blue">{wo.contractCode}</span>}{wo.source === 'PLAN' && <span className="badge badge-violet">From Plan</span>}</div>
              <p style={{ marginTop: 8 }}>{wo.description || 'No description.'}</p>
            </div>
          </div>

          <div className="info-grid">
            <div><span>Asset</span><strong>{wo.assetName || '—'} {wo.assetCode ? '(' + wo.assetCode + ')' : ''}</strong></div>
            <div><span>Reported by</span><strong>{wo.reportedBy || 'System'}</strong></div>
            <div><span>Technician</span><strong>{wo.assignedTechnician || 'Not assigned'}</strong></div>
            <div><span>Due</span><strong className={wo.overdue ? 'text-danger' : ''}>{formatDateTime(wo.dueAt)}</strong></div>
            <div><span>Contract</span><strong>{wo.contractCode ? wo.contractCode + (wo.contractTitle ? ' · ' + wo.contractTitle : '') : 'None'}</strong></div>
            <div><span>SLA deadline</span><strong className={wo.slaBreached || wo.overdue ? 'text-danger' : ''}>{wo.slaDueAt ? formatDateTime(wo.slaDueAt) : '—'}</strong></div>
            <div><span>Created</span><strong>{formatDateTime(wo.createdAt)}</strong></div>
            <div><span>Completed</span><strong>{wo.completedAt ? formatDateTime(wo.completedAt) : '—'}</strong></div>
          </div>

          {/* ── Parts requests ── */}
          <div className="sub-card">
            <h4>Spare parts</h4>
            {wo.partsRequests && wo.partsRequests.length > 0 ? (
              <div className="table-wrap" style={{ marginBottom: canRequestParts && wo.status !== 'COMPLETED' ? 12 : 0 }}>
                <table>
                  <thead><tr><th>SKU</th><th>Part</th><th>Qty</th><th>Status</th><th className="hide-sm">Requested by</th><th className="hide-sm">Issued</th></tr></thead>
                  <tbody>
                    {wo.partsRequests.map((r: any) => (
                      <tr key={r.id}>
                        <td className="mono small">{r.itemSku}</td>
                        <td><strong>{r.itemName}</strong>{r.notes && <div className="muted small">{r.notes}</div>}</td>
                        <td>{r.quantity} {r.itemUnit}</td>
                        <td><Badge value={r.status} /></td>
                        <td className="hide-sm">{r.requestedBy || '—'}</td>
                        <td className="hide-sm">{r.issuedAt ? formatDateTime(r.issuedAt) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="muted small" style={{ marginBottom: canRequestParts && wo.status !== 'COMPLETED' ? 12 : 0 }}>No parts requested for this work order.</div>
            )}

            {canRequestParts && wo.status !== 'COMPLETED' && (
              <form className="inline-form" onSubmit={requestPart}>
                {partsError && <Alert kind="error">{partsError}</Alert>}
                <label className="field" style={{ flex: 2 }}>
                  <span>Part</span>
                  <select value={partItemId} onChange={e => setPartItemId(e.target.value)} required>
                    <option value="">Select item...</option>
                    {inventoryItems.map((i: any) => (
                      <option key={i.id} value={i.id}>{i.sku} — {i.name} ({i.available} {i.unit} available)</option>
                    ))}
                  </select>
                </label>
                <label className="field" style={{ flex: '0 0 80px' }}>
                  <span>Qty</span>
                  <input type="number" min={1} value={partQty} onChange={e => setPartQty(e.target.value)} required />
                </label>
                <label className="field" style={{ flex: 2 }}>
                  <span>Note</span>
                  <input value={partNote} onChange={e => setPartNote(e.target.value)} placeholder="Optional note" />
                </label>
                <button type="submit" className="btn btn-primary btn-sm" disabled={partsBusy || !partItemId}>{partsBusy ? 'Requesting...' : 'Request Part'}</button>
              </form>
            )}
          </div>

          {/* ── Inventory transactions ── */}
          {wo.inventoryTransactions && wo.inventoryTransactions.length > 0 && (
            <div className="sub-card">
              <h4>Inventory transactions</h4>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>SKU</th><th>Part</th><th>Type</th><th>Qty</th><th className="hide-sm">By</th><th className="hide-sm">When</th></tr></thead>
                  <tbody>
                    {wo.inventoryTransactions.map((t: any) => (
                      <tr key={t.id}>
                        <td className="mono small">{t.itemSku}</td>
                        <td>{t.itemName}</td>
                        <td><span className="mono small">{TX_TYPE_LABEL[t.transactionType] || t.transactionType}</span></td>
                        <td className={t.transactionType === 'ISSUE' ? 'text-danger' : 'text-success'}>{t.transactionType === 'ISSUE' ? '−' : '+'}{Math.abs(t.quantity)} {t.itemUnit}</td>
                        <td className="hide-sm">{t.actorName || '—'}</td>
                        <td className="hide-sm small">{formatDateTime(t.createdAt)}</td>                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {(wo.diagnosis || wo.workPerformed || wo.partsUsed || wo.reviewNote) && (
            <div className="sub-card">
              <h4>Work report</h4>
              {wo.diagnosis && <p><strong>Diagnosis:</strong> {wo.diagnosis}</p>}
              {wo.workPerformed && <p><strong>Work performed:</strong> {wo.workPerformed}</p>}
              {wo.partsUsed && <p><strong>Parts used (notes):</strong> {wo.partsUsed}</p>}
              {wo.reviewNote && <p><strong>Supervisor note:</strong> {wo.reviewNote}</p>}
              {wo.hasEvidence && <div style={{ marginTop: 10 }}><div className="muted small" style={{ marginBottom: 4 }}>Evidence photo</div><EvidenceImage woId={wo.id} /></div>}
            </div>
          )}

          {wo.events && wo.events.length > 0 && (
            <div className="sub-card">
              <h4>Activity timeline</h4>
              <div className="timeline">
                {wo.events.map((e: any) => (
                  <div className="timeline-item" key={e.id}>
                    <span className="timeline-dot" />
                    <div><strong>{titleCase(e.action)}</strong>{e.note ? ' — ' + e.note : ''}<div className="muted small">{e.actorName} · {formatDateTime(e.createdAt)}</div></div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isAdminOrDispatch && wo.status === 'REPORTED' && (
            <div className="sub-card action-card">
              <h4>Dispatch technician</h4>
              {technicians.length === 0 ? <p className="muted small">No active technician in the organization. Invite or change a member role to Technician.</p> : (
                <div className="inline-form">
                  <label className="field"><span>Technician</span>
                    <select value={techId} onChange={(e) => setTechId(e.target.value)}>
                      <option value="">Select technician...</option>
                      {technicians.map((t) => <option key={t.id} value={t.id}>{t.fullName} ({t.email})</option>)}
                    </select>
                  </label>
                  <button className="btn btn-primary btn-sm" disabled={!techId || busy === 'assign'} onClick={() => action('assign', { technicianUserId: techId })}>{busy === 'assign' ? 'Assigning...' : 'Assign'}</button>
                </div>
              )}
            </div>
          )}

          {isAssignedTech && wo.status === 'ASSIGNED' && (
            <div className="sub-card action-card">
              <h4>Respond to assignment</h4>
              <label className="field"><span>Reason (only for reject)</span><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note if you reject" /></label>
              <div className="row-actions">
                <button className="btn btn-teal btn-sm" disabled={busy === 'accept'} onClick={() => action('accept', {})}>{busy === 'accept' ? 'Accepting...' : 'Accept Job'}</button>
                <button className="btn btn-outline btn-sm" disabled={busy === 'reject'} onClick={() => action('reject', { note })}>{busy === 'reject' ? 'Rejecting...' : 'Reject'}</button>
              </div>
            </div>
          )}

          {isAssignedTech && wo.status === 'ACCEPTED' && (
            <div className="sub-card action-card">
              <h4>Ready to work?</h4>
              <button className="btn btn-primary btn-sm" disabled={busy === 'start'} onClick={() => action('start', {})}>{busy === 'start' ? 'Starting...' : 'Start Job'}</button>
            </div>
          )}

          {isAssignedTech && ['IN_PROGRESS', 'RETURNED'].includes(wo.status) && (
            <div className="sub-card action-card">
              <h4>Record work and submit for verification</h4>
              {wo.status === 'RETURNED' && wo.reviewNote && <Alert kind="warning">Supervisor note: {wo.reviewNote}</Alert>}
              <div className="form-stack">
                <label className="field"><span>Diagnosis</span><input value={submitForm.diagnosis} onChange={(e) => setSubmitForm({ ...submitForm, diagnosis: e.target.value })} placeholder="Cause of the fault" /></label>
                <label className="field"><span>Work performed <span className="req">*</span></span><textarea rows={3} value={submitForm.workPerformed} onChange={(e) => setSubmitForm({ ...submitForm, workPerformed: e.target.value })} placeholder="Describe work done..." /></label>
                <label className="field"><span>Parts used (notes)</span><input value={submitForm.partsUsed} onChange={(e) => setSubmitForm({ ...submitForm, partsUsed: e.target.value })} placeholder="e.g. Seal kit x1 (use the parts request section above for tracked issuance)" /></label>
                <div className="photo-picker">
                  <div className="photo-preview" style={{ width: 64, height: 64 }}>{evidencePreview ? <img src={evidencePreview} alt="Evidence preview" /> : <Icon name="image" size={22} />}</div>
                  <div>
                    <strong>Evidence photo</strong>
                    <p className="muted small">Optional. JPEG, PNG or WebP up to 2 MB.</p>
                    <label className="btn btn-outline btn-sm file-btn">{evidencePreview ? 'Replace photo' : 'Upload photo'}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={evidenceFile} hidden /></label>
                  </div>
                </div>
                <div>
                  <button className="btn btn-primary btn-sm" disabled={busy === 'submit'} onClick={() => {
                    if (submitForm.workPerformed.trim().length < 2) { setError('Describe the work that was performed.'); return; }
                    action('submit', { ...submitForm, evidence: submitForm.evidence || undefined });
                  }}>{busy === 'submit' ? 'Submitting...' : 'Submit for Verification'}</button>
                </div>
              </div>
            </div>
          )}

          {canHoldSla && (
            <div className="sub-card action-card">
              <h4>SLA timer</h4>
              <p className="muted small">
                {wo.slaOnHold
                  ? 'The SLA timer is paused. Resume it to continue from the paused deadline.'
                  : 'Pause the SLA timer when work waits on a spare part, vendor or site access. Resume extends the deadline by the paused time.'}
              </p>
              <div className="row-actions">
                {wo.slaOnHold
                  ? <button className="btn btn-teal btn-sm" disabled={busy === 'resume'} onClick={() => action('resume', {})}>{busy === 'resume' ? 'Resuming...' : 'Resume SLA'}</button>
                  : <button className="btn btn-outline btn-sm" disabled={busy === 'hold'} onClick={() => action('hold', { note: 'SLA hold' })}>{busy === 'hold' ? 'Pausing...' : 'Pause SLA'}</button>}
              </div>
            </div>
          )}

          {isReviewer && wo.status === 'SUBMITTED' && (
            <div className="sub-card action-card">
              <h4>Verify completed work</h4>
              <label className="field"><span>Review note (required when returning)</span><textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Verification note or correction request..." /></label>
              <div className="row-actions">
                <button className="btn btn-teal btn-sm" disabled={busy === 'verify'} onClick={() => action('verify', { approved: true, note })}>{busy === 'verify' ? 'Saving...' : 'Approve & Complete'}</button>
                <button className="btn btn-outline btn-sm" disabled={busy === 'verify'} onClick={() => {
                  if (note.trim().length < 2) { setError('Add a note that tells the technician what to correct.'); return; }
                  action('verify', { approved: false, note });
                }}>Return for Correction</button>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
