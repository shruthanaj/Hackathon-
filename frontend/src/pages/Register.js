import React, { useState } from 'react';
import { auth, policies } from '../api';
import { useAuth } from '../context/AuthContext';

const ZONES = ['Velachery', 'Tambaram', 'Adyar', 'T-Nagar', 'Anna Nagar', 'Porur', 'Guindy', 'Sholinganallur'];
const PLATFORMS = ['Swiggy', 'Zomato', 'Zepto', 'Blinkit', 'Amazon', 'Flipkart'];
const VEHICLES = ['Two-Wheeler', 'Three-Wheeler', 'Bicycle', 'Four-Wheeler'];

export default function Register({ onSwitch }) {
  const { login } = useAuth();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    name: '', phone: '', password: '', platform: 'Swiggy',
    zone: 'Velachery', vehicleType: 'Two-Wheeler',
    avgDailyEarning: 700, yearsActive: 2, upiId: '', email: ''
  });
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const getQuote = async () => {
    setLoading(true); setError('');
    try {
      const res = await policies.getQuoteParams({
        zone: form.zone, platform: form.platform,
        avgDailyEarning: form.avgDailyEarning, yearsActive: form.yearsActive
      });
      setQuote(res.data);
      setStep(2);
    } catch (e) {
      setError(e.response?.data?.error || 'Failed to get quote');
    } finally { setLoading(false); }
  };

  const submit = async () => {
    setLoading(true); setError('');
    try {
      const res = await auth.register(form);
      login(res.data.worker, res.data.token);
    } catch (e) {
      setError(e.response?.data?.error || 'Registration failed');
    } finally { setLoading(false); }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{ width: '100%', maxWidth: 540 }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontSize: 40, marginBottom: 8 }}>🛡️</div>
          <h1 style={{ fontSize: 28, fontWeight: 700, color: 'var(--accent)' }}>GigRakshak</h1>
          <p style={{ color: 'var(--text2)', marginTop: 4 }}>Income protection for delivery partners</p>
        </div>

        {/* Step indicator */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 24, alignItems: 'center' }}>
          {[1,2].map(s => (
            <React.Fragment key={s}>
              <div style={{
                width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 700, fontSize: 14,
                background: step >= s ? 'var(--accent)' : 'var(--bg3)',
                color: step >= s ? '#0a0e1a' : 'var(--text2)'
              }}>{s}</div>
              {s < 2 && <div style={{ flex: 1, height: 2, background: step > s ? 'var(--accent)' : 'var(--border)' }} />}
            </React.Fragment>
          ))}
        </div>

        <div className="card card-lg fade-in">
          {step === 1 && (
            <>
              <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 20 }}>👤 Worker Details</h2>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Full Name *</label>
                  <input className="form-input" placeholder="e.g. Arjun Kumar" value={form.name} onChange={e => set('name', e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone Number *</label>
                  <input className="form-input" placeholder="10-digit mobile" value={form.phone} onChange={e => set('phone', e.target.value)} maxLength={10} />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Password *</label>
                <input className="form-input" type="password" placeholder="Create a password" value={form.password} onChange={e => set('password', e.target.value)} />
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Platform *</label>
                  <select className="form-select" value={form.platform} onChange={e => set('platform', e.target.value)}>
                    {PLATFORMS.map(p => <option key={p}>{p}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Operating Zone *</label>
                  <select className="form-select" value={form.zone} onChange={e => set('zone', e.target.value)}>
                    {ZONES.map(z => <option key={z}>{z}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Avg Daily Earning (₹)</label>
                  <input className="form-input" type="number" placeholder="700" value={form.avgDailyEarning} onChange={e => set('avgDailyEarning', e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Years on Platform</label>
                  <input className="form-input" type="number" placeholder="2" value={form.yearsActive} onChange={e => set('yearsActive', e.target.value)} min={0} max={20} />
                </div>
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Vehicle Type</label>
                  <select className="form-select" value={form.vehicleType} onChange={e => set('vehicleType', e.target.value)}>
                    {VEHICLES.map(v => <option key={v}>{v}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">UPI ID</label>
                  <input className="form-input" placeholder={`${form.phone}@upi`} value={form.upiId} onChange={e => set('upiId', e.target.value)} />
                </div>
              </div>

              {error && <div className="alert alert-error">{error}</div>}

              <button className="btn btn-primary btn-lg btn-block" onClick={getQuote} disabled={loading || !form.name || !form.phone || !form.password}>
                {loading ? '⏳ Calculating...' : 'Get My Premium Quote →'}
              </button>
            </>
          )}

          {step === 2 && quote && (
            <>
              <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>📋 Your Insurance Quote</h2>
              <p style={{ color: 'var(--text2)', fontSize: 14, marginBottom: 20 }}>AI-priced based on your zone risk & experience</p>

              {/* Premium card */}
              <div style={{ background: 'linear-gradient(135deg, rgba(0,212,170,0.1), rgba(99,102,241,0.1))', border: '1px solid var(--accent)', borderRadius: 12, padding: 20, marginBottom: 20, textAlign: 'center' }}>
                <div style={{ fontSize: 48, fontWeight: 700, color: 'var(--accent)', fontFamily: 'DM Mono' }}>₹{quote.total}</div>
                <div style={{ color: 'var(--text2)', marginTop: 4 }}>per week</div>
                <div style={{ marginTop: 12, fontSize: 14, color: 'var(--text)' }}>
                  Coverage: up to <strong style={{ color: 'var(--accent)' }}>₹{quote.maxWeeklyCoverage}</strong> / week
                </div>
              </div>

              {/* Breakdown */}
              <div className="card" style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Premium Breakdown</div>
                {[
                  ['Base Premium', quote.breakdown.basePremium],
                  [`Zone Risk Adj (${form.zone})`, quote.breakdown.zoneRiskAdj],
                  [`Platform Adj (${form.platform})`, quote.breakdown.platformAdj],
                  [`Experience Discount (${form.yearsActive} yrs)`, quote.breakdown.experienceDiscount],
                  ['GST (18%)', quote.breakdown.gst],
                ].map(([label, val]) => (
                  <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: 14, borderBottom: '1px solid var(--border)' }}>
                    <span style={{ color: 'var(--text2)' }}>{label}</span>
                    <span style={{ fontFamily: 'DM Mono', color: val < 0 ? 'var(--green)' : 'var(--text)', fontWeight: 500 }}>
                      {val < 0 ? '-' : '+'}₹{Math.abs(val)}
                    </span>
                  </div>
                ))}
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0 0', fontSize: 16, fontWeight: 700 }}>
                  <span>Total</span>
                  <span style={{ color: 'var(--accent)', fontFamily: 'DM Mono' }}>₹{quote.total}</span>
                </div>
              </div>

              {/* Triggers */}
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)', marginBottom: 10, textTransform: 'uppercase' }}>Parametric Triggers Covered</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {quote.triggers.map(t => (
                    <div key={t.id} style={{ background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 12px', fontSize: 13 }}>
                      {t.label} → <strong style={{ color: 'var(--accent)' }}>₹{t.payoutAmount}</strong>
                    </div>
                  ))}
                </div>
              </div>

              {/* Exclusions */}
              <div className="alert alert-info" style={{ marginBottom: 20 }}>
                <span>⚠️</span>
                <span style={{ fontSize: 13 }}><strong>Exclusions:</strong> War/Terrorism, Pandemic, Nuclear Events, Vehicle Repairs, Health/Life/Accidents</span>
              </div>

              {error && <div className="alert alert-error">{error}</div>}

              <div style={{ display: 'flex', gap: 12 }}>
                <button className="btn btn-ghost" onClick={() => setStep(1)}>← Back</button>
                <button className="btn btn-primary btn-lg" style={{ flex: 1 }} onClick={submit} disabled={loading}>
                  {loading ? '⏳ Creating Account...' : '✅ Register & Activate Policy'}
                </button>
              </div>
            </>
          )}

          <div style={{ textAlign: 'center', marginTop: 20, fontSize: 14, color: 'var(--text2)' }}>
            Already registered?{' '}
            <button onClick={onSwitch} style={{ background: 'none', border: 'none', color: 'var(--accent)', cursor: 'pointer', fontWeight: 600 }}>Login here</button>
          </div>
        </div>

        <p style={{ textAlign: 'center', marginTop: 16, fontSize: 12, color: 'var(--text3)' }}>
          Team TrailBytes · DEVTrails 2026 · Guidewire
        </p>
      </div>
    </div>
  );
}
