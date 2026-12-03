import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { Alert, ReviewForm, dateStr, money } from '../components/ui.jsx';

const FARMER_ACTIONS = {
  placed: [['accepted', 'Accept order'], ['cancelled', 'Decline']],
  accepted: [['shipped', 'Mark shipped'], ['cancelled', 'Cancel']],
  shipped: [['delivered', 'Mark delivered']],
};
const STEPS = ['placed', 'accepted', 'shipped', 'delivered'];

function Tracker({ status }) {
  if (status === 'cancelled') return <span className="badge bad">Cancelled</span>;
  const at = STEPS.indexOf(status);
  return (
    <ol className="tracker">
      {STEPS.map((s, i) => <li key={s} className={i <= at ? 'done' : ''}>{s}</li>)}
    </ol>
  );
}

export default function Orders() {
  const { user } = useAuth();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => api.get('/orders/mine').then(setOrders).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  const setStatus = async (id, status) => {
    setError('');
    try {
      await api.patch(`/orders/${id}/status`, { status });
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  if (!orders) return <><Alert>{error}</Alert><p className="muted">Loading…</p></>;
  const isFarmer = user.role === 'farmer';

  return (
    <>
      <h1>{isFarmer ? 'Orders received' : 'My orders'}</h1>
      <Alert>{error}</Alert>
      {!orders.length && <p className="muted">No orders yet.</p>}
      <div className="stack">
        {orders.map((o) => (
          <div className="card stack" key={o._id}>
            <div className="row between">
              <h3>{o.productName} · {o.quantityKg} kg {o.isOrganic && <span className="badge ok">Organic</span>}</h3>
              <span className="muted">{dateStr(o.createdAt)}</span>
            </div>
            <Tracker status={o.status} />
            <p>
              {isFarmer ? <>Customer: <strong>{o.customer?.name}</strong> {o.customer?.phone && `· ${o.customer.phone}`}</> : <>Farmer: <strong>{o.farmer?.name}</strong></>}
              {o.deliveryAddress && <span className="muted"> · Deliver to: {o.deliveryAddress}</span>}
            </p>
            <p className="muted">
              Items {money(o.itemsTotal)} + delivery {money(o.deliveryFee)}{o.distanceKm != null && ` (${o.distanceKm} km)`} = <strong>{money(o.total)}</strong> · payment {o.paymentStatus} (ref {o.paymentRef})
            </p>
            <div className="row">
              {isFarmer && (FARMER_ACTIONS[o.status] || []).map(([s, label]) => (
                <button key={s} className={s === 'cancelled' ? 'btn ghost small' : 'btn small'} onClick={() => setStatus(o._id, s)}>{label}</button>
              ))}
              {!isFarmer && o.status === 'placed' && <button className="btn ghost small" onClick={() => setStatus(o._id, 'cancelled')}>Cancel order</button>}
            </div>
            {!isFarmer && o.status === 'delivered' && !o.reviewed && <ReviewForm kind="order" refId={o._id} onDone={load} />}
            {!isFarmer && o.reviewed && <p className="muted">Thanks, you reviewed this order.</p>}
          </div>
        ))}
      </div>
    </>
  );
}
