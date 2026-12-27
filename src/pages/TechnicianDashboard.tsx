import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Alert, Badge, Loading, Modal, StatCard, Toast } from '../components/ui';
import { Icon } from '../components/Icon';
import { formatDate, formatDateTime, titleCase } from '../lib/format';
import { WorkOrderDetailModal } from './WorkOrders';

// Dedicated field workspace for technicians. It is one column on phones with
// large touch targets and no office-only widgets.
type View = 'today' | 'jobs' | 'parts' | 'history';

const VIEWS: { key: View; label: string; icon: string }[] = [
  { key: 'today', label: 'Today', icon: 'calendar' },
  { key: 'jobs', label: 'My Jobs', icon: 'workorders' },
  { key: 'parts', label: 'Parts', icon: 'inventory' },
  { key: 'history', label: 'History', icon: 'clock' },
];

const localDate = (d: Date) =>
  d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

function JobCard({ wo, onOpen }: { wo: any; onOpen: () => void }) {
  return (
    <button className="job-card" onClick={onOpen}>
      <div className="job-card-head">
        <span className="mono">{wo.code}</span>
        <span className="job-card-tags"><Badge value={wo.priority} /><Badge value={wo.status} /></span>
      </div>
      <strong className="job-card-title">{wo.title}</strong>
      <div className="job-meta">
        <span><Icon name="assets" size={14} /> {wo.assetName || 'No asset'}{wo.assetCode ? ' · ' + wo.assetCode : ''}</span>
        <span><Icon name="building" size={14} /> {wo.location || 'No location'}</span>
        <span className={wo.overdue ? 'text-danger' : ''}><Icon name="clock" size={14} /> {wo.dueAt ? (wo.overdue ? 'Overdue since ' : 'Due ') + formatDate(wo.dueAt) : 'No due date'}</span>
      </div>
      <span className="job-card-cta">Open job <Icon name="arrow" size={15} /></span>
    </button>
  );
}

