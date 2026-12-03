import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { Alert, Rating, ReviewForm, VerifiedBadge, dateStr, money } from '../components/ui.jsx';

const STEPS = ['open', 'accepted', 'funded', 'harvested', 'completed'];
const STEP_LABELS = { open: 'Posted', accepted: 'Farmer accepted', funded: 'Advance paid · growing', harvested: 'Harvested', completed: 'Paid & complete' };

export default function FundingDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [fr, setFr] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState(null);

  const load = useCallback(() => api.get('/funding/' + id).then(setFr).catch((e) => setError(e.message)), [id]);
  useEffect(() => { load(); }, [load]);

  const act = async (path, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    setError('');
    try {
      setFr(await api.post(`/funding/${id}/${path}`));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const postUpdate = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const form = new FormData();
      form.append('text', text);
      if (photo) form.append('photo', photo);
      setFr(await api.upload(`/funding/${id}/updates`, form));
      setText('');
      setPhoto(null);
      e.target.reset();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!fr) return <><Alert>{error}</Alert><p className="muted">Loading…</p></>;

  const isCustomer = user.role === 'customer' && String(fr.customer?._id) === String(user._id || user.id);
  const isFarmer = user.role === 'farmer' && fr.farmer && String(fr.farmer._id) === String(user._id || user.id);
  const canAccept = user.role === 'farmer' && fr.status === 'open' && user.verification?.status === 'verified';
  const stepIdx = STEPS.indexOf(fr.status);

  return (
    <div className="stack">
      <div className="card stack">
        <div className="row between">
          <h2>{fr.crop} {fr.isOrganic && <span className="badge ok">Organic</span>}</h2>
          {fr.status === 'cancelled' ? <span className="badge bad">Cancelled</span> : <span className="badge">{STEP_LABELS[fr.status]}</span>}
        </div>

        {fr.status !== 'cancelled' && (
          <ol className="tracker">
            {STEPS.map((s, i) => <li key={s} className={i <= stepIdx ? 'done' : ''}>{STEP_LABELS[s]}</li>)}
          </ol>
        )}

        <p>{fr.quantityKg} kg at {money(fr.pricePerKg)}/kg{fr.expectedHarvestDate && ` · needed by ${dateStr(fr.expectedHarvestDate)}`}</p>
        {fr.notes && <p className="muted">Notes: {fr.notes}</p>}
        <p>
          Customer: <strong>{fr.customer?.name}</strong> <VerifiedBadge status={fr.customer?.verification?.status} />
          {fr.farmer && <> · Farmer: <strong>{fr.farmer.name}</strong> <VerifiedBadge status={fr.farmer.verification?.status} /> <Rating avg={fr.farmer.ratingAvg} count={fr.farmer.ratingCount} /></>}
        </p>
        {fr.deliveryAddress && <p className="muted">Deliver to: {fr.deliveryAddress}</p>}
      </div>

      {fr.produceTotal != null ? (
        <div className="card">
          <h3>Payment plan</h3>
          <table className="summary">
            <tbody>
              <tr><td>Produce value</td><td>{money(fr.produceTotal)}</td></tr>
              <tr><td>Advance now ({fr.advancePercent}%) {fr.payments?.some((p) => p.type === 'advance') && '✓ paid'}</td><td>{money(fr.advanceAmount)}</td></tr>
              <tr><td>Delivery{fr.distanceKm != null ? ` (${fr.distanceKm} km)` : ''}, paid with balance</td><td>{money(fr.deliveryFee)}</td></tr>
              <tr className="total"><td>Balance on harvest {fr.payments?.some((p) => p.type === 'balance') && '✓ paid'}</td><td>{money(fr.balanceAmount)}</td></tr>
            </tbody>
          </table>
          <p className="muted">Payments are simulated in this version.</p>
        </div>
      ) : (
        <div className="card muted">Advance and delivery charges are calculated when a farmer accepts, based on the distance between you.</div>
      )}

      <Alert>{error}</Alert>

      <div className="card stack">
        <h3>Next step</h3>
        {canAccept && <button className="btn" disabled={busy} onClick={() => act('accept', 'Accept this requirement and commit to growing it?')}>Accept requirement</button>}
        {isFarmer && fr.status === 'accepted' && <>
          <p className="muted">Waiting for the customer to pay the advance.</p>
          <button className="btn ghost" disabled={busy} onClick={() => act('withdraw', 'Withdraw? The request goes back to the open board.')}>Withdraw</button>
        </>}
        {isCustomer && fr.status === 'open' && <p className="muted">Waiting for a verified farmer to accept.</p>}
        {isCustomer && fr.status === 'accepted' && <button className="btn" disabled={busy} onClick={() => act('pay-advance')}>Pay advance {money(fr.advanceAmount)}</button>}
        {isCustomer && ['open', 'accepted'].includes(fr.status) && <button className="btn ghost" disabled={busy} onClick={() => act('cancel', 'Cancel this requirement?')}>Cancel requirement</button>}
        {isCustomer && fr.status === 'funded' && <p className="muted">The farmer is growing your crop. Updates appear below.</p>}
        {isFarmer && fr.status === 'funded' && <button className="btn" disabled={busy} onClick={() => act('harvested', 'Mark the crop as harvested and ready for delivery?')}>Mark harvested</button>}
        {isCustomer && fr.status === 'harvested' && <button className="btn" disabled={busy} onClick={() => act('pay-balance')}>Pay balance {money(fr.balanceAmount)}</button>}
        {isFarmer && fr.status === 'harvested' && <p className="muted">Waiting for the customer to pay the balance.</p>}
        {fr.status === 'completed' && <p>✓ Completed on {dateStr(fr.completedAt)}.</p>}
        {isCustomer && fr.status === 'completed' && !fr.reviewed && <ReviewForm kind="funding" refId={fr._id} onDone={load} />}
        {isCustomer && fr.reviewed && <p className="muted">Thanks, you reviewed this farmer.</p>}
      </div>

      {isFarmer && fr.status === 'funded' && (
        <form className="card stack" onSubmit={postUpdate}>
          <h3>Post a progress update</h3>
          <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="Sowing done, first irrigation, pest check…" />
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setPhoto(e.target.files[0] || null)} />
          <button className="btn small" disabled={busy}>Post update</button>
        </form>
      )}

      {(fr.updates?.length > 0 || ['funded', 'harvested', 'completed'].includes(fr.status)) && (
        <div className="card stack">
          <h3>Cultivation progress</h3>
          {!fr.updates?.length && <p className="muted">No updates yet.</p>}
          {[...(fr.updates || [])].reverse().map((u) => (
            <div className="update" key={u._id}>
              <div className="muted">{dateStr(u.at)}</div>
              {u.text && <p>{u.text}</p>}
              {u.imageUrl && <img src={u.imageUrl} alt="Crop progress" />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
