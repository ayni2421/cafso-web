import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Alert, Badge, EmptyState, Loading, Modal, Toast } from '../components/ui';
import { Icon } from '../components/Icon';
import { formatDateTime, titleCase } from '../lib/format';

// ── Exported pure helpers ────────────────────────────────────────────────────

export function supplierMatchesQuery(suppliers: any[], query: string): any[] {
  const q = (query || '').trim().toLowerCase();
  if (!q) return [...suppliers];
  return suppliers.filter(s =>
    [s.name, s.contactName, s.contactEmail, s.contactPhone].some(v => String(v || '').toLowerCase().includes(q))
  );
}

export function sortSuppliersByName(list: any[]): any[] {
  return [...list].sort((a, b) => String(a.name).localeCompare(String(b.name)));
}

export function poTotal(items: { quantity: number; unitPrice: number }[]): number {
  return Math.round(items.reduce((s, i) => s + Number(i.quantity) * Number(i.unitPrice), 0) * 100) / 100;
}

export function poActionsForStatus(status: string): string[] {
  switch (status) {
    case 'DRAFT': return ['submit'];
    case 'SUBMITTED': return ['approve', 'cancel'];
    case 'APPROVED': return ['send'];
    case 'SENT_TO_SUPPLIER': return ['receive'];
    case 'GOODS_RECEIVED': return ['close', 'cancel'];
    default: return [];
  }
}

export function reqActionsForStatus(status: string): string[] {
  switch (status) {
    case 'REQUESTED': return ['approve', 'reject'];
    case 'APPROVED': return ['markOrdered', 'reject'];
    case 'ORDERED': return ['markReceived'];
    default: return [];
  }
}

export function receiptsTabRows(purchaseOrders: any[]): any[] {
  return purchaseOrders.filter(po => po.status === 'GOODS_RECEIVED' || po.status === 'CLOSED');
}

export function itemsReceivedTotal(items: any[]): number {
  return items.reduce((s, i) => s + Number(i.receivedQuantity || 0), 0);
}

