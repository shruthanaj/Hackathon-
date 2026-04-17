import React, { useState, useEffect } from 'react';
import { policies, disruptions } from '../api';
import { useAuth } from '../context/AuthContext';

export default function Dashboard({ onNavigate }) {
  const { worker } = useAuth();
  const [weather, setWeather] = useState(null);
  const [policy, setPolicy] = useState(null);
  const [loadingWeather, setLoadingWeather] = useState(true);
  const [loadingPolicy, setLoadingPolicy] = useState(true);
  const [activating, setActivating] = useState(false);
  const [message, setMessage] = useState('');
  const [simulating, setSimulating] = useState(false);

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    setLoadingWeather(true); setLoadingPolicy(true);
    try {
      const [wRes, pRes] = await Promise.all([
        disruptions.monitor(),
        policies.getMy()
      ]);
      setWeather(wRes.data);
      const active = pRes.data.find(p => p.status === 'active');
      setPolicy(active || pRes.data[0] || null);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingWeather(false); setLoadingPolicy(false);
    }
  };

  const activatePolicy = async () => {
    setActivating(true); setMessage('');
    try {
      const res = await policies.activate();
      setPolicy(res.data.policy);
      setMessage('✅ Policy activated! Weekly premium collected via UPI.');
      fetchAll();
    } catch (e) {
      setMessage('❌ ' + (e.response?.data?.error || 'Activation failed'));
    } finally { setActivating(false); }
  };

  const simulateDisruption = async (type) => {
    setSimulating(true);
    try {
      const res = await disruptions.simulate(type);
      setWeather(res.data);
      setMessage(`🌧️ Simulated: ${type.replace('_', ' ')} — CDS updated`);
    } catch (e) { console.error(e); }
    finally { setSimulating(false); }
  };

  const cdsColor = (cds) => cds >= 0.7 ? 'var(--red)' : cds >= 0.4 ? 'var(--yellow)' : 'var(--green)';

  return (
    <div className="page fade-in">
      {/* Worker header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 700 }}>Good {new Date().getHours() < 12 ? 'morning' : 'afternoon'}, {worker?.name?.split(' ')[0]} 👋</h1>
          <p style={{ color: 'var(--text2)', marginTop: 4 }}>{worker?.platform} delivery partner · {worker?.zone} zone</p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="badge badge-accent">Risk Score: {worker?.riskScore}</div>
        </div>
      </div>

      {message && <div className={`alert ${message.startsWith('✅') ? 'alert-success' : message.startsWith('❌') ? 'alert-error' : 'alert-info'}`}>{message}</div>}

      {/* CDS Monitor */}
      <div className="card" style={{ marginBottom: 20, border: `1px solid ${weather ? cdsColor(weather.cds) : 'var(--border)'}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text2)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Composite Disruption Score</div>
            <div style={{ fontSize: 12, color: 'var(--text3)', marginTop: 2 }}>{worker?.zone} zone · Real-time</div>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={fetchAll} disabled={loadingWeather}>↻ Refresh</button>
        </div>

        {loadingWeather ? (
          <div className="loader"><div className="spinner" />Fetching weather data...</div>
        ) : weather ? (
          <>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 12 }}>
              <div style={{ fontSize: 56, fontWeight: 700, fontFamily: 'DM Mono', color: cdsColor(weather.cds) }}>
                {weather.cds}
              </div>
              <div>
                <div style={{ fontSize: 16, fontWeight: 600, color: cdsColor(weather.cds) }}>{weather.cdsLabel}</div>
                <div style={{ fontSize: 12, color: 'var(--text2)' }}>out of 1.0</div>
              </div>
            </div>

            <div className="cds-bar">
              <div className="cds-fill" style={{ width: `${weather.cds * 100}%`, background: cdsColor(weather.cds) }} />
            </div>

            <div className="grid-4" style={{ marginTop: 16 }}>
              {[
                { label: 'Rainfall', value: `${weather.weather.rainfall_mmhr} mm/hr`, warn: weather.weather.rainfall_mmhr >= 64.5 },
                { label: 'AQI', value: weather.weather.aqi, warn: weather.weather.aqi >= 300 },
                { label: 'Temp', value: `${weather.weather.temperature_c}°C`, warn: weather.weather.temperature_c >= 42 },
                { label: 'Flood Alert', value: weather.weather.flood_alert ? 'YES' : 'No', warn: weather.weather.flood_alert },
              ].map(({ label, value, warn }) => (
                <div key={label} style={{ background: 'var(--bg2)', borderRadius: 8, padding: '10px 14px', border: `1px solid ${warn ? 'var(--red)' : 'var(--border)'}` }}>
                  <div style={{ fontSize: 11, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</div>
                  <div style={{ fontSize: 16, fontWeight: 700, marginTop: 4, fontFamily: 'DM Mono', color: warn ? 'var(--red)' : 'var(--text)' }}>{value}</div>
                </div>
              ))}
            </div>

            {weather.triggeredEvents?.length > 0 && (
              <div className="alert alert-warning" style={{ marginTop: 16 }}>
                ⚡ {weather.triggeredEvents.length} parametric trigger(s) active!{' '}
                {weather.hasActivePolicy && (
                  <button className="btn btn-sm" style={{ background: 'var(--yellow)', color: '#000', marginLeft: 8 }} onClick={() => onNavigate('claims')}>
                    File Claim Now →
                  </button>
                )}
              </div>
            )}
          </>
        ) : null}
      </div>

      <div className="grid-2">
        {/* Policy card */}
        <div className="card">
          <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>📋 Active Policy</div>
          {loadingPolicy ? (
            <div className="loader"><div className="spinner" /></div>
          ) : policy && policy.status === 'active' ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                <span style={{ color: 'var(--text2)', fontSize: 14 }}>Status</span>
                <span className="badge badge-green">✓ Active</span>
              </div>
              {[
                ['Weekly Premium', `₹${policy.weeklyPremium}`],
                ['Coverage / Event', `₹${policy.coverageAmount}`],
                ['Max Weekly', `₹${policy.coverageAmount * 3}`],
                ['Zone', policy.zone],
                ['Expires', new Date(policy.endDate).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' })],
              ].map(([k, v]) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderTop: '1px solid var(--border)', fontSize: 14 }}>
                  <span style={{ color: 'var(--text2)' }}>{k}</span>
                  <span style={{ fontWeight: 600, fontFamily: 'DM Mono' }}>{v}</span>
                </div>
              ))}
              <div style={{ marginTop: 14 }}>
                <div style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 8, textTransform: 'uppercase' }}>Exclusions</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {policy.exclusions.map(e => (
                    <span key={e} style={{ background: 'rgba(239,68,68,0.1)', color: 'var(--red)', fontSize: 11, padding: '3px 8px', borderRadius: 12, border: '1px solid rgba(239,68,68,0.2)' }}>✗ {e}</span>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div>
              <p style={{ color: 'var(--text2)', fontSize: 14, marginBottom: 16 }}>No active policy. Protect your income today.</p>
              <button className="btn btn-primary btn-block" onClick={activatePolicy} disabled={activating}>
                {activating ? '⏳ Activating...' : '🛡️ Activate Weekly Policy'}
              </button>
            </div>
          )}
        </div>

        {/* Simulate disruptions */}
        <div className="card">
          <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>⚡ Simulate Disruption</div>
          <p style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 16 }}>Demo: trigger a parametric event to see the CDS update</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[
              { type: 'HEAVY_RAIN', icon: '🌧️', label: 'Heavy Rainfall (92mm/hr)' },
              { type: 'EXTREME_HEAT', icon: '🌡️', label: 'Extreme Heat (44°C)' },
              { type: 'HIGH_AQI', icon: '😷', label: 'Severe AQI (340)' },
              { type: 'FLOOD_ALERT', icon: '🌊', label: 'Flood Alert' },
              { type: 'CURFEW', icon: '🚫', label: 'Curfew / Strike' },
            ].map(({ type, icon, label }) => (
              <button key={type} className="btn btn-ghost" style={{ justifyContent: 'flex-start' }} onClick={() => simulateDisruption(type)} disabled={simulating}>
                {icon} {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Quick stats */}
      <div className="grid-3" style={{ marginTop: 20 }}>
        {[
          { label: 'Sessions Logged', value: worker?.sessionCount || 0, icon: '📱' },
          { label: 'ML Risk Score', value: weather?.mlRisk?.riskScore ?? worker?.riskScore ?? '—', icon: '🤖' },
          { label: 'Avg Daily Earning', value: `₹${worker?.avgDailyEarning || 0}`, icon: '💰' },
        ].map(({ label, value, icon }) => (
          <div key={label} className="card" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 28, marginBottom: 8 }}>{icon}</div>
            <div className="stat-value">{value}</div>
            <div className="stat-label">{label}</div>
          </div>
        ))}
      </div>

      {weather?.mlRisk && (
        <div className="card" style={{ marginTop: 20 }}>
          <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 10 }}>🧠 ML Pricing Signal</div>
          <div className="grid-3">
            <div style={{ background: 'var(--bg2)', borderRadius: 8, padding: 12, border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 11, color: 'var(--text3)', textTransform: 'uppercase' }}>Model</div>
              <div style={{ fontWeight: 700, marginTop: 4 }}>{weather.mlRisk.model}</div>
            </div>
            <div style={{ background: 'var(--bg2)', borderRadius: 8, padding: 12, border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 11, color: 'var(--text3)', textTransform: 'uppercase' }}>Weekly Premium (ML)</div>
              <div style={{ fontWeight: 700, marginTop: 4, fontFamily: 'DM Mono' }}>₹{weather.mlRisk.weeklyPremium}</div>
            </div>
            <div style={{ background: 'var(--bg2)', borderRadius: 8, padding: 12, border: '1px solid var(--border)' }}>
              <div style={{ fontSize: 11, color: 'var(--text3)', textTransform: 'uppercase' }}>Confidence</div>
              <div style={{ fontWeight: 700, marginTop: 4, fontFamily: 'DM Mono' }}>{(weather.mlRisk.confidence * 100).toFixed(0)}%</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
