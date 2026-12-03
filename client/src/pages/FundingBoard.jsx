import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { Alert, VerifiedBadge, dateStr, money } from '../components/ui.jsx';

const EMPTY = { crop: '', isOrganic: true, quantityKg: '', pricePerKg: '', advancePercent: 30, expectedHarvestDate: '', notes: '' };

function StatusBadge({ status }) {
  const cls = { open: 'warn', accepted: 'warn', funded: 'ok', harvested: 'ok', completed: 'ok', cancelled: 'bad' }[status];
  return <span className={`badge ${cls}`}>{status}</span>;
}

function CustomerView() {
  const [mine, setMine] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const load = useCallback(() => api.get('/funding/mine').then(setMine).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const post = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/funding', form);
      setForm(EMPTY);
      load();
    } catch (err) {
      setError(err.message);
    }
  };
  const total = Number(form.quantityKg) * Number(form.pricePerKg);

  return (
    <>
      <p className="muted">Tell farmers what you want grown. A verified farmer accepts, you pay an advance toward cultivation costs, you follow progress with photos, then pay the balance on harvest.</p>
      <form className="card stack" onSubmit={post}>
        <h3>Post a requirement</h3>
        <label>What do you need?<input required value={form.crop} onChange={set('crop')} placeholder="e.g. Organic Sona Masuri paddy" /></label>
        <div className="row">
          <label>Quantity (kg)<input required type="number" min="1" step="any" value={form.quantityKg} onChange={set('quantityKg')} /></label>
          <label>Your offered price (₹/kg)<input required type="number" min="0" step="any" value={form.pricePerKg} onChange={set('pricePerKg')} /></label>
          <label>Advance (%)<input type="number" min="10" max="70" value={form.advancePercent} onChange={set('advancePercent')} /></label>
          <label>Needed by<input type="date" value={form.expectedHarvestDate} onChange={set('expectedHarvestDate')} /></label>
        </div>
        <label>Notes for the farmer<textarea rows={2} value={form.notes} onChange={set('notes')} placeholder="Variety, farming practices, packaging…" /></label>
        <label className="inline"><input type="checkbox" checked={form.isOrganic} onChange={set('isOrganic')} /> Must be organically grown</label>
        {total > 0 && <p className="muted">Produce value {money(total)} · advance {money((total * (Number(form.advancePercent) || 30)) / 100)} (delivery is added when a farmer accepts)</p>}
        <Alert>{error}</Alert>
        <button className="btn">Post requirement</button>
      </form>

      <h3>My requirements</h3>
      <div className="stack">
        {mine.map((fr) => (
          <Link className="card row between" to={`/funding/${fr._id}`} key={fr._id}>
            <div>
              <strong>{fr.crop}</strong> · {fr.quantityKg} kg @ {money(fr.pricePerKg)}
              <div className="muted">Posted {dateStr(fr.createdAt)}{fr.farmer ? ` · Farmer: ${fr.farmer.name}` : ' · waiting for a farmer'}</div>
            </div>
            <StatusBadge status={fr.status} />
          </Link>
        ))}
        {!mine.length && <p className="muted">Nothing posted yet.</p>}
      </div>
    </>
  );
}

function FarmerView({ verified }) {
  const [open, setOpen] = useState([]);
  const [mine, setMine] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    api.get('/funding/mine').then(setMine).catch((e) => setError(e.message));
    if (verified) api.get('/funding/open').then(setOpen).catch((e) => setError(e.message));
  }, [verified]);

  return (
    <>
      {!verified && <Alert kind="warn">You can browse and accept requirements once an admin verifies your account. Submit your ID in <Link to="/profile">Profile</Link>.</Alert>}
      <Alert>{error}</Alert>
      <h3>Requirements looking for a farmer</h3>
      <div className="stack">
        {open.map((fr) => (
          <Link className="card row between" to={`/funding/${fr._id}`} key={fr._id}>
            <div>
              <strong>{fr.crop}</strong> {fr.isOrganic && <span className="badge ok">Organic</span>}
              <div>{fr.quantityKg} kg @ {money(fr.pricePerKg)} = <strong>{money(fr.quantityKg * fr.pricePerKg)}</strong> · advance {fr.advancePercent}%</div>
              <div className="muted">
                {fr.customer?.name} <VerifiedBadge status={fr.customer?.verification?.status} />
                {fr.deliveryEstimate?.distanceKm != null && ` · ${fr.deliveryEstimate.distanceKm} km from you`}
                {fr.expectedHarvestDate && ` · needed by ${dateStr(fr.expectedHarvestDate)}`}
              </div>
            </div>
            <span className="btn small">View</span>
          </Link>
        ))}
        {verified && !open.length && <p className="muted">No open requirements right now.</p>}
      </div>

      <h3>My accepted requirements</h3>
      <div className="stack">
        {mine.map((fr) => (
          <Link className="card row between" to={`/funding/${fr._id}`} key={fr._id}>
            <div><strong>{fr.crop}</strong> · {fr.quantityKg} kg · for {fr.customer?.name}</div>
            <StatusBadge status={fr.status} />
          </Link>
        ))}
        {!mine.length && <p className="muted">You have not accepted any yet.</p>}
      </div>
    </>
  );
}

export default function FundingBoard() {
  const { user } = useAuth();
  return (
    <>
      <h1>Customer-funded farming</h1>
      {user.role === 'customer' ? <CustomerView /> : <FarmerView verified={user.verification?.status === 'verified'} />}
    </>
  );
}
