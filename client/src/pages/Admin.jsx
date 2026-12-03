import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Alert, dateStr } from '../components/ui.jsx';

export default function Admin() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const load = useCallback(() => api.get('/admin/users?status=pending').then(setUsers).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  const decide = async (u, status) => {
    let note;
    if (status === 'rejected') {
      note = window.prompt('Reason for rejection (shown to the user):') ?? undefined;
      if (note === undefined) return;
    }
    setError('');
    try {
      await api.patch(`/admin/users/${u._id}/verification`, { status, note });
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <h1>Pending verifications</h1>
      <p className="muted">Check the submitted ID against the person's details before approving. This demo does not auto-validate ID numbers.</p>
      <Alert>{error}</Alert>
      {!users.length && <p className="muted">Nothing waiting for review.</p>}
      <div className="stack">
        {users.map((u) => (
          <div className="card row between" key={u._id}>
            <div>
              <strong>{u.name}</strong> <span className="badge">{u.role}</span>
              <div className="muted">{u.email} · {u.phone || 'no phone'}</div>
              <div>{u.verification.idType}: <strong>{u.verification.idNumber}</strong></div>
              <div className="muted">{u.address || 'No address'} · submitted {dateStr(u.verification.submittedAt)}</div>
            </div>
            <div className="row">
              <button className="btn small" onClick={() => decide(u, 'verified')}>Approve</button>
              <button className="btn ghost small" onClick={() => decide(u, 'rejected')}>Reject</button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