export default function TechnicianDashboard({ initialView = 'today' }: { initialView?: View }) {
  const { user, organization } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const rawView = params.get('view') as View | null;
  const view: View = rawView && VIEWS.some((v) => v.key === rawView) ? rawView : initialView;

  const [orders, setOrders] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [reqs, setReqs] = useState<any[]>([]);
  const [notifs, setNotifs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [partOpen, setPartOpen] = useState(false);

  async function load() {
    setError('');
    try {
      const [w, i, r, n] = await Promise.all([
        api('/api/v1/work-orders'),
        api('/api/v1/inventory'),
        api('/api/v1/inventory/requisitions'),
        api('/api/v1/notifications?limit=8'),
      ]);
      setOrders(w.data);
      setItems(i.data);
      setReqs(r.data);
      setNotifs(n.data.items);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  const active = useMemo(() => orders.filter((o) => o.status !== 'COMPLETED'), [orders]);
  const completed = useMemo(
    () => orders.filter((o) => o.status === 'COMPLETED').sort((a, b) => String(b.completedAt || '').localeCompare(String(a.completedAt || ''))),
    [orders]
  );
  const todayStr = localDate(new Date());
  const schedule = useMemo(
    () => active
      .filter((o) => o.dueAt && (o.overdue || localDate(new Date(o.dueAt)) === todayStr))
      .sort((a, b) => String(a.dueAt).localeCompare(String(b.dueAt))),
    [active, todayStr]
  );
  const pending = active.filter((o) => o.status === 'ASSIGNED' || o.status === 'ACCEPTED');
  const pendingOther = pending.filter((o) => !schedule.some((s) => s.id === o.id));
  const inProgress = active.filter((o) => o.status === 'IN_PROGRESS' || o.status === 'RETURNED');
  const openReqs = reqs.filter((r) => ['REQUESTED', 'APPROVED', 'ORDERED'].includes(r.status));

  function setView(next: View) {
    if (next === 'today') navigate('/technician');
    else if (next === 'parts') navigate('/technician/parts');
    else navigate('/technician?view=' + next);
  }

  function onUpdated(updated: any, message: string) {
    setOrders((list) => list.map((o) => (o.id === updated.id ? updated : o)));
    setToast(message);
  }

  if (loading) return <Loading label="Loading field workspace..." />;

  return (
    <div className="page field-workspace">
      {error && <Alert kind="error" onClose={() => setError('')}>{error}</Alert>}
      <Toast message={toast} onClose={() => setToast('')} />

      <div className="field-hero">
        <div>
          <span className="field-kicker"><Icon name="workorders" size={15} /> Field Workspace</span>
          <h1>Hello, {user?.fullName?.split(' ')[0]}</h1>
          <p>{organization?.name || 'Your organization'} · {active.length} open job{active.length === 1 ? '' : 's'} · {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</p>
        </div>
        <div className="field-actions">
          <button className="btn btn-teal btn-sm" onClick={() => setPartOpen(true)}><Icon name="plus" size={15} /> Request Part</button>
          <button className="btn btn-outline btn-sm" onClick={load}><Icon name="refresh" size={15} /> Refresh</button>
        </div>
      </div>

      <div className="stats-grid field-stats">
        <StatCard label="Open Jobs" value={active.length} sub="Assigned to you" icon="workorders" tone="blue" />
        <StatCard label="Today's Schedule" value={schedule.length} sub="Due today or overdue" icon="calendar" tone="amber" />
        <StatCard label="In Progress" value={inProgress.length} sub="Work started" icon="clock" tone="violet" />
        <StatCard label="Completed" value={completed.length} sub={openReqs.length + ' open part requests'} icon="check" tone="green" />
      </div>

      <div className="field-tabs" role="tablist" aria-label="Field workspace views">
        {VIEWS.map((v) => (
          <button key={v.key} role="tab" aria-selected={view === v.key} className={'field-tab' + (view === v.key ? ' active' : '')} onClick={() => setView(v.key)}>
            <Icon name={v.icon} size={18} /> {v.label}
            {v.key === 'parts' && openReqs.length > 0 && <span className="field-tab-count">{openReqs.length}</span>}
            {v.key === 'jobs' && pending.length > 0 && <span className="field-tab-count">{pending.length}</span>}
          </button>
        ))}
      </div>

      <div className="field-grid">
        <div className="field-main">
          {view === 'today' && (
            <section className="panel">
              <div className="panel-head"><div><h3>Today's Schedule</h3><p>Jobs due today and overdue jobs that need attention</p></div></div>
              {schedule.length === 0 ? (
                <div className="empty-inline">No jobs are due today. Open <strong>My Jobs</strong> to see all assigned work.</div>
              ) : (
                <div className="job-list">
                  {schedule.map((o) => <JobCard key={o.id} wo={o} onOpen={() => setSelectedId(o.id)} />)}
                </div>
              )}
              {pendingOther.length > 0 && (
                <>
                  <h4 className="section-title" style={{ marginTop: 18 }}>Other Pending Tasks ({pendingOther.length})</h4>
                  <div className="job-list">
                    {pendingOther.map((o) => <JobCard key={o.id} wo={o} onOpen={() => setSelectedId(o.id)} />)}
                  </div>
                </>
              )}
            </section>
          )}

          {view === 'jobs' && (
            <section className="panel">
              <div className="panel-head"><div><h3>My Assigned Work Orders ({active.length})</h3><p>Tap a job to accept it, start work and submit your report.</p></div></div>
              {active.length === 0 ? (
                <div className="empty-inline">No open jobs. Dispatch will notify you when a job is assigned.</div>
              ) : (
                <>
                  {inProgress.length > 0 && (
                    <>
                      <h4 className="section-title">In Progress ({inProgress.length})</h4>
                      <div className="job-list" style={{ marginBottom: 18 }}>
                        {inProgress.map((o) => <JobCard key={o.id} wo={o} onOpen={() => setSelectedId(o.id)} />)}
                      </div>
                    </>
                  )}
                  <h4 className="section-title">Waiting for you ({pending.length})</h4>
                  {pending.length === 0 ? <div className="empty-inline">Nothing waiting for acceptance.</div> : (
                    <div className="job-list">
                      {pending.map((o) => <JobCard key={o.id} wo={o} onOpen={() => setSelectedId(o.id)} />)}
                    </div>
                  )}
                </>
              )}
            </section>
          )}

          {view === 'parts' && (
            <section className="panel">
              <div className="panel-head">
                <div><h3>Part Requests</h3><p>Ask the inventory team for spare parts. You see only requests you created.</p></div>
                <button className="btn btn-teal btn-sm" onClick={() => setPartOpen(true)}><Icon name="plus" size={15} /> Request Part</button>
              </div>
              {reqs.length === 0 ? (
                <div className="empty-inline">You have no part requests yet.</div>
              ) : (
                <div className="job-list">
                  {reqs.map((r) => (
                    <div className="part-card" key={r.id}>
                      <div>
                        <strong>{r.itemSku} — {r.itemName}</strong>
                        <div className="muted small">Qty {r.quantity} {r.itemUnit}{r.notes ? ' · ' + r.notes : ''}</div>
                        <div className="muted small">{formatDateTime(r.createdAt)}</div>
                      </div>
                      <Badge value={r.status} />
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {view === 'history' && (
            <section className="panel">
              <div className="panel-head"><div><h3>Maintenance History</h3><p>Jobs you completed. Open a job to review the work report.</p></div></div>
              {completed.length === 0 ? (
                <div className="empty-inline">No completed jobs yet.</div>
              ) : (
                <div className="job-list">
                  {completed.slice(0, 20).map((o) => (
                    <button key={o.id} className="history-card" onClick={() => setSelectedId(o.id)}>
                      <div className="job-card-head">
                        <span className="mono">{o.code}</span>
                        <span className="muted small">{o.completedAt ? formatDate(o.completedAt) : '—'}</span>
                      </div>
                      <strong>{o.title}</strong>
                      <div className="muted small">{o.assetName || 'No asset'}{o.assetCode ? ' · ' + o.assetCode : ''}</div>
                      {o.workPerformed && <p className="small" style={{ marginTop: 4 }}>{o.workPerformed}</p>}
                      {o.partsUsed && <div className="muted small">Parts used: {o.partsUsed}</div>}
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        <aside className="field-side">
          <section className="panel">
            <div className="panel-head"><div><h3>Quick Actions</h3><p>Field shortcuts</p></div></div>
            <div className="quick-grid">
              <button className="quick-action" onClick={() => setPartOpen(true)}>
                <span className="quick-icon"><Icon name="inventory" size={20} /></span><span>Request Part</span>
              </button>
              <button className="quick-action" onClick={() => navigate('/work-orders')}>
                <span className="quick-icon"><Icon name="workorders" size={20} /></span><span>My Jobs</span>
              </button>
              <button className="quick-action" onClick={() => navigate('/assets')}>
                <span className="quick-icon"><Icon name="assets" size={20} /></span><span>Assets</span>
              </button>
              <button className="quick-action" onClick={() => setView('history')}>
                <span className="quick-icon"><Icon name="clock" size={20} /></span><span>History</span>
              </button>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head"><div><h3>Notifications</h3><p>Latest updates for you</p></div></div>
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
        </aside>
      </div>

      {selectedId && (
        <WorkOrderDetailModal
          id={selectedId}
          role="TECHNICIAN"
          userId={user?.id || ''}
          technicians={[]}
          onClose={() => setSelectedId(null)}
          onUpdated={onUpdated}
        />
      )}

      {partOpen && (
        <RequestPartModal
          items={items}
          onClose={() => setPartOpen(false)}
          onSaved={(req) => {
            setReqs((list) => [req, ...list]);
            setPartOpen(false);
            setToast('Part request sent for ' + req.quantity + ' ' + req.itemUnit + ' of ' + req.itemSku + '.');
          }}
        />
      )}
    </div>
  );
}

function RequestPartModal({ items, onClose, onSaved }: { items: any[]; onClose: () => void; onSaved: (req: any) => void }) {
  const [itemId, setItemId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const selected = items.find((i) => i.id === itemId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!itemId) { setError('Select the part you need.'); return; }
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) { setError('Quantity must be a whole number of 1 or more.'); return; }
    setBusy(true);
    try {
      const res = await api('/api/v1/inventory/' + itemId + '/requisitions', { method: 'POST', body: { quantity: qty, notes } });
      onSaved(res.data);
    } catch (err: any) { setError(err.message); }
    setBusy(false);
  }

  return (
    <Modal
      title="Request a Part"
      subtitle="The inventory team reviews your request."
      onClose={onClose}
      footer={<>
        <button className="btn btn-outline" onClick={onClose}>Cancel</button>
        <button className="btn btn-teal" form="part-form" type="submit" disabled={busy || items.length === 0}>{busy ? 'Sending...' : 'Send Request'}</button>
      </>}
    >
      {error && <Alert kind="error">{error}</Alert>}
      {items.length === 0 ? (
        <div className="empty-inline">No parts are registered in inventory yet. Ask the inventory officer to add items.</div>
      ) : (
        <form id="part-form" className="form-stack" onSubmit={submit}>
          <label className="field"><span>Part <span className="req">*</span></span>
            <select value={itemId} onChange={(e) => setItemId(e.target.value)} required>
              <option value="">Select a part...</option>
              {items.map((i) => <option key={i.id} value={i.id}>{i.sku} — {i.name} ({i.available} {i.unit} available)</option>)}
            </select>
          </label>
          <label className="field"><span>Quantity {selected ? '(' + selected.unit + ')' : ''}</span>
            <input type="number" min={1} step={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
          </label>
          <label className="field"><span>Note for the inventory team</span>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="For job WO-..., or where it will be used" />
          </label>
          {selected && <div className="muted small">Available now: {selected.available} {selected.unit} · Status: {titleCase(selected.state)}</div>}
        </form>
      )}
    </Modal>
  );
}
