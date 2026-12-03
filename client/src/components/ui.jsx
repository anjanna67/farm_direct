import { useState } from 'react';
import { api } from '../api.js';

export const money = (n) => (n == null ? '—' : '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 }));
export const dateStr = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

export function Rating({ avg, count }) {
  if (!count) return <span className="muted">No ratings yet</span>;
  return (
    <span title={`${avg} out of 5`}>
      ★ {avg} <span className="muted">({count})</span>
    </span>
  );
}

export function VerifiedBadge({ status }) {
  if (status === 'verified') return <span className="badge ok">✓ Verified</span>;
  return <span className="badge warn">Unverified</span>;
}

export function Alert({ kind = 'error', children }) {
  if (!children) return null;
  return <div className={`alert ${kind}`}>{children}</div>;
}

// Star + comment form shown after an order is delivered / a funded request completes
export function ReviewForm({ kind, refId, onDone }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.post('/reviews', { kind, refId, rating, comment });
      onDone?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="review-form" onSubmit={submit}>
      <strong>Rate this farmer</strong>
      <div className="stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <button type="button" key={n} className={n <= rating ? 'star on' : 'star'} onClick={() => setRating(n)} aria-label={`${n} stars`}>
            ★
          </button>
        ))}
      </div>
      <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Quality, freshness, communication… (optional)" />
      <Alert>{error}</Alert>
      <button className="btn small" disabled={busy}>Submit review</button>
    </form>
  );
}

// "Use my current location" button for forms
export function LocationButton({ onFound }) {
  const [msg, setMsg] = useState('');
  const click = () => {
    if (!navigator.geolocation) return setMsg('Location is not supported in this browser');
    setMsg('Locating…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onFound({ lat: +pos.coords.latitude.toFixed(5), lng: +pos.coords.longitude.toFixed(5) });
        setMsg('Location saved ✓');
      },
      () => setMsg('Could not get location. You can type latitude and longitude instead.'),
      { timeout: 10000 }
    );
  };
  return (
    <div>
      <button type="button" className="btn ghost small" onClick={click}>📍 Use my current location</button>
      {msg && <span className="muted"> {msg}</span>}
    </div>
  );
}
