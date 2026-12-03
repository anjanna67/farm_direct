import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { Alert, Rating, VerifiedBadge, money } from '../components/ui.jsx';

export default function Products() {
  const { user } = useAuth();
  const [filters, setFilters] = useState({ q: '', category: '', organic: false, maxPrice: '' });
  const [products, setProducts] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams();
    if (filters.q) params.set('q', filters.q);
    if (filters.category) params.set('category', filters.category);
    if (filters.organic) params.set('organic', 'true');
    if (filters.maxPrice) params.set('maxPrice', filters.maxPrice);
    const t = setTimeout(() => {
      setLoading(true);
      api.get('/products?' + params)
        .then(setProducts)
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false));
    }, 250); // small debounce while typing
    return () => clearTimeout(t);
  }, [filters, user?.id, user?._id]);

  return (
    <>
      <h1>Fresh from the farm, direct to you</h1>
      <div className="filters card">
        <input placeholder="Search rice, tomato, dal…" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
        <select value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}>
          <option value="">All categories</option>
          {['grain', 'vegetable', 'fruit', 'pulse', 'spice', 'other'].map((c) => <option key={c}>{c}</option>)}
        </select>
        <input type="number" min="0" placeholder="Max ₹/kg" value={filters.maxPrice} onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })} />
        <label className="inline"><input type="checkbox" checked={filters.organic} onChange={(e) => setFilters({ ...filters, organic: e.target.checked })} /> Organic only</label>
      </div>

      <Alert>{error}</Alert>
      {loading && <p className="muted">Loading…</p>}
      {!loading && !products.length && <p className="muted">No products match. Try different filters.</p>}

      <div className="grid">
        {products.map((p) => (
          <Link to={`/products/${p._id}`} className="card product" key={p._id}>
            <div className="row between">
              <h3>{p.name}</h3>
              {p.isOrganic && <span className="badge ok">Organic</span>}
            </div>
            <p className="price">{money(p.pricePerKg)}<small> / kg</small></p>
            <p className="muted">{p.quantityKg} kg available · min {p.minOrderKg} kg</p>
            <p>
              {p.farmer?.name} <VerifiedBadge status={p.farmer?.verification?.status} />
            </p>
            <p><Rating avg={p.farmer?.ratingAvg} count={p.farmer?.ratingCount} /></p>
            {p.deliveryEstimate?.distanceKm != null && (
              <p className="muted">≈ {p.deliveryEstimate.distanceKm} km away · delivery {money(p.deliveryEstimate.deliveryFee)}</p>
            )}
          </Link>
        ))}
      </div>
    </>
  );
}
