import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Alert, Badge, EmptyState, Loading, Modal, StatCard, Toast } from '../components/ui';
import { Icon } from '../components/Icon';
import { formatDateTime, titleCase } from '../lib/format';

const UNITS = ['PCS', 'KIT', 'BOX', 'CAN', 'LITER', 'METER', 'SET'];

// ======= Pure derivation helpers (module-level so property tests can import them directly) =======

/** Sort a list of inventory items ascending by SKU. Returns a new array. */
export function sortItemsBySku(items: any[]): any[] {
  return [...items].sort((a, b) => String(a.sku).localeCompare(String(b.sku)));
}

/** Case-insensitive search filter against item SKU and name. Empty query keeps all items. */
export function filterItemsByQuery(items: any[], query: string): any[] {
  const q = (query || '').trim().toLowerCase();
  if (!q) return [...items];
  return items.filter((i) =>
    String(i.sku || '').toLowerCase().includes(q) || String(i.name || '').toLowerCase().includes(q)
  );
}

/** Sort requisitions by createdAt descending (most recent first). Returns a new array. */
export function sortReqsByDateDesc(reqs: any[]): any[] {
  return [...reqs].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

/** Items with reserved stock committed to work orders. */
export function filterReservedItems(items: any[]): any[] {
  return items.filter((i) => Number(i.reserved) > 0);
}

/** Items at or below reorder level (LOW) or fully depleted (OUT). */
export function filterLowStockItems(items: any[]): any[] {
  return items.filter((i) => i.state === 'LOW' || i.state === 'OUT');
}

interface InventoryTabProps {
  items: any[];
  reqs: any[];
  canManage: boolean;
  onToast: (msg: string) => void;
  onItemsChange: (items: any[]) => void;
  onReqsChange: (reqs: any[]) => void;
  onReorderItem: (item: any) => void;
  onAddItem: () => void;
  warehouses: any[];
  onWarehousesChange: (w: any[]) => void;
}

export default function Inventory({ initialTab }: { initialTab?: string } = {}) {
  const { role } = useAuth();
  const navigate = useNavigate();
  const canManage = ['ORG_ADMIN', 'INVENTORY_MANAGER'].includes(role);
  const [items, setItems] = useState<any[]>([]);
  const [reqs, setReqs] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [reorderItem, setReorderItem] = useState<any | null>(null);
  const [busy, setBusy] = useState('');

  const activeTab = initialTab || 'overview';
  const tabProps: InventoryTabProps = {
    items, reqs, canManage, warehouses,
    onToast: setToast,
    onItemsChange: setItems,
    onReqsChange: setReqs,
    onReorderItem: (item) => setReorderItem(item),
    onAddItem: () => setAddOpen(true),
    onWarehousesChange: setWarehouses,
  };

  async function load() {
    setLoading(true); setError('');
    try {
      const [i, r, w] = await Promise.all([
        api('/api/v1/inventory'),
        api('/api/v1/inventory/requisitions'),
        api('/api/v1/warehouses'),
      ]);
      setItems(i.data); setReqs(r.data); setWarehouses(w.data || []);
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
      if (status === 'ISSUED') {
        // Stock changed — refresh items
        const inv = await api('/api/v1/inventory');
        setItems(inv.data);
      }
    } catch (err: any) { setError(err.message); }
    setBusy('');
  }

  const low = items.filter((i) => i.state === 'LOW').length;
  const out = items.filter((i) => i.state === 'OUT').length;
  const openReqs = reqs.filter((r) => ['REQUESTED', 'APPROVED'].includes(r.status)).length;

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>Inventory &amp; Procurement</h1><p>Spare parts stock, reorder alerts and purchase requisitions.</p></div>
        <div className="page-head-actions">
          <button className="btn btn-outline btn-sm" onClick={load}><Icon name="refresh" size={15} /> Refresh</button>
          {activeTab === 'overview' && canManage && <button className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}><Icon name="plus" size={15} /> Add Item</button>}
        </div>
      </div>
      {error && <Alert kind="error">{error}</Alert>}
      <Toast message={toast} onClose={() => setToast('')} />

      <div className="tabs">
        <button className={activeTab === 'overview' ? 'active' : ''} onClick={() => navigate('/inventory')}>Overview</button>
        <button className={activeTab === 'items' ? 'active' : ''} onClick={() => navigate('/inventory/items')}>Stock Items</button>
        <button className={activeTab === 'warehouses' ? 'active' : ''} onClick={() => navigate('/inventory/warehouses')}>Warehouses</button>
        <button className={activeTab === 'movements' ? 'active' : ''} onClick={() => navigate('/inventory/movements')}>Stock Movements</button>
        <button className={activeTab === 'reservations' ? 'active' : ''} onClick={() => navigate('/inventory/reservations')}>Reservations</button>
        <button className={activeTab === 'alerts' ? 'active' : ''} onClick={() => navigate('/inventory/alerts')}>Low Stock &amp; Alerts</button>
        {canManage && <button className={activeTab === 'forecast' ? 'active' : ''} onClick={() => navigate('/inventory/forecast')}>Demand Forecast</button>}
      </div>

      {activeTab === 'overview' && (
      <>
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
                    <button className="btn btn-teal btn-xs" disabled={busy === r.id} onClick={() => setReqStatus(r.id, 'ISSUED')}>Issue Parts</button>
                    <button className="btn btn-outline btn-xs" disabled={busy === r.id} onClick={() => setReqStatus(r.id, 'REJECTED')}>Reject</button>
                  </>}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      </>
      )}

      {activeTab === 'items' && <StockItemsTab {...tabProps} />}
      {activeTab === 'movements' && <StockMovementsTab {...tabProps} />}
      {activeTab === 'reservations' && <StockReservationsTab {...tabProps} />}
      {activeTab === 'alerts' && <LowStockAlertsTab {...tabProps} />}
      {activeTab === 'warehouses' && <WarehousesTab {...tabProps} />}
      {activeTab === 'forecast' && canManage && <DemandForecastTab />}

      {addOpen && <AddItemModal onClose={() => setAddOpen(false)} onSaved={(item) => { setItems((list) => sortItemsBySku([...list, item])); setAddOpen(false); setToast('Item ' + item.sku + ' added.'); }} />}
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

