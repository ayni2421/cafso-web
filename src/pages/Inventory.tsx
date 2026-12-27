import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Alert, Badge, EmptyState, Loading, Modal, StatCard, Toast } from '../components/ui';
import { Icon } from '../components/Icon';
import { formatDateTime, titleCase } from '../lib/format';

const UNITS = ['PCS', 'KIT', 'BOX', 'CAN', 'LITER', 'METER', 'SET'];

export default function Inventory() {
  const { role } = useAuth();
  const canManage = ['ORG_ADMIN', 'INVENTORY_MANAGER'].includes(role);
  const [items, setItems] = useState<any[]>([]);
  const [reqs, setReqs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [reorderItem, setReorderItem] = useState<any | null>(null);
  const [busy, setBusy] = useState('');

  async function load() {
    setLoading(true); setError('');
    try {
      const [i, r] = await Promise.all([api('/api/v1/inventory'), api('/api/v1/inventory/requisitions')]);
      setItems(i.data); setReqs(r.data);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function setReqStatus(id: string, status: string) {
    setBusy(id); setError('');
    try {
      const res = await api('/api/v1/inventory/requisitions/' + id, { method: 'PATCH', body: { status } });
      setReqs((list) => list.map((r) => r.id === id ? res.data : r));
      setToast('Requisition is now ' + titleCase(status) + '.');
      if (status === 'RECEIVED') {
        const inv = await api('/api/v1/inventory');
        setItems(inv.data);
      }
    } catch (err: any) { setError(err.message); }
    setBusy('');
  }

  const low = items.filter((i) => i.state === 'LOW').length;
  const out = items.filter((i) => i.state === 'OUT').length;
  const openReqs = reqs.filter((r) => ['REQUESTED', 'APPROVED', 'ORDERED'].includes(r.status)).length;

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Inventory &amp; Procurement</h1><p>Spare parts stock, reorder alerts and purchase requisitions.</p></div>
        <div className="page-head-actions">
          <button className="btn btn-outline btn-sm" onClick={load}><Icon name="refresh" size={15} /> Refresh</button>
          {canManage && <button className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}><Icon name="plus" size={15} /> Add Item</button>}
        </div>
      </div>
      {error && <Alert kind="error">{error}</Alert>}
      <Toast message={toast} onClose={() => setToast('')} />

      <div className="stats-grid">
        <StatCard label="Total SKUs" value={items.length} sub="Catalog items" icon="inventory" tone="blue" />
        <StatCard label="Low Stock" value={low} sub="At or below reorder level" icon="alert" tone="amber" />
        <StatCard label="Out of Stock" value={out} sub="Nothing available" icon="alert" tone="red" />
        <StatCard label="Open Requisitions" value={openReqs} sub={reqs.length + ' total requisitions'} icon="file" tone="violet" />
      </div>

      <section className="panel" style={{ marginBottom: 18 }}>
        <div className="panel-head"><div><h3>Stock Levels</h3><p>On-hand, reserved and available quantities</p></div></div>
        {loading ? <Loading /> : items.length === 0 ? (
          <EmptyState title="No inventory items" text="Add spare parts to track stock and low-stock alerts." action={canManage ? <button className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}>Add Item</button> : undefined} />
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>SKU</th><th>Item</th><th>On Hand</th><th>Reserved</th><th>Available</th><th className="hide-sm">Reorder At</th><th className="hide-sm">Unit</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id}>
                    <td className="mono">{i.sku}</td>
                    <td><strong>{i.name}</strong></td>
                    <td>{i.onHand}</td>
                    <td>{i.reserved}</td>
                    <td><strong className={i.available <= 0 ? 'text-danger' : i.available <= i.reorderLevel ? 'text-warning' : 'text-success'}>{i.available}</strong></td>
                    <td className="hide-sm">{i.reorderLevel}</td>
                    <td className="hide-sm">{i.unit}</td>
                    <td><Badge value={i.state} /></td>
                    <td>{canManage && i.state !== 'OK' && <button className="btn btn-primary btn-xs" onClick={() => setReorderItem(i)}>Reorder</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-head"><div><h3>Purchase Requisitions</h3><p>Requested → Approved → Ordered → Received</p></div></div>
        {reqs.length === 0 ? <div className="empty-inline">No requisitions yet.{canManage ? ' Use Reorder on a low stock item.' : ''}</div> : (
          <div className="req-list">
            {reqs.map((r) => (
              <div className="req-row" key={r.id}>
                <div style={{ minWidth: 0 }}>
                  <strong>{r.itemSku} — {r.itemName}</strong>
                  <div className="small">Qty {r.quantity} {r.itemUnit}{r.notes ? ' · ' + r.notes : ''}</div>
                  <div className="muted small">Requested by {r.requestedBy || '—'} · {formatDateTime(r.createdAt)}</div>
                </div>
                <div className="req-actions">
                  <Badge value={r.status} />
                  {canManage && r.status === 'REQUESTED' && <>
                    <button className="btn btn-primary btn-xs" disabled={busy === r.id} onClick={() => setReqStatus(r.id, 'APPROVED')}>Approve</button>
                    <button className="btn btn-outline btn-xs" disabled={busy === r.id} onClick={() => setReqStatus(r.id, 'REJECTED')}>Reject</button>
                  </>}
                  {canManage && r.status === 'APPROVED' && <>
                    <button className="btn btn-primary btn-xs" disabled={busy === r.id} onClick={() => setReqStatus(r.id, 'ORDERED')}>Mark Ordered</button>
                    <button className="btn btn-outline btn-xs" disabled={busy === r.id} onClick={() => setReqStatus(r.id, 'REJECTED')}>Reject</button>
                  </>}
                  {canManage && r.status === 'ORDERED' && <button className="btn btn-teal btn-xs" disabled={busy === r.id} onClick={() => setReqStatus(r.id, 'RECEIVED')}>Mark Received</button>}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {addOpen && <AddItemModal onClose={() => setAddOpen(false)} onSaved={(item) => { setItems((list) => [...list, item].sort((a, b) => a.sku.localeCompare(b.sku))); setAddOpen(false); setToast('Item ' + item.sku + ' added.'); }} />}
      {reorderItem && <ReorderModal item={reorderItem} onClose={() => setReorderItem(null)} onSaved={(req) => { setReqs((list) => [req, ...list]); setReorderItem(null); setToast('Requisition created for ' + req.quantity + ' ' + req.itemUnit + ' of ' + req.itemSku + '.'); }} />}
    </div>
  );
}

function AddItemModal({ onClose, onSaved }: { onClose: () => void; onSaved: (item: any) => void }) {
  const [form, setForm] = useState({ sku: '', name: '', unit: 'PCS', onHand: '0', reorderLevel: '10' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const res = await api('/api/v1/inventory', { method: 'POST', body: { ...form, onHand: Number(form.onHand), reorderLevel: Number(form.reorderLevel) } });
      onSaved(res.data);
    } catch (err: any) { setError(err.message); }
    setBusy(false);
  }
  return (
    <Modal title="Add Inventory Item" subtitle="Register a spare part or material." onClose={onClose}
      footer={<><button className="btn btn-outline" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="item-form" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Add Item'}</button></>}>
      {error && <Alert kind="error">{error}</Alert>}
      <form id="item-form" className="form-stack" onSubmit={submit}>
        <div className="form-grid-2">
          <label className="field"><span>SKU <span className="req">*</span></span><input value={form.sku} onChange={(e) => set('sku', e.target.value)} placeholder="BRG-001" required /></label>
          <label className="field"><span>Unit</span><select value={form.unit} onChange={(e) => set('unit', e.target.value)}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></label>
        </div>
        <label className="field"><span>Item name <span className="req">*</span></span><input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Pump Bearing 6205" required minLength={2} /></label>
        <div className="form-grid-2">
          <label className="field"><span>Quantity on hand</span><input type="number" min={0} value={form.onHand} onChange={(e) => set('onHand', e.target.value)} required /></label>
          <label className="field"><span>Reorder level</span><input type="number" min={0} value={form.reorderLevel} onChange={(e) => set('reorderLevel', e.target.value)} required /></label>
        </div>
      </form>
    </Modal>
  );
}

function ReorderModal({ item, onClose, onSaved }: { item: any; onClose: () => void; onSaved: (req: any) => void }) {
  const [quantity, setQuantity] = useState(String(Math.max(item.reorderLevel * 2, 10)));
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const res = await api('/api/v1/inventory/' + item.id + '/requisitions', { method: 'POST', body: { quantity: Number(quantity), notes } });
      onSaved(res.data);
    } catch (err: any) { setError(err.message); }
    setBusy(false);
  }
  return (
    <Modal title="New Requisition" subtitle={item.sku + ' — ' + item.name} onClose={onClose}
      footer={<><button className="btn btn-outline" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="req-form" type="submit" disabled={busy}>{busy ? 'Creating...' : 'Create Requisition'}</button></>}>
      {error && <Alert kind="error">{error}</Alert>}
      <form id="req-form" className="form-stack" onSubmit={submit}>
        <label className="field"><span>Quantity ({item.unit})</span><input type="number" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} required /></label>
        <label className="field"><span>Notes</span><input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Monthly stock order" /></label>
      </form>
    </Modal>
  );
}
