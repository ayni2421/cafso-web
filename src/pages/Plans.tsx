import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Alert, Badge, EmptyState, Loading, Modal, StatCard, Toast } from '../components/ui';
import { Icon } from '../components/Icon';
import { formatDate, formatDateTime, titleCase } from '../lib/format';

export default function Plans() {
  const { role } = useAuth();
  const canWrite = ['ORG_ADMIN', 'ASSET_MANAGER', 'MAINTENANCE_MANAGER'].includes(role);
  const [plans, setPlans] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [completePlan, setCompletePlan] = useState<any | null>(null);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState('');

  async function load() {
    setLoading(true); setError('');
    try {
      const [p, a] = await Promise.all([api('/api/v1/maintenance-plans'), api('/api/v1/assets')]);
      setPlans(p.data); setAssets(a.data);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function toggleStatus(plan: any) {
    setBusy(plan.id); setError('');
    try {
      const res = await api('/api/v1/maintenance-plans/' + plan.id, { method: 'PATCH', body: { status: plan.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE' } });
      setPlans((list) => list.map((p) => p.id === plan.id ? res.data : p));
      setToast('Plan is now ' + titleCase(res.data.status) + '.');
    } catch (err: any) { setError(err.message); }
    setBusy('');
  }

  async function complete() {
    if (!completePlan) return;
    setBusy(completePlan.id); setError('');
    try {
      const res = await api('/api/v1/maintenance-plans/' + completePlan.id + '/complete', { method: 'POST', body: { notes } });
      setPlans((list) => list.map((p) => p.id === completePlan.id ? res.data : p));
      setToast('Maintenance completed. Next due date: ' + formatDate(res.data.nextDueDate) + '.');
      setCompletePlan(null); setNotes('');
    } catch (err: any) { setError(err.message); }
    setBusy('');
  }

  const overdue = plans.filter((p) => p.dueState === 'OVERDUE').length;
  const dueSoon = plans.filter((p) => p.dueState === 'DUE_SOON').length;
  const active = plans.filter((p) => p.status === 'ACTIVE').length;

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Maintenance Plans</h1><p>Preventive and inspection schedules. Due plans create work orders automatically.</p></div>
        <div className="page-head-actions">
          <button className="btn btn-outline btn-sm" onClick={load}><Icon name="refresh" size={15} /> Refresh</button>
          {canWrite && <button className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}><Icon name="plus" size={15} /> New Plan</button>}
        </div>
      </div>
      {error && <Alert kind="error">{error}</Alert>}
      <Toast message={toast} onClose={() => setToast('')} />

      <div className="stats-grid">
        <StatCard label="Active Plans" value={active} sub={plans.length + ' total plans'} icon="plans" tone="blue" />
        <StatCard label="Overdue" value={overdue} sub="Past next due date" icon="clock" tone="red" />
        <StatCard label="Due Soon" value={dueSoon} sub="Within 7 days" icon="calendar" tone="amber" />
        <StatCard label="Assets Covered" value={new Set(plans.map((p) => p.assetId)).size} sub="Assets with a schedule" icon="assets" tone="green" />
      </div>

      <div className="panel">
        {loading ? <Loading /> : plans.length === 0 ? (
          <EmptyState title="No maintenance plans" text="Create a preventive maintenance plan for an asset." action={canWrite ? <button className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}>New Plan</button> : undefined} />
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Plan</th><th>Asset</th><th className="hide-sm">Type</th><th>Frequency</th><th>Next Due</th><th>Schedule</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {plans.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.title}</strong><div className="muted small">Last done: {p.lastCompletedAt ? formatDate(p.lastCompletedAt) : 'Never'}</div></td>
                    <td>{p.assetName}<div className="muted small mono">{p.assetCode}</div></td>
                    <td className="hide-sm">{titleCase(p.planType)}</td>
                    <td>{p.frequencyDays} days</td>
                    <td>{formatDate(p.nextDueDate)}</td>
                    <td><Badge value={p.dueState} /></td>
                    <td><Badge value={p.status} /></td>
                    <td>
                      {canWrite && (
                        <div className="row-actions">
                          <button className="btn btn-teal btn-xs" onClick={() => { setCompletePlan(p); setNotes(''); }}>Complete</button>
                          <button className="btn btn-outline btn-xs" disabled={busy === p.id} onClick={() => toggleStatus(p)}>{p.status === 'ACTIVE' ? 'Pause' : 'Resume'}</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {addOpen && <AddPlanModal assets={assets} onClose={() => setAddOpen(false)} onSaved={(plan) => { setPlans((list) => [...list, plan].sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))); setAddOpen(false); setToast('Maintenance plan created.'); }} />}
      {completePlan && (
        <Modal title="Complete maintenance" subtitle={completePlan.title + ' · ' + completePlan.assetName} onClose={() => setCompletePlan(null)}
          footer={<><button className="btn btn-outline" onClick={() => setCompletePlan(null)}>Cancel</button><button className="btn btn-teal" onClick={complete} disabled={busy === completePlan.id}>{busy === completePlan.id ? 'Saving...' : 'Mark Complete'}</button></>}>
          <p className="muted small" style={{ marginBottom: 12 }}>Completing this plan advances the next due date by {completePlan.frequencyDays} days and writes a maintenance log.</p>
          <label className="field"><span>Completion notes</span><textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Work done, parts used, observations..." /></label>
        </Modal>
      )}
    </div>
  );
}

function AddPlanModal({ assets, onClose, onSaved }: { assets: any[]; onClose: () => void; onSaved: (plan: any) => void }) {
  const [form, setForm] = useState({
    assetId: assets[0]?.id || '', title: '', planType: 'PREVENTIVE', frequencyDays: '90',
    nextDueDate: new Date().toISOString().slice(0, 10),
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const res = await api('/api/v1/maintenance-plans', { method: 'POST', body: { ...form, frequencyDays: Number(form.frequencyDays) } });
      onSaved(res.data);
    } catch (err: any) { setError(err.message); }
    setBusy(false);
  }

  return (
    <Modal title="New Maintenance Plan" subtitle="Create a recurring preventive or inspection schedule." onClose={onClose}
      footer={<><button className="btn btn-outline" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="plan-form" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Create Plan'}</button></>}>
      {error && <Alert kind="error">{error}</Alert>}
      {assets.length === 0 ? <Alert kind="warning">Register an asset first.</Alert> : (
        <form id="plan-form" className="form-stack" onSubmit={submit}>
          <label className="field"><span>Asset</span>
            <select value={form.assetId} onChange={(e) => set('assetId', e.target.value)} required>
              {assets.map((a) => <option key={a.id} value={a.id}>{a.assetCode} — {a.name}</option>)}
            </select>
          </label>
          <label className="field"><span>Plan title</span><input value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Quarterly generator inspection" required minLength={2} maxLength={120} /></label>
          <div className="form-grid-2">
            <label className="field"><span>Plan type</span>
              <select value={form.planType} onChange={(e) => set('planType', e.target.value)}>
                {['PREVENTIVE', 'CORRECTIVE', 'INSPECTION'].map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}
              </select>
            </label>
            <label className="field"><span>Frequency (days)</span><input type="number" min={1} max={3650} value={form.frequencyDays} onChange={(e) => set('frequencyDays', e.target.value)} required /></label>
          </div>
          <label className="field"><span>Next due date</span><input type="date" value={form.nextDueDate} onChange={(e) => set('nextDueDate', e.target.value)} required /></label>
        </form>
      )}
    </Modal>
  );
}
