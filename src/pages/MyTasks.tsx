import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Alert, Badge, EmptyState, Loading, Toast } from '../components/ui';
import { Icon } from '../components/Icon';
import { formatDate } from '../lib/format';
import { WorkOrderDetailModal } from './WorkOrders';

export default function MyTasks() {
  const { user, role } = useAuth();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  async function load() {
    setLoading(true); setError('');
    try {
      const res = await api('/api/v1/work-orders');
      setOrders(res.data);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  }
  useEffect(() => { load(); }, [role]);

  return (
    <div className="page">
      <div className="page-head">
        <div><h1>My Tasks</h1><p>Work orders assigned to you.</p></div>
        <div className="page-head-actions">
          <button className="btn btn-outline btn-sm" onClick={load}><Icon name="refresh" size={15} /> Refresh</button>
        </div>
      </div>
      {error && <Alert kind="error">{error}</Alert>}
      <Toast message={toast} onClose={() => setToast('')} />
      <div className="panel">
        {loading ? <Loading /> : orders.length === 0
          ? <EmptyState title="No assigned tasks" text="You have no work orders assigned at the moment." />
          : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>#</th><th>Asset / Issue</th><th>Priority</th><th>Status</th><th className="hide-sm">Due</th><th></th></tr></thead>
                <tbody>
                  {orders.map(o => (
                    <tr key={o.id} className="row-click" onClick={() => setSelectedId(o.id)}>
                      <td className="mono nowrap">{o.code}</td>
                      <td><strong>{o.assetName || o.title}</strong><div className="muted small">{o.title}</div></td>
                      <td><Badge value={o.priority} /></td>
                      <td><Badge value={o.status} /></td>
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
      {selectedId && (
        <WorkOrderDetailModal
          id={selectedId}
          role={role}
          userId={user?.id || ''}
          technicians={[]}
          onClose={() => setSelectedId(null)}
          onUpdated={(updated, msg) => {
            setOrders(list => list.map(o => o.id === updated.id ? updated : o));
            setToast(msg);
          }}
        />
      )}
    </div>
  );
}
