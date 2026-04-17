import React, { useState } from 'react';
import { auth } from '../api';
import { useAuth } from '../context/AuthContext';

export default function Login({ onSwitch }) {
  const { login } = useAuth();
  const [form, setForm] = useState({ phone: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setLoading(true); setError('');
    try {
      const res = await auth.login(form);
      login(res.data.worker, res.data.token);
    } catch (e) {
      setError(e.response?.data?.error || 'Login failed');
    } finally { setLoading(false); }
  };

  const demoLogin = () => setForm({ phone: '9876543210', password: 'demo123' });

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>🛡️</div>
          <h1 style={{ fontSize: 28, fontWeight: 700, color: 'var(--accent)' }}>GigRakshak</h1>
          <p style={{ color: 'var(--text2)', marginTop: 4 }}>Income Protection for Gig Workers</p>
        </div>

        <div className="card card-lg fade-in">
          <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 20 }}>Welcome back</h2>

          <div className="form-group">
            <label className="form-label">Phone Number</label>
            <input className="form-input" placeholder="10-digit mobile number" value={form.phone}
              onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} maxLength={10}
              onKeyDown={e => e.key === 'Enter' && submit()} />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input className="form-input" type="password" placeholder="Your password" value={form.password}
              onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
              onKeyDown={e => e.key === 'Enter' && submit()} />
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          <button className="btn btn-primary btn-lg btn-block" onClick={submit} disabled={loading || !form.phone || !form.password}>
            {loading ? '⏳ Logging in...' : 'Login →'}
          </button>

          <div style={{ margin: '16px 0', textAlign: 'center', position: 'relative' }}>
            <hr className="divider" />
            <span style={{ position: 'absolute', top: -10, left: '50%', transform: 'translateX(-50%)', background: 'var(--card)', padding: '0 12px', fontSize: 12, color: 'var(--text3)' }}>or</span>
          </div>

          <button className="btn btn-ghost btn-block" onClick={demoLogin}>
            🎮 Use Demo Credentials (Arjun Kumar)
          </button>

          <div style={{ textAlign: 'center', marginTop: 20, fontSize: 14, color: 'var(--text2)' }}>
            New worker?{' '}
            <button onClick={onSwitch} style={{ background: 'none', border: 'none', color: 'var(--accent)', cursor: 'pointer', fontWeight: 600 }}>Register here</button>
          </div>
        </div>

        <div style={{ marginTop: 16, padding: 16, background: 'var(--bg2)', borderRadius: 8, border: '1px solid var(--border)' }}>
          <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 8, fontWeight: 600 }}>DEMO CREDENTIALS</div>
          <div style={{ fontFamily: 'DM Mono', fontSize: 13, color: 'var(--accent)' }}>
            Phone: 9876543210<br />
            Password: demo123
          </div>
        </div>

        <p style={{ textAlign: 'center', marginTop: 16, fontSize: 12, color: 'var(--text3)' }}>
          Team TrailBytes · DEVTrails 2026
        </p>
      </div>
    </div>
  );
}