export function historySortDesc(entries: any[]): any[] {
  return [...entries].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

// ── Shared prop interface ────────────────────────────────────────────────────

interface ProcurementTabProps {
  suppliers: any[];
  purchaseOrders: any[];
  reqs: any[];
  canManage: boolean;
  onToast: (m: string) => void;
  onSuppliersChange: (s: any[]) => void;
  onPurchaseOrdersChange: (p: any[]) => void;
  onReqsChange: (r: any[]) => void;
  onLoad: () => void;
}

// ── Host component ───────────────────────────────────────────────────────────

export default function Procurement({ initialTab }: { initialTab?: string } = {}) {
  const { role } = useAuth();
  const navigate = useNavigate();
  const canManage = ['ORG_ADMIN', 'INVENTORY_MANAGER'].includes(role);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [reqs, setReqs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  async function load() {
    setLoading(true); setError('');
    try {
      const [s, p, r] = await Promise.all([
        api('/api/v1/suppliers'),
        api('/api/v1/purchase-orders'),
        api('/api/v1/inventory/requisitions'),
      ]);
      setSuppliers(s.data);
      setPurchaseOrders(p.data);
      setReqs(r.data);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  const activeTab = initialTab || 'suppliers';
  const tabProps: ProcurementTabProps = {
    suppliers, purchaseOrders, reqs, canManage,
    onToast: setToast,
    onSuppliersChange: setSuppliers,
    onPurchaseOrdersChange: setPurchaseOrders,
    onReqsChange: setReqs,
    onLoad: load,
  };

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Procurement</h1><p>Suppliers, purchase orders, requisitions and receipts.</p></div>
        <div className="page-head-actions">
          <button className="btn btn-outline btn-sm" onClick={load}><Icon name="refresh" size={15} /> Refresh</button>
        </div>
      </div>
      {error && <Alert kind="error">{error}</Alert>}
      <Toast message={toast} onClose={() => setToast('')} />

      <div className="tabs">
        <button className={activeTab === 'suppliers' ? 'active' : ''} onClick={() => navigate('/procurement/suppliers')}>Suppliers</button>
        <button className={activeTab === 'requests' ? 'active' : ''} onClick={() => navigate('/procurement/requests')}>Purchase Requests</button>
        <button className={activeTab === 'orders' ? 'active' : ''} onClick={() => navigate('/procurement/orders')}>Purchase Orders</button>
        <button className={activeTab === 'receipts' ? 'active' : ''} onClick={() => navigate('/procurement/receipts')}>Goods Receipts</button>
        <button className={activeTab === 'history' ? 'active' : ''} onClick={() => navigate('/procurement/history')}>History</button>
      </div>

      {loading && suppliers.length === 0 && purchaseOrders.length === 0 && <Loading />}
      {activeTab === 'suppliers' && !loading && <SuppliersTab {...tabProps} />}
      {activeTab === 'requests' && !loading && <PurchaseRequestsTab {...tabProps} />}
      {activeTab === 'orders' && !loading && <PurchaseOrdersTab {...tabProps} />}
      {activeTab === 'receipts' && !loading && <GoodsReceiptsTab {...tabProps} />}
      {activeTab === 'history' && <HistoryTab />}
    </div>
  );
}

// ── SuppliersTab ─────────────────────────────────────────────────────────────

function SuppliersTab({ suppliers, canManage, onToast, onSuppliersChange }: ProcurementTabProps) {
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [editSupplier, setEditSupplier] = useState<any | null>(null);
  const [busy, setBusy] = useState('');
  const [rowError, setRowError] = useState('');

  const filtered = useMemo(() => supplierMatchesQuery(suppliers, search), [suppliers, search]);

  async function deactivate(s: any) {
    setBusy(s.id); setRowError('');
    try {
      const res = await api('/api/v1/suppliers/' + s.id, { method: 'DELETE' });
      onSuppliersChange(suppliers.map(x => x.id === s.id ? res.data : x));
      onToast('Supplier deactivated.');
    } catch (err: any) { setRowError(err.message); }
    setBusy('');
  }

  async function reactivate(s: any) {
    setBusy(s.id); setRowError('');
    try {
      const res = await api('/api/v1/suppliers/' + s.id, { method: 'PATCH', body: { status: 'ACTIVE' } });
      onSuppliersChange(suppliers.map(x => x.id === s.id ? res.data : x));
      onToast('Supplier reactivated.');
    } catch (err: any) { setRowError(err.message); }
    setBusy('');
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {rowError && <Alert kind="error">{rowError}</Alert>}
      <div className="toolbar">
        <div className="toolbar-search"><Icon name="search" size={16} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search suppliers..." /></div>
        <span className="toolbar-count">{filtered.length} supplier{filtered.length === 1 ? '' : 's'}</span>
        {canManage && <button className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}><Icon name="plus" size={15} /> Add Supplier</button>}
      </div>
      <div className="panel">
        <div className="panel-head"><div><h3>Suppliers</h3><p>Your organization's vendor directory</p></div></div>
        {filtered.length === 0 ? <EmptyState title="No suppliers" text={suppliers.length === 0 ? 'Add your first supplier to begin creating purchase orders.' : 'Try another search.'} /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Name</th><th className="hide-sm">Contact</th><th className="hide-sm">Email</th><th className="hide-sm">Phone</th><th className="hide-sm">Category</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {filtered.map(s => (
                  <tr key={s.id}>
                    <td><strong>{s.name}</strong></td>
                    <td className="hide-sm">{s.contactName || '—'}</td>
                    <td className="hide-sm">{s.contactEmail || '—'}</td>
                    <td className="hide-sm">{s.contactPhone || '—'}</td>
                    <td className="hide-sm">{titleCase(s.category)}</td>
                    <td><Badge value={s.status} /></td>
                    <td>
                      <div className="cell-actions">
                        {canManage && <button className="btn btn-outline btn-xs" onClick={() => setEditSupplier(s)}>Edit</button>}
                        {canManage && s.status === 'ACTIVE' && <button className="btn btn-outline btn-xs" disabled={busy === s.id} onClick={() => deactivate(s)}>Deactivate</button>}
                        {canManage && s.status === 'INACTIVE' && <button className="btn btn-outline btn-xs" disabled={busy === s.id} onClick={() => reactivate(s)}>Reactivate</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {addOpen && <SupplierFormModal onClose={() => setAddOpen(false)} onSaved={s => { onSuppliersChange(sortSuppliersByName([...suppliers, s])); setAddOpen(false); onToast('Supplier ' + s.name + ' added.'); }} />}
      {editSupplier && <SupplierFormModal existing={editSupplier} onClose={() => setEditSupplier(null)} onSaved={s => { onSuppliersChange(sortSuppliersByName(suppliers.map(x => x.id === s.id ? s : x))); setEditSupplier(null); onToast('Supplier updated.'); }} />}
    </div>
  );
}

function SupplierFormModal({ existing, onClose, onSaved }: { existing?: any; onClose: () => void; onSaved: (s: any) => void }) {
  const [form, setForm] = useState({
    name: existing?.name || '',
    contactName: existing?.contactName || '',
    contactEmail: existing?.contactEmail || '',
    contactPhone: existing?.contactPhone || '',
    address: existing?.address || '',
    category: existing?.category || 'OTHER',
    notes: existing?.notes || '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const res = existing
        ? await api('/api/v1/suppliers/' + existing.id, { method: 'PATCH', body: form })
        : await api('/api/v1/suppliers', { method: 'POST', body: form });
      onSaved(res.data);
    } catch (err: any) { setError(err.message); }
    setBusy(false);
  }

  return (
    <Modal title={existing ? 'Edit Supplier' : 'Add Supplier'} onClose={onClose}
      footer={<><button className="btn btn-outline" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="supplier-form" type="submit" disabled={busy}>{busy ? 'Saving...' : existing ? 'Save Supplier' : 'Add Supplier'}</button></>}>
      {error && <Alert kind="error">{error}</Alert>}
      <form id="supplier-form" className="form-stack" onSubmit={submit}>
        <label className="field"><span>Name <span className="req">*</span></span><input value={form.name} onChange={e => set('name', e.target.value)} required minLength={2} maxLength={120} /></label>
        <div className="form-grid-2">
          <label className="field"><span>Contact Name</span><input value={form.contactName} onChange={e => set('contactName', e.target.value)} /></label>
          <label className="field"><span>Contact Email</span><input type="email" value={form.contactEmail} onChange={e => set('contactEmail', e.target.value)} /></label>
        </div>
        <div className="form-grid-2">
          <label className="field"><span>Phone</span><input value={form.contactPhone} onChange={e => set('contactPhone', e.target.value)} /></label>
          <label className="field"><span>Category</span>
            <select value={form.category} onChange={e => set('category', e.target.value)}>
              {['PARTS','TOOLS','SERVICES','OTHER'].map(c => <option key={c} value={c}>{titleCase(c)}</option>)}
            </select>
          </label>
        </div>
        <label className="field"><span>Address</span><input value={form.address} onChange={e => set('address', e.target.value)} /></label>
        <label className="field"><span>Notes</span><textarea rows={2} value={form.notes} onChange={e => set('notes', e.target.value)} /></label>
      </form>
    </Modal>
  );
}

// ── PurchaseRequestsTab ──────────────────────────────────────────────────────

function PurchaseRequestsTab({ reqs, canManage, onToast, onReqsChange }: ProcurementTabProps) {
  const [statusFilter, setStatusFilter] = useState('');
  const [busy, setBusy] = useState('');
  const [rowError, setRowError] = useState('');

  const filtered = useMemo(() => {
    const sorted = [...reqs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return statusFilter ? sorted.filter(r => r.status === statusFilter) : sorted;
  }, [reqs, statusFilter]);

  const REQ_STATUS_LABELS: Record<string, string> = {
    approve: 'APPROVED', reject: 'REJECTED', markOrdered: 'ORDERED', markReceived: 'RECEIVED',
  };
  const REQ_TOAST: Record<string, string> = {
    approve: 'Requisition approved.', reject: 'Requisition rejected.',
    markOrdered: 'Requisition marked ordered.', markReceived: 'Requisition received.',
  };

  async function doAction(r: any, action: string) {
    setBusy(r.id + ':' + action); setRowError('');
    try {
      const res = await api('/api/v1/inventory/requisitions/' + r.id, { method: 'PATCH', body: { status: REQ_STATUS_LABELS[action] } });
      onReqsChange(reqs.map(x => x.id === r.id ? res.data : x));
      onToast(REQ_TOAST[action]);
    } catch (err: any) { setRowError(err.message); }
    setBusy('');
  }

  const ACTION_LABEL: Record<string, string> = {
    approve: 'Approve', reject: 'Reject', markOrdered: 'Mark Ordered', markReceived: 'Mark Received',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {rowError && <Alert kind="error">{rowError}</Alert>}
      <div className="toolbar">
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>
          {['REQUESTED','APPROVED','ORDERED','RECEIVED','REJECTED'].map(s => <option key={s} value={s}>{titleCase(s)}</option>)}
        </select>
        <span className="toolbar-count">{filtered.length} record{filtered.length === 1 ? '' : 's'}</span>
      </div>
      <div className="panel">
        <div className="panel-head"><div><h3>Purchase Requests</h3><p>Spare parts and material requests from the team</p></div></div>
        {filtered.length === 0 ? <EmptyState title="No purchase requests" text={reqs.length === 0 ? 'No requisitions have been submitted yet.' : 'Try another filter.'} /> : (
          <div className="req-list">
            {filtered.map(r => (
              <div className="req-row" key={r.id}>
                <div style={{ minWidth: 0 }}>
                  <strong>{r.itemSku} — {r.itemName}</strong>
                  <div className="small">Qty {r.quantity} {r.itemUnit}{r.notes ? ' · ' + r.notes : ''}</div>
                  <div className="muted small">Requested by {r.requestedBy || '—'} · {formatDateTime(r.createdAt)}</div>
                </div>
                <div className="req-actions">
                  <Badge value={r.status} />
                  {canManage && reqActionsForStatus(r.status).map(action => (
                    <button key={action} className={action === 'reject' ? 'btn btn-outline btn-xs' : 'btn btn-primary btn-xs'} disabled={busy === r.id + ':' + action} onClick={() => doAction(r, action)}>{ACTION_LABEL[action]}</button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── PurchaseOrdersTab ────────────────────────────────────────────────────────

function PurchaseOrdersTab({ purchaseOrders, suppliers, canManage, onToast, onPurchaseOrdersChange }: ProcurementTabProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [receivePo, setReceivePo] = useState<any | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function doTransition(po: any, action: string) {
    if (action === 'cancel' && !window.confirm('Cancel purchase order ' + po.poCode + '?')) return;
    setBusy('po:' + po.id); setError('');
    try {
      const res = await api('/api/v1/purchase-orders/' + po.id + '/' + action, { method: 'POST' });
      onPurchaseOrdersChange(purchaseOrders.map(x => x.id === po.id ? res.data : x));
      onToast(po.poCode + ' ' + action + ' successful.');
    } catch (err: any) { setError(err.message); }
    setBusy('');
  }

  const ACTION_LABEL: Record<string, string> = {
    submit: 'Submit', approve: 'Approve', send: 'Send to Supplier',
    receive: 'Receive', close: 'Close', cancel: 'Cancel',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {error && <Alert kind="error">{error}</Alert>}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        {canManage && <button className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}><Icon name="plus" size={15} /> Create PO</button>}
      </div>
      <div className="panel">
        <div className="panel-head"><div><h3>Purchase Orders</h3><p>Formal orders to your suppliers</p></div></div>
        {purchaseOrders.length === 0 ? <EmptyState title="No purchase orders" text="Create a purchase order to begin the procurement workflow." /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Code</th><th>Supplier</th><th className="hide-sm">Items</th><th className="hide-sm">Total</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {purchaseOrders.map(po => (
                  <tr key={po.id}>
                    <td className="mono">{po.poCode}</td>
                    <td>{po.supplierName || '—'}</td>
                    <td className="hide-sm">{po.itemCount}</td>
                    <td className="hide-sm">{po.totalValue != null ? po.totalValue.toFixed(2) : '—'}</td>
                    <td><Badge value={po.status} /></td>
                    <td>
                      <div className="cell-actions">
                        {poActionsForStatus(po.status).map(action => (
                          <button key={action} className={action === 'cancel' ? 'btn btn-outline btn-xs' : 'btn btn-primary btn-xs'}
                            disabled={busy === 'po:' + po.id}
                            onClick={() => action === 'receive' ? setReceivePo(po) : doTransition(po, action)}>
                            {ACTION_LABEL[action] || action}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {createOpen && <CreatePOModal suppliers={suppliers} onClose={() => setCreateOpen(false)} onCreated={po => { onPurchaseOrdersChange([po, ...purchaseOrders]); setCreateOpen(false); onToast(po.poCode + ' created.'); }} />}
      {receivePo && <ReceiveModal po={receivePo} onClose={() => setReceivePo(null)} onReceived={updated => { onPurchaseOrdersChange(purchaseOrders.map(x => x.id === updated.id ? updated : x)); setReceivePo(null); onToast(updated.poCode + ' goods received.'); }} />}
    </div>
  );
}

function CreatePOModal({ suppliers, onClose, onCreated }: { suppliers: any[]; onClose: () => void; onCreated: (po: any) => void }) {
  const [supplierId, setSupplierId] = useState(suppliers.find(s => s.status === 'ACTIVE')?.id || suppliers[0]?.id || '');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([{ itemSku: '', itemName: '', quantity: '1', unit: 'PCS', unitPrice: '0' }]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function addRow() { setItems(list => [...list, { itemSku: '', itemName: '', quantity: '1', unit: 'PCS', unitPrice: '0' }]); }
  function removeRow(idx: number) { if (items.length <= 1) return; setItems(list => list.filter((_, i) => i !== idx)); }
  function setItem(idx: number, k: string, v: string) { setItems(list => list.map((it, i) => i === idx ? { ...it, [k]: v } : it)); }

  const computedTotal = poTotal(items.map(it => ({ quantity: Number(it.quantity) || 0, unitPrice: Number(it.unitPrice) || 0 })));

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError('');
    for (const [idx, it] of items.entries()) {
      if (!it.itemSku.trim()) { setError('Line ' + (idx + 1) + ': item SKU is required.'); return; }
      if (it.itemName.trim().length < 2) { setError('Line ' + (idx + 1) + ': item name is required.'); return; }
      if (!Number.isInteger(Number(it.quantity)) || Number(it.quantity) < 1) { setError('Line ' + (idx + 1) + ': quantity must be a whole number ≥ 1.'); return; }
      if (Number(it.unitPrice) < 0 || !Number.isFinite(Number(it.unitPrice))) { setError('Line ' + (idx + 1) + ': unit price must be ≥ 0.'); return; }
    }
    setBusy(true);
    try {
      const res = await api('/api/v1/purchase-orders', { method: 'POST', body: {
        supplierId, notes: notes || undefined,
        items: items.map(it => ({ itemSku: it.itemSku.trim(), itemName: it.itemName.trim(), quantity: Number(it.quantity), unit: it.unit, unitPrice: Number(it.unitPrice) })),
      } });
      onCreated(res.data);
    } catch (err: any) { setError(err.message); }
    setBusy(false);
  }

  return (
    <Modal title="Create Purchase Order" onClose={onClose} wide
      footer={<><button className="btn btn-outline" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="create-po-form" type="submit" disabled={busy}>{busy ? 'Creating...' : 'Create PO'}</button></>}>
      {error && <Alert kind="error">{error}</Alert>}
      <form id="create-po-form" className="form-stack" onSubmit={submit}>
        <div className="form-grid-2">
          <label className="field"><span>Supplier <span className="req">*</span></span>
            <select value={supplierId} onChange={e => setSupplierId(e.target.value)} required>
              {suppliers.filter(s => s.status === 'ACTIVE').map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label className="field"><span>Notes</span><input value={notes} onChange={e => setNotes(e.target.value)} /></label>
        </div>
        <div className="sub-card">
          <h4>Line Items</h4>
          <div className="table-wrap">
            <table>
              <thead><tr><th>SKU <span className="req">*</span></th><th>Item Name <span className="req">*</span></th><th>Qty</th><th>Unit</th><th>Unit Price</th><th></th></tr></thead>
              <tbody>
                {items.map((it, idx) => (
                  <tr key={idx}>
                    <td><input value={it.itemSku} onChange={e => setItem(idx, 'itemSku', e.target.value)} placeholder="BRG-001" required style={{ minWidth: 80 }} /></td>
                    <td><input value={it.itemName} onChange={e => setItem(idx, 'itemName', e.target.value)} placeholder="Pump Bearing" required style={{ minWidth: 120 }} /></td>
                    <td><input type="number" min={1} value={it.quantity} onChange={e => setItem(idx, 'quantity', e.target.value)} style={{ width: 70 }} /></td>
                    <td><select value={it.unit} onChange={e => setItem(idx, 'unit', e.target.value)} style={{ width: 'auto' }}>{['PCS','KIT','BOX','CAN','LITER','METER','SET'].map(u => <option key={u}>{u}</option>)}</select></td>
                    <td><input type="number" min={0} step="0.01" value={it.unitPrice} onChange={e => setItem(idx, 'unitPrice', e.target.value)} style={{ width: 90 }} /></td>
                    <td><button type="button" className="btn btn-outline btn-xs" onClick={() => removeRow(idx)} disabled={items.length <= 1}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={addRow}><Icon name="plus" size={14} /> Add Row</button>
            <span className="muted small">Total: <strong>{computedTotal.toFixed(2)}</strong></span>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function ReceiveModal({ po, onClose, onReceived }: { po: any; onClose: () => void; onReceived: (updated: any) => void }) {
  const [items, setItems] = useState<any[]>([]);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setLoading(true);
    api('/api/v1/purchase-orders/' + po.id)
      .then(res => {
        const its = res.data.items || [];
        setItems(its);
        const q: Record<string, string> = {};
        for (const it of its) q[it.id] = String(it.quantity);
        setQuantities(q);
        setLoading(false);
      })
      .catch((err: any) => { setError(err.message); setLoading(false); });
  }, [po.id]);

  async function confirm() {
    setBusy(true); setError('');
    try {
      const receipts = items.map(it => ({ itemSku: it.itemSku, receivedQuantity: Number(quantities[it.id] ?? it.quantity) }));
      const res = await api('/api/v1/purchase-orders/' + po.id + '/receive', { method: 'POST', body: { receipts } });
      onReceived(res.data);
    } catch (err: any) { setError(err.message); }
    setBusy(false);
  }

  return (
    <Modal title={'Receive Goods — ' + po.poCode} subtitle={po.supplierName || ''} onClose={onClose}
      footer={<><button className="btn btn-outline" onClick={onClose}>Cancel</button><button className="btn btn-teal" onClick={confirm} disabled={busy || loading}>{busy ? 'Recording...' : 'Confirm Receipt'}</button></>}>
      {error && <Alert kind="error">{error}</Alert>}
      {loading ? <Loading /> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>SKU</th><th>Item</th><th>Ordered</th><th>Unit</th><th>Received Qty</th></tr></thead>
            <tbody>
              {items.map(it => (
                <tr key={it.id}>
                  <td className="mono">{it.itemSku}</td>
                  <td>{it.itemName}</td>
                  <td>{it.quantity}</td>
                  <td>{it.unit}</td>
                  <td><input type="number" min={1} value={quantities[it.id] ?? it.quantity} onChange={e => setQuantities(q => ({ ...q, [it.id]: e.target.value }))} style={{ width: 80 }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}

// ── GoodsReceiptsTab ─────────────────────────────────────────────────────────

function GoodsReceiptsTab({ purchaseOrders }: ProcurementTabProps) {
  const [detailPo, setDetailPo] = useState<any | null>(null);
  const rows = useMemo(() => receiptsTabRows(purchaseOrders), [purchaseOrders]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="panel">
        <div className="panel-head"><div><h3>Goods Receipts</h3><p>Received and closed purchase orders</p></div></div>
        {rows.length === 0
          ? <EmptyState title="No goods receipts" text="Goods receipts appear here when purchase orders are marked as received." />
          : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Code</th><th>Supplier</th><th className="hide-sm">Received</th><th className="hide-sm">Items</th><th className="hide-sm">Total</th><th>Status</th></tr></thead>
                <tbody>
                  {rows.map(po => (
                    <tr key={po.id} className="row-click" onClick={() => setDetailPo(po)}>
                      <td className="mono">{po.poCode}</td>
                      <td>{po.supplierName || '—'}</td>
                      <td className="hide-sm">{po.receivedAt ? formatDateTime(po.receivedAt) : '—'}</td>
                      <td className="hide-sm">{po.itemCount}</td>
                      <td className="hide-sm">{po.totalValue != null ? po.totalValue.toFixed(2) : '—'}</td>
                      <td><Badge value={po.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        }
      </div>
      {detailPo && <PODetailModal po={detailPo} onClose={() => setDetailPo(null)} />}
    </div>
  );
}

function PODetailModal({ po, onClose }: { po: any; onClose: () => void }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState<any | null>(null);

  useEffect(() => {
    setLoading(true);
    api('/api/v1/purchase-orders/' + po.id)
      .then(res => { setDetail(res.data); setLoading(false); })
      .catch((err: any) => { setError(err.message); setLoading(false); });
  }, [po.id]);

  return (
    <Modal title={po.poCode + ' — Receipt Detail'} subtitle={po.supplierName || ''} onClose={onClose} wide
      footer={<button className="btn btn-outline" onClick={onClose}>Close</button>}>
      {error && <Alert kind="error">{error}</Alert>}
      {loading ? <Loading /> : !detail ? null : (
        <div className="form-stack">
          <div className="info-grid">
            <div><span>PO Code</span><strong className="mono">{detail.poCode}</strong></div>
            <div><span>Supplier</span><strong>{detail.supplierName || '—'}</strong></div>
            <div><span>Status</span><strong><Badge value={detail.status} /></strong></div>
            <div><span>Total Value</span><strong>{detail.totalValue != null ? detail.totalValue.toFixed(2) : '—'}</strong></div>
            <div><span>Created</span><strong>{formatDateTime(detail.createdAt)}</strong></div>
            <div><span>Received</span><strong>{detail.receivedAt ? formatDateTime(detail.receivedAt) : '—'}</strong></div>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>SKU</th><th>Item</th><th>Ordered</th><th>Unit</th><th>Received</th></tr></thead>
              <tbody>
                {(detail.items || []).map((it: any) => (
                  <tr key={it.id}>
                    <td className="mono">{it.itemSku}</td>
                    <td>{it.itemName}</td>
                    <td>{it.quantity}</td>
                    <td>{it.unit}</td>
                    <td><strong>{it.receivedQuantity}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Modal>
  );
}

// ── HistoryTab ───────────────────────────────────────────────────────────────

function HistoryTab() {
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true); setError('');
    try {
      const res = await api('/api/v1/procurement/history');
      setEntries(historySortDesc(res.data));
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button className="btn btn-outline btn-sm" onClick={load}><Icon name="refresh" size={15} /> Refresh</button>
      </div>
      {loading ? <Loading /> : error ? (
        <Alert kind="error">{error} <button className="link-btn" onClick={load}>Retry</button></Alert>
      ) : entries.length === 0 ? (
        <div className="panel"><EmptyState title="No procurement records yet" text="Purchase orders and requisitions will appear here." /></div>
      ) : (
        <div className="panel">
          <div className="panel-head"><div><h3>Procurement History</h3><p>All purchase orders and requisitions — most recent first</p></div></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Type</th><th>Reference</th><th>Counterparty</th><th>Status</th><th className="hide-sm">Value / Qty</th><th>Date</th></tr></thead>
              <tbody>
                {entries.map((e, i) => (
                  <tr key={i}>
                    <td>{e.type === 'PO' ? <span className="badge badge-blue">PO</span> : <span className="badge badge-violet">REQ</span>}</td>
                    <td className="mono">{e.reference}</td>
                    <td>{e.counterparty || '—'}</td>
                    <td><Badge value={e.status} /></td>
                    <td className="hide-sm">{e.valueOrQuantity != null ? String(e.valueOrQuantity) : '—'}</td>
                    <td>{formatDateTime(e.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
