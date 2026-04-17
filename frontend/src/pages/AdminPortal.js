import React, { useState, useEffect } from 'react';
import { adminAuth, adminData } from '../adminApi';

// ─── ADMIN LOGIN ──────────────────────────────────────────────────────────
function AdminLogin({ onLogin }) {
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setLoading(true); setError('');
    try {
      const res = await adminAuth.login(form);
      localStorage.setItem('adminToken', res.data.token);
      onLogin(res.data.admin);
    } catch (e) {
      setError(e.response?.data?.error || 'Login failed');
    } finally { setLoading(false); }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: 420 }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontSize: 40 }}>🔐</div>
          <h1 style={{ color: 'var(--accent3)', marginTop: 8, fontSize: 26 }}>Admin Portal</h1>
          <p style={{ color: 'var(--text2)', fontSize: 14 }}>GigRakshak Insurer Dashboard</p>
        </div>
        <div className="card card-lg">
          <div className="form-group">
            <label className="form-label">Admin Email</label>
            <input className="form-input" placeholder="admin@gigrakshak.com" value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input className="form-input" type="password" placeholder="Password" value={form.password}
              onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
              onKeyDown={e => e.key === 'Enter' && submit()} />
          </div>
          {error && <div className="alert alert-error">{error}</div>}
          <button className="btn btn-block btn-lg" style={{ background: 'var(--accent3)', color: 'white' }} onClick={submit} disabled={loading}>
            {loading ? '⏳ Logging in...' : 'Login to Admin Portal'}
          </button>
          <div style={{ marginTop: 16, padding: 12, background: 'var(--bg2)', borderRadius: 8 }}>
            <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 4, fontWeight: 600 }}>DEMO CREDENTIALS</div>
            <div style={{ fontFamily: 'DM Mono', fontSize: 13, color: 'var(--accent3)' }}>
              Email: admin@gigrakshak.com<br />Password: admin123
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── ADMIN DASHBOARD ─────────────────────────────────────────────────────
function AdminDashboardMain({ admin, onLogout }) {
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [workers, setWorkers] = useState([]);
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState('');

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [sRes, wRes, cRes] = await Promise.all([
        adminData.getStats(),
        adminData.getWorkers(),
        adminData.getClaims()
      ]);
      setStats(sRes.data);
      setWorkers(wRes.data);
      setClaims(cRes.data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const handleApprove = async (id) => {
    try {
      await adminData.approveClaim(id);
      setActionMsg('✅ Claim approved and payout issued.');
      fetchAll();
    } catch (e) { setActionMsg('❌ ' + (e.response?.data?.error || 'Failed')); }
  };

  const handleReject = async (id) => {
    try {
      await adminData.rejectClaim(id, 'Failed fraud verification');
      setActionMsg('🚫 Claim rejected.');
      fetchAll();
    } catch (e) { setActionMsg('❌ ' + (e.response?.data?.error || 'Failed')); }
  };

  const lossColor = stats ? (stats.lossRatio < 0.6 ? 'var(--green)' : stats.lossRatio < 0.8 ? 'var(--yellow)' : 'var(--red)') : 'var(--text2)';
  const poolColors = { HEALTHY: 'var(--green)', MONITOR: 'var(--yellow)', CRITICAL: 'var(--red)' };

  const statusBadge = (s) => {
    const map = { paid: ['badge-green', '✓ Paid'], under_review: ['badge-yellow', '🔍 Review'], rejected: ['badge-red', '✗ Rejected'], pending: ['badge-blue', '⏳ Pending'] };
    const [cls, label] = map[s] || ['badge-blue', s];
    return <span className={`badge ${cls}`}>{label}</span>;
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      {/* Admin nav */}
      <nav className="nav" style={{ borderBottom: '2px solid var(--accent3)' }}>
        <div className="nav-brand" style={{ color: 'var(--accent3)' }}>🔐 Admin Portal</div>
        <div className="nav-tabs">
          {[
            ['overview', '📊 Overview'],
            ['claims', `⚡ Claims (${claims.filter(c => c.status === 'under_review').length} review)`],
            ['workers', `👥 Workers (${workers.length})`],
          ].map(([id, label]) => (
            <button key={id} className={`nav-tab ${tab === id ? 'active' : ''}`}
              style={tab === id ? { background: 'rgba(99,102,241,0.15)', color: 'var(--accent3)' } : {}}
              onClick={() => setTab(id)}>{label}</button>
          ))}
        </div>
        <div className="nav-user">
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{admin.name}</div>
            <div style={{ fontSize: 11, color: 'var(--accent3)' }}>ADMIN</div>
          </div>
          <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--accent3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: 'white' }}>A</div>
          <button className="btn btn-ghost btn-sm" onClick={onLogout}>Logout</button>
        </div>
      </nav>

      <div className="page fade-in">
        {actionMsg && (
          <div className={`alert ${actionMsg.startsWith('✅') ? 'alert-success' : actionMsg.startsWith('❌') ? 'alert-error' : 'alert-warning'}`} style={{ marginBottom: 16 }}>
            {actionMsg} <button style={{ marginLeft: 12, background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', fontWeight: 700 }} onClick={() => setActionMsg('')}>×</button>
          </div>
        )}

        {loading ? <div className="loader"><div className="spinner" />Loading admin data...</div> : (

          <>
            {/* ── OVERVIEW ── */}
            {tab === 'overview' && stats && (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 }}>
                  <div>
                    <h1 className="section-title" style={{ marginBottom: 4 }}>Insurer Dashboard</h1>
                    <p className="section-sub">Real-time pool health · Loss ratios · Fraud analytics</p>
                  </div>
                  <span className="badge" style={{ fontSize: 14, padding: '6px 16px', background: `${poolColors[stats.poolHealth]}20`, color: poolColors[stats.poolHealth], border: `1px solid ${poolColors[stats.poolHealth]}` }}>
                    Pool: {stats.poolHealth}
                  </span>
                </div>

                {/* Top KPIs */}
                <div className="grid-4" style={{ marginBottom: 20 }}>
                  {[
                    { label: 'Registered Workers', value: stats.totalWorkers, icon: '👥', color: 'var(--accent)' },
                    { label: 'Active Policies', value: stats.activePolicies, icon: '📋', color: 'var(--blue)' },
                    { label: 'Total Claims', value: stats.totalClaims, icon: '📝', color: 'var(--yellow)' },
                    { label: 'Under Review', value: stats.reviewClaims, icon: '🔍', color: 'var(--accent2)' },
                  ].map(({ label, value, icon, color }) => (
                    <div key={label} className="card" style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: 28, marginBottom: 6 }}>{icon}</div>
                      <div style={{ fontSize: 32, fontWeight: 700, color, fontFamily: 'DM Mono' }}>{value}</div>
                      <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</div>
                    </div>
                  ))}
                </div>

                <div className="grid-2" style={{ marginBottom: 20 }}>
                  {/* Financial health */}
                  <div className="card">
                    <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>💰 Financial Health</div>
                    {[
                      ['Premiums Collected', `₹${stats.totalPremiumsCollected}`, 'var(--text)'],
                      ['Payouts Processed', `₹${stats.totalPayoutsProcessed}`, 'var(--red)'],
                      ['Net Position', `₹${stats.netPosition}`, stats.netPosition >= 0 ? 'var(--green)' : 'var(--red)'],
                    ].map(([k, v, c]) => (
                      <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderTop: '1px solid var(--border)' }}>
                        <span style={{ color: 'var(--text2)', fontSize: 14 }}>{k}</span>
                        <span style={{ fontFamily: 'DM Mono', fontWeight: 700, color: c, fontSize: 15 }}>{v}</span>
                      </div>
                    ))}
                    <div style={{ marginTop: 20 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <span style={{ fontSize: 14, fontWeight: 600 }}>Loss Ratio</span>
                        <span style={{ fontFamily: 'DM Mono', fontWeight: 700, color: lossColor, fontSize: 18 }}>{(stats.lossRatio * 100).toFixed(1)}%</span>
                      </div>
                      <div className="cds-bar">
                        <div className="cds-fill" style={{ width: `${Math.min(stats.lossRatio * 100, 100)}%`, background: lossColor }} />
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 6 }}>Target: &lt;60% · Status: {stats.poolHealth}</div>
                    </div>
                  </div>

                  {/* Fraud analytics */}
                  <div className="card">
                    <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>🔍 Fraud Analytics</div>
                    <div style={{ textAlign: 'center', padding: '12px 0', marginBottom: 16, borderBottom: '1px solid var(--border)' }}>
                      <div style={{ fontSize: 48, fontWeight: 700, fontFamily: 'DM Mono', color: stats.avgFraudScore < 0.3 ? 'var(--green)' : 'var(--yellow)' }}>
                        {(stats.avgFraudScore * 100).toFixed(0)}%
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--text2)' }}>Avg Fraud Score</div>
                    </div>
                    {[
                      ['✅ Clean Claims', stats.paidClaims, 'var(--green)'],
                      ['🔍 Under Review', stats.reviewClaims, 'var(--yellow)'],
                      ['✗ Rejected', stats.rejectedClaims, 'var(--red)'],
                    ].map(([k, v, c]) => (
                      <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid var(--border)', fontSize: 14 }}>
                        <span style={{ color: 'var(--text2)' }}>{k}</span>
                        <span style={{ fontFamily: 'DM Mono', fontWeight: 700, color: c }}>{v}</span>
                      </div>
                    ))}
                    {stats.reviewClaims > 0 && (
                      <button className="btn btn-sm" style={{ marginTop: 12, background: 'var(--yellow)', color: '#000', width: '100%', justifyContent: 'center' }} onClick={() => setTab('claims')}>
                        Review {stats.reviewClaims} Pending Claim{stats.reviewClaims > 1 ? 's' : ''} →
                      </button>
                    )}
                  </div>
                </div>

                {/* Zone heatmap */}
                <div className="card" style={{ marginBottom: 20 }}>
                  <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>🗺️ Zone Risk Heatmap — Chennai</div>
                  <div className="grid-4">
                    {Object.entries({ 'Velachery': { risk: 0.9, color: '#ef4444' }, 'Tambaram': { risk: 0.7, color: '#f97316' }, 'Adyar': { risk: 0.6, color: '#f59e0b' }, 'T-Nagar': { risk: 0.4, color: '#eab308' }, 'Anna Nagar': { risk: 0.2, color: '#22c55e' }, 'Porur': { risk: 0.5, color: '#f59e0b' }, 'Guindy': { risk: 0.5, color: '#f59e0b' }, 'Sholinganallur': { risk: 0.6, color: '#f97316' } }).map(([zone, { risk, color }]) => {
                      const zd = stats.zoneStats[zone] || { policies: 0, claims: 0, payouts: 0 };
                      return (
                        <div key={zone} style={{ background: 'var(--bg2)', borderRadius: 8, padding: 14, border: `1px solid ${color}40` }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                            <span style={{ fontWeight: 600, fontSize: 13 }}>{zone}</span>
                            <span style={{ fontFamily: 'DM Mono', color, fontSize: 12, fontWeight: 700 }}>{(risk * 100).toFixed(0)}%</span>
                          </div>
                          <div className="cds-bar" style={{ marginBottom: 8 }}>
                            <div className="cds-fill" style={{ width: `${risk * 100}%`, background: color }} />
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text3)' }}>
                            {zd.policies} policies · {zd.claims} claims · ₹{zd.payouts} out
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Predictive analytics */}
                <div className="card">
                  <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>🤖 Predictive Analytics (Next Week)</div>
                  <div className="grid-3">
                    {(stats.zoneForecast?.length
                      ? stats.zoneForecast
                      : [
                          { zone: 'Velachery', riskBand: 'HIGH', expectedClaimsRange: { min: 8, max: 12 }, confidence: 0.72 },
                          { zone: 'Tambaram', riskBand: 'MEDIUM', expectedClaimsRange: { min: 4, max: 6 }, confidence: 0.68 },
                          { zone: 'Anna Nagar', riskBand: 'LOW', expectedClaimsRange: { min: 0, max: 2 }, confidence: 0.64 },
                        ]
                    ).map(p => (
                      <div key={p.zone} style={{ background: 'var(--bg2)', padding: 14, borderRadius: 8, border: '1px solid var(--border)' }}>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                          <span>{p.riskBand === 'HIGH' ? '🔴' : p.riskBand === 'MEDIUM' ? '🟡' : '🟢'}</span>
                          <span style={{ fontWeight: 600 }}>{p.zone}</span>
                        </div>
                        <div style={{ fontSize: 13, color: 'var(--text2)' }}>Expected claims next week</div>
                        <div style={{ fontSize: 20, fontWeight: 700, fontFamily: 'DM Mono', color: 'var(--accent)', marginTop: 4 }}>
                          {p.expectedClaimsRange?.min ?? 0}-{p.expectedClaimsRange?.max ?? 0}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 4 }}>Risk level: {p.riskBand}</div>
                        <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>Model confidence: {((p.confidence || 0) * 100).toFixed(0)}%</div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* ── CLAIMS MANAGEMENT ── */}
            {tab === 'claims' && (
              <>
                <h1 className="section-title">Claims Management</h1>
                <p className="section-sub" style={{ marginBottom: 20 }}>Review, approve, or reject flagged claims · Auto-approved claims shown for audit</p>

                {/* Filter bar */}
                <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
                  {['All', 'Under Review', 'Paid', 'Rejected'].map(f => (
                    <button key={f} className="btn btn-ghost btn-sm"
                      style={f === 'Under Review' && claims.filter(c => c.status === 'under_review').length > 0 ? { background: 'rgba(245,158,11,0.15)', color: 'var(--yellow)', borderColor: 'var(--yellow)' } : {}}
                      onClick={() => {/* filter state could be added */}}>
                      {f} {f === 'Under Review' ? `(${claims.filter(c => c.status === 'under_review').length})` : ''}
                    </button>
                  ))}
                  <button className="btn btn-ghost btn-sm" onClick={fetchAll}>↻ Refresh</button>
                </div>

                <div className="card">
                  {claims.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: 40, color: 'var(--text2)' }}>No claims filed yet.</div>
                  ) : (
                    <table className="table">
                      <thead>
                        <tr><th>Worker</th><th>Zone</th><th>Trigger</th><th>Amount</th><th>Fraud Score</th><th>Filed</th><th>Status</th><th>Action</th></tr>
                      </thead>
                      <tbody>
                        {claims.map(c => (
                          <tr key={c.id} style={{ background: c.status === 'under_review' ? 'rgba(245,158,11,0.05)' : 'transparent' }}>
                            <td>
                              <div style={{ fontWeight: 600, fontSize: 14 }}>{c.workerName}</div>
                              <div style={{ fontSize: 11, color: 'var(--text3)' }}>{c.workerPhone}</div>
                            </td>
                            <td style={{ fontSize: 13 }}>{c.zone || '—'}</td>
                            <td>
                              <div style={{ fontWeight: 500, fontSize: 13 }}>{c.triggerType?.replace('_', ' ')}</div>
                              <div style={{ fontSize: 11, color: 'var(--text3)' }}>Val: {c.triggerValue}</div>
                            </td>
                            <td style={{ fontFamily: 'DM Mono', fontWeight: 600 }}>₹{c.claimAmount}</td>
                            <td>
                              <span className={`badge ${c.fraudScore < 0.2 ? 'badge-green' : c.fraudScore < 0.4 ? 'badge-yellow' : 'badge-red'}`}>
                                {c.fraudScore}
                              </span>
                            </td>
                            <td style={{ fontSize: 12, color: 'var(--text2)', fontFamily: 'DM Mono' }}>
                              {new Date(c.filedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                            </td>
                            <td>{statusBadge(c.status)}</td>
                            <td>
                              {c.status === 'under_review' ? (
                                <div style={{ display: 'flex', gap: 6 }}>
                                  <button className="btn btn-sm btn-primary" onClick={() => handleApprove(c.id)}>✓ Approve</button>
                                  <button className="btn btn-sm btn-danger" onClick={() => handleReject(c.id)}>✗ Reject</button>
                                </div>
                              ) : (
                                <span style={{ fontSize: 12, color: 'var(--text3)' }}>
                                  {c.status === 'paid' ? (c.adminApproved ? '👨‍💼 Admin' : '🤖 Auto') : '—'}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </>
            )}

            {/* ── WORKERS ── */}
            {tab === 'workers' && (
              <>
                <h1 className="section-title">Registered Workers</h1>
                <p className="section-sub" style={{ marginBottom: 20 }}>All gig workers on the GigRakshak platform</p>
                <div className="card">
                  <table className="table">
                    <thead>
                      <tr><th>Name</th><th>Platform</th><th>Zone</th><th>Risk Score</th><th>Policy</th><th>Claims</th><th>Total Paid</th><th>Joined</th></tr>
                    </thead>
                    <tbody>
                      {workers.map(w => (
                        <tr key={w.id}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{w.name}</div>
                            <div style={{ fontSize: 11, color: 'var(--text3)' }}>{w.phone}</div>
                          </td>
                          <td style={{ fontSize: 13 }}>{w.platform}</td>
                          <td style={{ fontSize: 13 }}>{w.zone}</td>
                          <td>
                            <span className={`badge ${w.riskScore < 0.4 ? 'badge-green' : w.riskScore < 0.7 ? 'badge-yellow' : 'badge-red'}`}>
                              {w.riskScore}
                            </span>
                          </td>
                          <td>
                            <span className={`badge ${w.hasActivePolicy ? 'badge-green' : 'badge-red'}`}>
                              {w.hasActivePolicy ? '✓ Active' : '✗ None'}
                            </span>
                          </td>
                          <td style={{ fontFamily: 'DM Mono', textAlign: 'center' }}>{w.totalClaims}</td>
                          <td style={{ fontFamily: 'DM Mono', color: 'var(--green)' }}>₹{w.totalPaidOut || 0}</td>
                          <td style={{ fontSize: 12, color: 'var(--text2)' }}>
                            {new Date(w.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ─── MAIN EXPORT ─────────────────────────────────────────────────────────
export default function AdminPortal() {
  const [admin, setAdmin] = useState(() => {
    const stored = localStorage.getItem('adminUser');
    return stored ? JSON.parse(stored) : null;
  });

  const handleLogin = (adminData) => {
    localStorage.setItem('adminUser', JSON.stringify(adminData));
    setAdmin(adminData);
  };

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    setAdmin(null);
  };

  if (!admin) return <AdminLogin onLogin={handleLogin} />;
  return <AdminDashboardMain admin={admin} onLogout={handleLogout} />;
}
