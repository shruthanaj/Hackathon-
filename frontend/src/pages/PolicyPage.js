import React, { useState, useEffect } from 'react';
import { policies } from '../api';
import { useAuth } from '../context/AuthContext';

const DISRUPTION_INFO = {
  HEAVY_RAIN:   { icon: '🌧️', label: 'Heavy Rainfall', threshold: '≥ 64.5 mm/hr', pct: 80 },
  EXTREME_HEAT: { icon: '🌡️', label: 'Extreme Heat', threshold: '≥ 42°C', pct: 60 },
  HIGH_AQI:     { icon: '😷', label: 'Severe Air Pollution', threshold: '≥ 300 AQI', pct: 50 },
  FLOOD_ALERT:  { icon: '🌊', label: 'Flood Alert', threshold: 'Official Alert', pct: 100 },
  CURFEW:       { icon: '🚫', label: 'Curfew / Strike', threshold: 'Official Alert', pct: 100 },
  CYCLONE:      { icon: '🌀', label: 'Cyclone Warning', threshold: 'IMD Alert', pct: 100 },
};

export default function PolicyPage() {
  const { worker } = useAuth();
  const [myPolicies, setMyPolicies] = useState([]);
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activating, setActivating] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [pRes, qRes] = await Promise.all([
        policies.getMy(),
        policies.getQuote()
      ]);
      setMyPolicies(pRes.data);
      setQuote(qRes.data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const activate = async () => {
    setActivating(true); setMessage('');
    try {
      await policies.activate();
      setMessage('✅ Policy activated! Premium collected via UPI.');
      fetchData();
    } catch (e) {
      setMessage('❌ ' + (e.response?.data?.error || 'Failed'));
    } finally { setActivating(false); }
  };

  const renew = async (id) => {
    setActivating(true); setMessage('');
    try {
      await policies.renew(id);
      setMessage('✅ Policy renewed for another week!');
      fetchData();
    } catch (e) {
      setMessage('❌ ' + (e.response?.data?.error || 'Renewal failed'));
    } finally { setActivating(false); }
  };

  const activePolicy = myPolicies.find(p => p.status === 'active');
  const hasActive = !!activePolicy;

  return (
    <div className="page fade-in">
      <h1 className="section-title">Policy Management</h1>
      <p className="section-sub">Weekly parametric income protection · AI-priced per zone</p>

      {message && (
        <div className={`alert ${message.startsWith('✅') ? 'alert-success' : 'alert-error'}`}>{message}</div>
      )}

      {loading ? (
        <div className="loader"><div className="spinner" />Loading policy data...</div>
      ) : (
        <>
          <div className="grid-2" style={{ marginBottom: 20 }}>
            {/* Current policy */}
            <div className="card" style={{ borderColor: hasActive ? 'var(--green)' : 'var(--border)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <span style={{ fontSize: 16, fontWeight: 700 }}>Your Policy</span>
                {hasActive ? <span className="badge badge-green">✓ Active</span> : <span className="badge badge-red">✗ Inactive</span>}
              </div>

              {hasActive ? (
                <>
                  {[
                    ['Policy ID', activePolicy.id.substring(0, 12) + '...'],
                    ['Zone', activePolicy.zone],
                    ['Platform', activePolicy.platform],
                    ['Weekly Premium', `₹${activePolicy.weeklyPremium}`],
                    ['Coverage / Event', `₹${activePolicy.coverageAmount}`],
                    ['Max Weekly Coverage', `₹${activePolicy.coverageAmount * 3}`],
                    ['Valid Until', new Date(activePolicy.endDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })],
                  ].map(([k, v]) => (
                    <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderTop: '1px solid var(--border)', fontSize: 14 }}>
                      <span style={{ color: 'var(--text2)' }}>{k}</span>
                      <span style={{ fontWeight: 500, fontFamily: 'DM Mono', fontSize: 13 }}>{v}</span>
                    </div>
                  ))}

                  <div style={{ marginTop: 16 }}>
                    <div style={{ fontSize: 12, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Standard Exclusions</div>
                    {activePolicy.exclusions.map(ex => (
                      <div key={ex} style={{ fontSize: 13, color: 'var(--red)', padding: '3px 0' }}>✗ {ex}</div>
                    ))}
                  </div>

                  <button className="btn btn-ghost btn-block" style={{ marginTop: 16 }} onClick={() => renew(activePolicy.id)} disabled={activating}>
                    🔄 Renew for Another Week
                  </button>
                </>
              ) : (
                <div>
                  <p style={{ color: 'var(--text2)', fontSize: 14, marginBottom: 20 }}>
                    Activate your weekly policy to get protected against income loss from weather, pollution, and social disruptions.
                  </p>
                  {quote && (
                    <div style={{ background: 'rgba(0,212,170,0.08)', border: '1px solid var(--accent)', borderRadius: 8, padding: 16, marginBottom: 16, textAlign: 'center' }}>
                      <div style={{ fontSize: 36, fontWeight: 700, color: 'var(--accent)', fontFamily: 'DM Mono' }}>₹{quote.total}</div>
                      <div style={{ color: 'var(--text2)', fontSize: 13 }}>per week · covers up to ₹{quote.maxWeeklyCoverage}</div>
                    </div>
                  )}
                  <button className="btn btn-primary btn-lg btn-block" onClick={activate} disabled={activating}>
                    {activating ? '⏳ Activating...' : '🛡️ Activate Policy Now'}
                  </button>
                </div>
              )}
            </div>

            {/* Premium breakdown */}
            {quote && (
              <div className="card">
                <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>💡 AI Premium Calculator</div>
                <p style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 16 }}>
                    A logistic ML risk model prices your premium using hyper-local disruption features for {worker?.zone} zone.
                </p>
                {[
                  ['Base Premium (All India)', `+₹${quote.breakdown.basePremium}`],
                  [`Zone Risk Adj (${worker?.zone})`, `+₹${quote.breakdown.zoneRiskAdj}`],
                  [`Platform Adj (${worker?.platform})`, `${quote.breakdown.platformAdj >= 0 ? '+' : ''}₹${quote.breakdown.platformAdj}`],
                  [`Experience Discount (${worker?.yearsActive} yrs)`, `₹${quote.breakdown.experienceDiscount}`],
                  ['GST (18%)', `+₹${quote.breakdown.gst}`],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid var(--border)', fontSize: 14 }}>
                    <span style={{ color: 'var(--text2)' }}>{k}</span>
                    <span style={{ fontFamily: 'DM Mono', color: v.includes('-') ? 'var(--green)' : 'var(--text)' }}>{v}</span>
                  </div>
                ))}
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0 0', fontSize: 18, fontWeight: 700, borderTop: '2px solid var(--accent)', marginTop: 4 }}>
                  <span>Total Weekly</span>
                  <span style={{ color: 'var(--accent)', fontFamily: 'DM Mono' }}>₹{quote.total}</span>
                </div>
              </div>
            )}
          </div>

          {/* Parametric triggers */}
          <div className="card">
            <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>⚡ Parametric Triggers & Payouts</div>
            <p style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 20 }}>
              Claims are auto-filed when these thresholds are crossed — no forms, no calls.
            </p>
            <div className="grid-3">
              {Object.entries(DISRUPTION_INFO).map(([key, info]) => {
                const payout = quote ? Math.round(quote.coverageAmount * info.pct / 100) : '—';
                return (
                  <div key={key} style={{ background: 'var(--bg2)', borderRadius: 10, padding: 16, border: '1px solid var(--border)' }}>
                    <div style={{ fontSize: 28, marginBottom: 8 }}>{info.icon}</div>
                    <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>{info.label}</div>
                    <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 10 }}>Threshold: {info.threshold}</div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 12, color: 'var(--text3)' }}>{info.pct}% payout</span>
                      <span style={{ fontFamily: 'DM Mono', fontWeight: 700, color: 'var(--accent)', fontSize: 16 }}>₹{payout}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Policy history */}
          {myPolicies.length > 0 && (
            <div className="card" style={{ marginTop: 20 }}>
              <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 14 }}>📜 Policy History</div>
              <table className="table">
                <thead>
                  <tr><th>Period</th><th>Zone</th><th>Premium</th><th>Coverage</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {myPolicies.map(p => (
                    <tr key={p.id}>
                      <td style={{ fontFamily: 'DM Mono', fontSize: 12 }}>
                        {new Date(p.startDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} —{' '}
                        {new Date(p.endDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' })}
                      </td>
                      <td>{p.zone}</td>
                      <td style={{ fontFamily: 'DM Mono' }}>₹{p.weeklyPremium}/wk</td>
                      <td style={{ fontFamily: 'DM Mono' }}>₹{p.coverageAmount}/event</td>
                      <td>
                        <span className={`badge ${p.status === 'active' ? 'badge-green' : 'badge-blue'}`}>
                          {p.status === 'active' ? '✓ Active' : 'Expired'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