// ======= StockItemsTab =======
function StockItemsTab({ items, canManage, onItemsChange, onAddItem, warehouses }: InventoryTabProps) {
  const [search, setSearch] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: '', unit: 'PCS', onHand: '0', reserved: '0', reorderLevel: '0', warehouseId: '' });
  const [editError, setEditError] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => sortItemsBySku(filterItemsByQuery(items, search)), [items, search]);

  function startEdit(item: any) {
    setEditId(item.id);
    setEditForm({ name: item.name, unit: item.unit, onHand: String(item.onHand), reserved: String(item.reserved), reorderLevel: String(item.reorderLevel), warehouseId: item.warehouseId || '' });
    setEditError('');
  }

  async function saveEdit() {
    if (!editId) return;
    setSaving(true); setEditError('');
    try {
      const res = await api('/api/v1/inventory/' + editId, { method: 'PATCH', body: {
        name: editForm.name, unit: editForm.unit,
        onHand: Number(editForm.onHand), reserved: Number(editForm.reserved), reorderLevel: Number(editForm.reorderLevel),
        warehouseId: editForm.warehouseId || null,
      } });
      onItemsChange(sortItemsBySku(items.map(i => i.id === editId ? res.data : i)));
      setEditId(null);
    } catch (err: any) { setEditError(err.message); }
    setSaving(false);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="toolbar">
        <div className="toolbar-search"><Icon name="search" size={16} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search SKU or name..." /></div>
        <span className="toolbar-count">{filtered.length} item{filtered.length === 1 ? '' : 's'}</span>
        {canManage && <button className="btn btn-primary btn-sm" onClick={onAddItem}><Icon name="plus" size={15} /> Add Item</button>}
      </div>
      <div className="panel">
        <div className="panel-head"><div><h3>Stock Items Catalog</h3><p>All inventory items with edit capability</p></div></div>
        {filtered.length === 0 ? <EmptyState title="No items" text={items.length === 0 ? 'Add your first inventory item to begin tracking stock.' : 'Try another search.'} /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>SKU</th><th>Name</th><th>Unit</th><th>On Hand</th><th>Reserved</th><th>Available</th><th>Reorder At</th><th className="hide-sm">Warehouse</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {filtered.map(i => (
                  <React.Fragment key={i.id}>
                    {editId === i.id ? (
                      <tr>
                        <td className="mono">{i.sku}</td>
                        <td colSpan={9}>
                          {editError && <Alert kind="error">{editError}</Alert>}
                          <div className="inline-form" style={{ padding: '6px 0' }}>
                            <label className="field"><span>Name</span><input value={editForm.name} onChange={e => setEditForm({ ...editForm, name: e.target.value })} /></label>
                            <label className="field"><span>Unit</span><select value={editForm.unit} onChange={e => setEditForm({ ...editForm, unit: e.target.value })}>{UNITS.map(u => <option key={u}>{u}</option>)}</select></label>
                            <label className="field"><span>On Hand</span><input type="number" min={0} value={editForm.onHand} onChange={e => setEditForm({ ...editForm, onHand: e.target.value })} /></label>
                            <label className="field"><span>Reserved</span><input type="number" min={0} value={editForm.reserved} onChange={e => setEditForm({ ...editForm, reserved: e.target.value })} /></label>
                            <label className="field"><span>Reorder Level</span><input type="number" min={0} value={editForm.reorderLevel} onChange={e => setEditForm({ ...editForm, reorderLevel: e.target.value })} /></label>
                            <label className="field"><span>Warehouse</span>
                              <select value={editForm.warehouseId} onChange={e => setEditForm({ ...editForm, warehouseId: e.target.value })}>
                                <option value="">Unassigned</option>
                                {warehouses.filter(w => w.status === 'ACTIVE').map(w => <option key={w.id} value={w.id}>{w.code} — {w.name}</option>)}
                              </select>
                            </label>
                            <button className="btn btn-primary btn-sm" disabled={saving} onClick={saveEdit}>{saving ? 'Saving...' : 'Save'}</button>
                            <button className="btn btn-outline btn-sm" onClick={() => setEditId(null)}>Cancel</button>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      <tr>
                        <td className="mono">{i.sku}</td>
                        <td><strong>{i.name}</strong></td>
                        <td>{i.unit}</td>
                        <td>{i.onHand}</td>
                        <td>{i.reserved}</td>
                        <td><strong className={i.available <= 0 ? 'text-danger' : i.available <= i.reorderLevel ? 'text-warning' : 'text-success'}>{i.available}</strong></td>
                        <td>{i.reorderLevel}</td>
                        <td className="hide-sm">{i.warehouseName || '—'}</td>
                        <td><Badge value={i.state} /></td>
                        <td>{canManage && <button className="btn btn-outline btn-xs" onClick={() => startEdit(i)}>Edit</button>}</td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ======= StockMovementsTab =======
function StockMovementsTab({ canManage }: InventoryTabProps) {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    api('/api/v1/inventory/transactions?limit=200')
      .then(r => { setTransactions(r.data || []); setLoading(false); })
      .catch((err: any) => { setError(err.message); setLoading(false); });
  }, []);

  const TX_LABEL: Record<string, string> = {
    RECEIPT: 'Receipt', RESERVATION: 'Reserved', RESERVATION_RELEASE: 'Reservation released',
    ISSUE: 'Issued', RETURN: 'Returned', ADJUSTMENT: 'Adjustment',
    TRANSFER_IN: 'Transfer in', TRANSFER_OUT: 'Transfer out',
  };
  const TX_TONE: Record<string, string> = {
    RECEIPT: 'text-success', ISSUE: 'text-danger', RETURN: 'text-success',
    RESERVATION: 'text-warning', RESERVATION_RELEASE: 'text-success',
    ADJUSTMENT: '', TRANSFER_IN: 'text-success', TRANSFER_OUT: 'text-danger',
  };

  if (loading) return <Loading />;
  return (
    <div className="panel">
      <div className="panel-head"><div><h3>Stock Movements</h3><p>Complete inventory transaction ledger — every stock movement recorded</p></div></div>
      {error && <Alert kind="error">{error}</Alert>}
      {transactions.length === 0 ? <EmptyState title="No movements yet" text="Stock transactions will appear here as goods are received, parts are issued and stock is adjusted." /> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th className="hide-sm">Date</th><th>SKU</th><th>Part</th><th>Type</th><th>Qty</th><th className="hide-sm">Available after</th><th className="hide-sm">Work order</th><th className="hide-sm">By</th></tr></thead>
            <tbody>
              {transactions.map(t => (
                <tr key={t.id}>
                  <td className="hide-sm small">{formatDateTime(t.createdAt)}</td>
                  <td className="mono small">{t.itemSku}</td>
                  <td><strong>{t.itemName}</strong></td>
                  <td><span className="small">{TX_LABEL[t.transactionType] || t.transactionType}</span></td>
                  <td className={TX_TONE[t.transactionType] || ''}>
                    {['ISSUE', 'RESERVATION', 'TRANSFER_OUT'].includes(t.transactionType) ? '−' : '+'}{Math.abs(t.quantity)} {t.itemUnit}
                  </td>
                  <td className="hide-sm">{t.availableAfter}</td>
                  <td className="hide-sm">{t.workOrderCode ? <span className="mono small">{t.workOrderCode}</span> : '—'}</td>
                  <td className="hide-sm">{t.actorName || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ======= StockReservationsTab =======
function StockReservationsTab({ items }: InventoryTabProps) {
  const reserved = useMemo(() => filterReservedItems(items), [items]);
  return (
    <div className="panel">
      <div className="panel-head"><div><h3>Stock Reservations</h3><p>Items with stock committed to work orders</p></div></div>
      {reserved.length === 0 ? <EmptyState title="No reservations" text="No items currently have reserved stock." /> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>SKU</th><th>Item Name</th><th>On Hand</th><th>Reserved</th><th>Available</th></tr></thead>
            <tbody>
              {reserved.map(i => (
                <tr key={i.id}>
                  <td className="mono">{i.sku}</td>
                  <td><strong>{i.name}</strong></td>
                  <td>{i.onHand}</td>
                  <td className="text-warning">{i.reserved}</td>
                  <td>{i.available}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ======= LowStockAlertsTab =======
function LowStockAlertsTab({ items, canManage, onReorderItem, onToast, onReqsChange, reqs }: InventoryTabProps) {
  const alerts = useMemo(() => filterLowStockItems(items), [items]);
  const [localReorder, setLocalReorder] = useState<any | null>(null);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="panel">
        <div className="panel-head"><div><h3>Low Stock &amp; Reorder Alerts</h3><p>Items at or below reorder level requiring attention</p></div></div>
        {alerts.length === 0 ? <EmptyState title="All stock levels are acceptable" text="No items are low or out of stock." /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>SKU</th><th>Item Name</th><th>On Hand</th><th>Available</th><th>Reorder Level</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {alerts.map(i => (
                  <tr key={i.id} className={i.state === 'OUT' ? 'text-danger' : ''}>
                    <td className="mono">{i.sku}</td>
                    <td><strong>{i.name}</strong></td>
                    <td>{i.onHand}</td>
                    <td className={i.available <= 0 ? 'text-danger' : 'text-warning'}>{i.available}</td>
                    <td>{i.reorderLevel}</td>
                    <td><Badge value={i.state} /></td>
                    <td>{canManage && <button className="btn btn-primary btn-xs" onClick={() => setLocalReorder(i)}>Reorder</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {localReorder && (
        <ReorderModal
          item={localReorder}
          onClose={() => setLocalReorder(null)}
          onSaved={(req) => { onReqsChange([req, ...reqs]); setLocalReorder(null); onToast('Requisition created for ' + req.quantity + ' ' + req.itemUnit + ' of ' + req.itemSku + '.'); }}
        />
      )}
    </div>
  );
}

// ======= WarehousesTab =======
function WarehousesTab({ warehouses, onWarehousesChange, canManage, onToast }: InventoryTabProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [busy, setBusy] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return warehouses;
    return warehouses.filter(w =>
      w.code.toLowerCase().includes(q) || w.name.toLowerCase().includes(q) || (w.location || '').toLowerCase().includes(q)
    );
  }, [warehouses, search]);

  async function toggleStatus(w: any) {
    const next = w.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    if (!window.confirm(`${next === 'INACTIVE' ? 'Deactivate' : 'Reactivate'} warehouse "${w.name}"?`)) return;
    setBusy(w.id);
    try {
      const res = await api('/api/v1/warehouses/' + w.id, { method: 'PATCH', body: { status: next } });
      onWarehousesChange(warehouses.map(x => x.id === w.id ? res.data : x));
      onToast(`Warehouse ${w.code} is now ${next === 'ACTIVE' ? 'active' : 'inactive'}.`);
    } catch (err: any) { onToast('Error: ' + err.message); }
    setBusy('');
  }

  function openAdd() { setEditing(null); setModalOpen(true); }
  function openEdit(w: any) { setEditing(w); setModalOpen(true); }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="toolbar">
        <div className="toolbar-search"><Icon name="search" size={16} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search code, name or location..." /></div>
        <span className="toolbar-count">{filtered.length} warehouse{filtered.length === 1 ? '' : 's'}</span>
        {canManage && <button className="btn btn-primary btn-sm" onClick={openAdd}><Icon name="plus" size={15} /> Add Warehouse</button>}
      </div>
      <div className="panel">
        <div className="panel-head"><div><h3>Warehouses</h3><p>Storage locations with item counts and on-hand totals</p></div></div>
        {filtered.length === 0 ? (
          <EmptyState title={warehouses.length === 0 ? 'No warehouses yet' : 'No results'} text={warehouses.length === 0 ? 'Add your first warehouse to assign stock items to storage locations.' : 'Try a different search.'} action={canManage && warehouses.length === 0 ? <button className="btn btn-primary btn-sm" onClick={openAdd}>Add Warehouse</button> : undefined} />
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Code</th><th>Name</th><th className="hide-sm">Location</th><th>Items</th><th>On Hand Total</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {filtered.map(w => (
                  <tr key={w.id}>
                    <td><span className="mono small">{w.code}</span></td>
                    <td><strong>{w.name}</strong></td>
                    <td className="hide-sm">{w.location || '—'}</td>
                    <td>{w.itemCount ?? 0}</td>
                    <td>{w.onHandTotal ?? 0}</td>
                    <td><Badge value={w.status} /></td>
                    <td>
                      {canManage && (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn btn-outline btn-xs" onClick={() => openEdit(w)}>Edit</button>
                          <button className="btn btn-outline btn-xs" disabled={busy === w.id} onClick={() => toggleStatus(w)}>
                            {w.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'}
                          </button>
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
      {modalOpen && (
        <WarehouseFormModal
          warehouse={editing}
          onClose={() => setModalOpen(false)}
          onSaved={(w) => {
            if (editing) {
              onWarehousesChange(warehouses.map(x => x.id === w.id ? w : x));
              onToast('Warehouse ' + w.code + ' updated.');
            } else {
              onWarehousesChange([...warehouses, w]);
              onToast('Warehouse ' + w.code + ' created.');
            }
            setModalOpen(false);
          }}
        />
      )}
    </div>
  );
}

function WarehouseFormModal({ warehouse, onClose, onSaved }: { warehouse: any | null; onClose: () => void; onSaved: (w: any) => void }) {
  const [form, setForm] = useState({ code: warehouse?.code || '', name: warehouse?.name || '', location: warehouse?.location || '', notes: warehouse?.notes || '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const res = warehouse
        ? await api('/api/v1/warehouses/' + warehouse.id, { method: 'PATCH', body: form })
        : await api('/api/v1/warehouses', { method: 'POST', body: form });
      onSaved(res.data);
    } catch (err: any) { setError(err.message); }
    setBusy(false);
  }

  return (
    <Modal title={warehouse ? 'Edit Warehouse' : 'Add Warehouse'} subtitle={warehouse ? 'Update warehouse details.' : 'Register a new storage location.'} onClose={onClose}
      footer={<><button className="btn btn-outline" onClick={onClose}>Cancel</button><button className="btn btn-primary" form="wh-form" type="submit" disabled={busy}>{busy ? 'Saving...' : warehouse ? 'Save Changes' : 'Add Warehouse'}</button></>}>
      {error && <Alert kind="error">{error}</Alert>}
      <form id="wh-form" className="form-stack" onSubmit={submit}>
        <div className="form-grid-2">
          <label className="field"><span>Code <span className="req">*</span></span><input value={form.code} onChange={e => set('code', e.target.value)} placeholder="WH-001" required disabled={!!warehouse} /></label>
          <label className="field"><span>Name <span className="req">*</span></span><input value={form.name} onChange={e => set('name', e.target.value)} placeholder="Main Warehouse" required minLength={2} maxLength={120} /></label>
        </div>
        <label className="field"><span>Location</span><input value={form.location} onChange={e => set('location', e.target.value)} placeholder="Building A, Floor 1" /></label>
        <label className="field"><span>Notes</span><input value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Optional notes" /></label>
      </form>
    </Modal>
  );
}

// ======= DemandForecastTab =======
function DemandForecastTab() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/api/v1/inventory/forecast')
      .then(r => { setData(r.data); setLoading(false); })
      .catch((e: any) => { setError(e.message); setLoading(false); });
  }, []);

  const RISK_COLOR: Record<string, string> = { CRITICAL: 'text-danger', WARNING: 'text-warning', OK: 'text-success' };
  const RISK_BADGE: Record<string, string> = { CRITICAL: 'badge badge-red', WARNING: 'badge badge-amber', OK: 'badge badge-green' };

  if (loading) return <Loading />;
  if (error) return <Alert kind="error">{error}</Alert>;
  if (!data) return null;

  const { summary, forecasts } = data;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="stats-grid">
        <div className="stat-card"><div className="stat-icon tone-red"><Icon name="alert" size={22} /></div><div><div className="stat-label">Critical shortage risk</div><div className="stat-value">{summary.critical}</div><div className="stat-sub">&lt; 7 days supply</div></div></div>
        <div className="stat-card"><div className="stat-icon tone-amber"><Icon name="alert" size={22} /></div><div><div className="stat-label">Reorder warning</div><div className="stat-value">{summary.warning}</div><div className="stat-sub">&lt; 21 days supply</div></div></div>
        <div className="stat-card"><div className="stat-icon tone-green"><Icon name="check" size={22} /></div><div><div className="stat-label">Adequate stock</div><div className="stat-value">{summary.ok}</div><div className="stat-sub">No action needed</div></div></div>
        <div className="stat-card"><div className="stat-icon tone-blue"><Icon name="clock" size={22} /></div><div><div className="stat-label">Analysis window</div><div className="stat-value">{summary.windowDays}d</div><div className="stat-sub">Historical consumption</div></div></div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <div>
            <h3>Spare Parts Demand Forecast</h3>
            <p>Based on {summary.windowDays}-day consumption history. Suggested order quantities account for outstanding purchase orders.</p>
          </div>
        </div>
        {forecasts.length === 0 ? (
          <EmptyState title="No inventory items" text="Add spare parts to the catalog to see demand forecasts." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SKU</th><th>Part</th><th>Available</th>
                  <th className="hide-sm">Daily rate</th>
                  <th className="hide-sm">Days left</th>
                  <th className="hide-sm">Monthly forecast</th>
                  <th className="hide-sm">On order</th>
                  <th>Suggest order</th>
                  <th>Risk</th>
                </tr>
              </thead>
              <tbody>
                {forecasts.map((f: any) => (
                  <tr key={f.itemId} className={f.riskLevel === 'CRITICAL' ? 'row-critical' : ''}>
                    <td className="mono small">{f.sku}</td>
                    <td><strong>{f.name}</strong></td>
                    <td className={f.available <= f.reorderLevel ? 'text-danger' : ''}>{f.available} {f.unit}</td>
                    <td className="hide-sm">{f.dailyConsumptionRate > 0 ? f.dailyConsumptionRate + '/day' : '—'}</td>
                    <td className="hide-sm">
                      {f.daysOfSupply === null ? <span className="muted">∞</span>
                        : f.daysOfSupply < 7 ? <strong className="text-danger">{f.daysOfSupply}d</strong>
                        : f.daysOfSupply < 21 ? <span className="text-warning">{f.daysOfSupply}d</span>
                        : <span>{f.daysOfSupply}d</span>}
                    </td>
                    <td className="hide-sm">{f.monthlyForecast > 0 ? f.monthlyForecast + ' ' + f.unit : '—'}</td>
                    <td className="hide-sm">{f.outstandingOnOrder > 0 ? <span className="text-success">{f.outstandingOnOrder} {f.unit}</span> : '—'}</td>
                    <td>{f.suggestedOrderQty > 0 ? <strong>{f.suggestedOrderQty} {f.unit}</strong> : <span className="muted">—</span>}</td>
                    <td><span className={RISK_BADGE[f.riskLevel] || ''}>{f.riskLevel}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
