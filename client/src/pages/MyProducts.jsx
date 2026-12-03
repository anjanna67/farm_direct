import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { Alert, money } from '../components/ui.jsx';

const EMPTY = { name: '', category: 'grain', isOrganic: false, pricePerKg: '', quantityKg: '', minOrderKg: 1, description: '', harvestDate: '' };

export default function MyProducts() {
  const { user } = useAuth();
  const [list, setList] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const verified = user.verification?.status === 'verified';

  const load = useCallback(() => api.get('/products/mine').then(setList).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const add = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/products', form);
      setForm(EMPTY);
      load();
    } catch (err) {
      setError(err.message);
    }
  };
  const toggle = async (p) => { await api.put('/products/' + p._id, { available: !p.available }).then(load).catch((e) => setError(e.message)); };
  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.name}"?`)) return;
    await api.del('/products/' + p._id).then(load).catch((e) => setError(e.message));
  };

  return (
    <>
      <h1>My products</h1>
      {!verified && (
        <Alert kind="warn">
          Your account is <strong>{user.verification?.status}</strong>. You can list products once an admin verifies you. Submit your ID in <Link to="/profile">Profile</Link>.
        </Alert>
      )}
      <form className="card stack" onSubmit={add}>
        <h3>List a product</h3>
        <div className="row">
          <label className="grow">Name<input required value={form.name} onChange={set('name')} placeholder="e.g. Organic Sona Masuri rice" /></label>
          <label>Category
            <select value={form.category} onChange={set('category')}>
              {['grain', 'vegetable', 'fruit', 'pulse', 'spice', 'other'].map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
        </div>
        <div className="row">
          <label>Price (₹/kg)<input required type="number" min="0" step="any" value={form.pricePerKg} onChange={set('pricePerKg')} /></label>
          <label>Quantity (kg)<input required type="number" min="0" step="any" value={form.quantityKg} onChange={set('quantityKg')} /></label>
          <label>Min order (kg)<input type="number" min="0" step="any" value={form.minOrderKg} onChange={set('minOrderKg')} /></label>
          <label>Harvest date<input type="date" value={form.harvestDate} onChange={set('harvestDate')} /></label>
        </div>
        <label>Description<textarea rows={2} value={form.description} onChange={set('description')} /></label>
        <label className="inline"><input type="checkbox" checked={form.isOrganic} onChange={set('isOrganic')} /> Organically grown</label>
        <Alert>{error}</Alert>
        <button className="btn" disabled={!verified}>Add product</button>
      </form>

      <div className="stack">
        {list.map((p) => (
          <div className="card row between" key={p._id}>
            <div>
              <strong>{p.name}</strong> {p.isOrganic && <span className="badge ok">Organic</span>} {!p.available && <span className="badge warn">Hidden</span>}
              <div className="muted">{money(p.pricePerKg)}/kg · {p.quantityKg} kg left · min {p.minOrderKg} kg</div>
            </div>
            <div className="row">
              <button className="btn ghost small" onClick={() => toggle(p)}>{p.available ? 'Hide' : 'Show'}</button>
              <button className="btn ghost small" onClick={() => remove(p)}>Delete</button>
            </div>
          </div>
        ))}
        {!list.length && <p className="muted">You have not listed anything yet.</p>}
      </div>
    </>
  );
}
