import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { Alert, LocationButton } from '../components/ui.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ role: 'customer', name: '', email: '', password: '', phone: '', address: '' });
  const [location, setLocation] = useState({ lat: '', lng: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const hasLoc = location.lat !== '' && location.lng !== '';
      await register({ ...form, location: hasLoc ? location : undefined });
      navigate('/profile');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card narrow stack" onSubmit={submit}>
      <h2>Create your account</h2>
      <div className="seg">
        {['customer', 'farmer'].map((r) => (
          <button type="button" key={r} className={form.role === r ? 'active' : ''} onClick={() => setForm({ ...form, role: r })}>
            I am a {r}
          </button>
        ))}
      </div>
      <label>Full name<input required value={form.name} onChange={set('name')} /></label>
      <label>Email<input type="email" required value={form.email} onChange={set('email')} /></label>
      <label>Password (min 6 characters)<input type="password" required minLength={6} value={form.password} onChange={set('password')} /></label>
      <label>Phone<input value={form.phone} onChange={set('phone')} /></label>
      <label>{form.role === 'farmer' ? 'Farm address' : 'Delivery address'}<textarea rows={2} value={form.address} onChange={set('address')} /></label>
      <fieldset>
        <legend>Location (used to calculate delivery charges)</legend>
        <LocationButton onFound={setLocation} />
        <div className="row">
          <label>Latitude<input type="number" step="any" value={location.lat} onChange={(e) => setLocation({ ...location, lat: e.target.value })} /></label>
          <label>Longitude<input type="number" step="any" value={location.lng} onChange={(e) => setLocation({ ...location, lng: e.target.value })} /></label>
        </div>
      </fieldset>
      <Alert>{error}</Alert>
      <button className="btn" disabled={busy}>{busy ? 'Creating…' : 'Sign up'}</button>
      <p className="muted">Already registered? <Link to="/login">Log in</Link></p>
    </form>
  );
}
