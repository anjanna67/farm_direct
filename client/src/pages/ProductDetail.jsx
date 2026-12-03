import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { Alert, Rating, VerifiedBadge, dateStr, money } from '../components/ui.jsx';

export default function ProductDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [qty, setQty] = useState('');
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/products/' + id)
      .then((p) => {
        setProduct(p);
        setQty(String(p.minOrderKg || 1));
        return api.get('/reviews/farmer/' + p.farmer._id);
      })
      .then(setReviews)
      .catch((e) => setError(e.message));
  }, [id, user?._id, user?.id]);

  // Live price preview (server calculates the delivery fee from the distance)
  useEffect(() => {
    setQuote(null);
    if (user?.role !== 'customer' || !(Number(qty) > 0)) return;
    const t = setTimeout(() => {
      api.get(`/orders/quote?productId=${id}&quantityKg=${qty}`).then(setQuote).catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [qty, id, user]);

  const order = async () => {
    setBusy(true);
    setError('');
    try {
      await api.post('/orders', { productId: id, quantityKg: Number(qty) });
      navigate('/orders');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!product) return <><Alert>{error}</Alert><p className="muted">Loading…</p></>;
  const noLocation = user?.role === 'customer' && user.location?.lat == null;

  return (
    <div className="split">
      <div className="card stack">
        <div className="row between">
          <h2>{product.name}</h2>
          {product.isOrganic && <span className="badge ok">Organic</span>}
        </div>
        <p className="price big">{money(product.pricePerKg)}<small> / kg</small></p>
        <p>{product.description || 'No description provided.'}</p>
        <p className="muted">{product.quantityKg} kg available · minimum order {product.minOrderKg} kg · category: {product.category}{product.harvestDate ? ` · harvested ${dateStr(product.harvestDate)}` : ''}</p>
        <hr />
        <h3>Farmer</h3>
        <p>{product.farmer.name} <VerifiedBadge status={product.farmer.verification?.status} /></p>
        <p className="muted">{product.farmer.address}</p>
        <p><Rating avg={product.farmer.ratingAvg} count={product.farmer.ratingCount} /></p>
        {reviews.length > 0 && (
          <div className="stack">
            <h4>Customer reviews</h4>
            {reviews.slice(0, 5).map((r) => (
              <div key={r._id} className="review">
                <strong>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</strong> <span className="muted">{r.customer?.name} · {dateStr(r.createdAt)}</span>
                {r.comment && <p>{r.comment}</p>}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card stack">
        <h3>Order</h3>
        {!user && <p><Link to="/login">Log in</Link> as a customer to order. Bulk orders are welcome.</p>}
        {user && user.role !== 'customer' && <p className="muted">Only customer accounts can place orders.</p>}
        {user?.role === 'customer' && (
          <>
            {noLocation && <Alert kind="warn">Add your location in <Link to="/profile">Profile</Link> so delivery is priced by distance. A base fee is used until then.</Alert>}
            <label>Quantity (kg)<input type="number" min={product.minOrderKg || 1} max={product.quantityKg} step="any" value={qty} onChange={(e) => setQty(e.target.value)} /></label>
            {quote && (
              <table className="summary">
                <tbody>
                  <tr><td>Items ({qty} kg)</td><td>{money(quote.itemsTotal)}</td></tr>
                  <tr><td>Delivery{quote.distanceKm != null ? ` (${quote.distanceKm} km)` : ''}</td><td>{money(quote.deliveryFee)}</td></tr>
                  <tr className="total"><td>Total</td><td>{money(quote.total)}</td></tr>
                </tbody>
              </table>
            )}
            <Alert>{error}</Alert>
            <button className="btn" onClick={order} disabled={busy || !(Number(qty) > 0)}>{busy ? 'Placing…' : 'Place order'}</button>
            <p className="muted">Payment is simulated in this version.</p>
          </>
        )}
      </div>
    </div>
  );
}
