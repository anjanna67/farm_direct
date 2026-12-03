import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { Alert, LocationButton, VerifiedBadge } from '../components/ui.jsx';

export default function Profile() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({
    name: user.name || '',
    phone: user.phone || '',
    address: user.address || '',
    lat: user.location?.lat ?? '',
    lng: user.location?.lng ?? '',
  });
  const [ver, setVer] = useState({ idType: user.verification?.idType || (user.role === 'farmer' ? 'Pattadar passbook' : 'Aadhaar'), idNumber: '' });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setMsg('');
    setError('');
    try {
      const location = form.lat !== '' && form.lng !== '' ? { lat: form.lat, lng: form.lng } : undefined;
      const { user: u } = await api.put('/auth/me', { name: form.name, phone: form.phone, address: form.address, location });
      setUser(u);
      setMsg('Profile saved');
    } catch (err) {
      setError(err.message);
    }
  };

  const submitVerification = async (e) => {
    e.preventDefault();
    setMsg('');
    setError('');
    try {
      const { user: u } = await api.post('/auth/verification', ver);
      setUser(u);
      setVer({ ...ver, idNumber: '' });
      setMsg('Submitted. An admin will review it shortly.');
    } catch (err) {
      setError(err.message);
    }
  };

  const status = user.verification?.status;
  const submitted = !!user.verification?.idNumber;
  const idOptions = user.role === 'farmer' ? ['Pattadar passbook', 'Land record (ROR-1B)', 'FPO membership', 'Aadhaar'] : ['Aadhaar', 'Voter ID', 'Driving licence', 'PAN'];

  return (
    <div className="split">
      <form className="card stack" onSubmit={save}>
        <h2>Profile</h2>
        <label>Name<input value={form.name} onChange={set('name')} required /></label>
        <label>Phone<input value={form.phone} onChange={set('phone')} /></label>
        <label>{user.role === 'farmer' ? 'Farm address' : 'Delivery address'}<textarea rows={2} value={form.address} onChange={set('address')} /></label>
        <fieldset>
          <legend>Location (for delivery pricing)</legend>
          <LocationButton onFound={({ lat, lng }) => setForm((f) => ({ ...f, lat, lng }))} />
          <div className="row">
            <label>Latitude<input type="number" step="any" value={form.lat} onChange={set('lat')} /></label>
            <label>Longitude<input type="number" step="any" value={form.lng} onChange={set('lng')} /></label>
          </div>
        </fieldset>
        <button className="btn">Save profile</button>
      </form>

      <form className="card stack" onSubmit={submitVerification}>
        <h2>Verification <VerifiedBadge status={status} /></h2>
        {status === 'verified' && <p>Your identity has been verified. Other users see a verified badge next to your name.</p>}
        {status === 'rejected' && <Alert>Your last submission was rejected{user.verification?.note ? `: ${user.verification.note}` : '.'} You can submit again.</Alert>}
        {status === 'pending' && submitted && <Alert kind="info">Submitted ({user.verification.idType}). Waiting for admin review.</Alert>}
        {user.role === 'farmer' && status !== 'verified' && <p className="muted">Farmers must be verified before listing products or accepting funded-farming requests.</p>}
        {status !== 'verified' && (
          <>
            <label>ID type
              <select value={ver.idType} onChange={(e) => setVer({ ...ver, idType: e.target.value })}>
                {idOptions.map((o) => <option key={o}>{o}</option>)}
              </select>
            </label>
            <label>ID number<input required value={ver.idNumber} onChange={(e) => setVer({ ...ver, idNumber: e.target.value })} /></label>
            <button className="btn">{submitted ? 'Re-submit for verification' : 'Submit for verification'}</button>
          </>
        )}
        <Alert kind="info">{msg}</Alert>
        <Alert>{error}</Alert>
      </form>
    </div>
  );
}
