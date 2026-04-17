import React, { useState, useEffect, useCallback } from 'react';
import { disruptions } from '../api';

const TRIGGER_OPTIONS = [
  { value: 'HEAVY_RAIN', label: '🌧️ Heavy Rainfall (92mm/hr)', payout: '80%' },
  { value: 'EXTREME_HEAT', label: '🌡️ Extreme Heat (44°C)', payout: '60%' },
  { value: 'HIGH_AQI', label: '😷 Severe Air Pollution (AQI 340)', payout: '50%' },
  { value: 'FLOOD_ALERT', label: '🌊 Flood Alert', payout: '100%' },
  { value: 'CURFEW', label: '🚫 Curfew / Shutdown', payout: '100%' },
  { value: 'CYCLONE', label: '🌀 Cyclone Warning', payout: '100%' },
];

export default function Claims() {
  const [claims, setClaims] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [policyStatus, setPolicyStatus] = useState(null);
  const [selectedTrigger, setSelectedTrigger] = useState('HEAVY_RAIN');
  const [filing, setFiling] = useState(false);
  const [result, setResult] = useState(null);
  const [fraudSteps, setFraudSteps] = useState([]);
  const [fraudPhase, setFraudPhase] = useState('idle'); // idle | running | done
  const [tab, setTab] = useState('file');

  const load = useCallback(async () => {
    try {
      const [cRes, tRes, mRes] = await Promise.all([
        disruptions.getClaims(),
        disruptions.getTransactions(),
        disruptions.monitor(),
      ]);
      setClaims(cRes.data);
      setTransactions(tRes.data);
      setPolicyStatus(mRes.data.policyStatus);
    } catch (e) { console.error(e); }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Check if a trigger has an active 24hr cooldown
  const getCooldownStatus = (triggerType) => {
    const cooldownMs = 24 * 60 * 60 * 1000;
    const recent = claims.find(c =>
      c.triggerType === triggerType &&
      (c.status === 'paid' || c.status === 'under_review') &&
      new Date(c.filedAt) > new Date(Date.now() - cooldownMs)
    );
    if (!recent) return null;
    const hoursAgo = Math.round((Date.now() - new Date(recent.filedAt).getTime()) / 3600000);
    const hoursLeft = 24 - hoursAgo;
    return { hoursAgo, hoursLeft };
  };

  const fileClaim = async () => {
    setFiling(true);
    setResult(null);
    setFraudSteps([]);
    setFraudPhase('running');

    try {
      const res = await disruptions.fileClaim({ triggerType: selectedTrigger });
      const { claim, fraud } = res.data;

      // Animate fraud checks one by one
      const checks = fraud?.checks || claim?.fraudChecks || [];
      for (let i = 0; i < checks.length; i++) {
        await new Promise(r => setTimeout(r, 700));
        setFraudSteps(prev => [...prev, checks[i]]);
      }
      await new Promise(r => setTimeout(r, 500));

      setFraudPhase('done');
      setResult({ ...res.data, success: true });
      load();
    } catch (err) {
      const errData = err.response?.data;
      setFraudPhase('done');

      // If blocked by fraud/cooldown, still show what we know
      if (errData?.code === 'NO_TRIGGER') {
        setResult({ success: false, error: errData.error });
      } else {
        // Try to show partial fraud info from error
        setResult({ success: false, error: errData?.error || 'Failed to file claim. Please try again.' });
      }
    } finally {
      setFiling(false);
    }
  };

  const cooldown = getCooldownStatus(selectedTrigger);
  const weeklyCapReached = policyStatus && policyStatus.claimsRemaining <= 0;

  const statusColor = (s) => ({
    paid: '#10b981', under_review: '#f59e0b', pending: '#6b7280', rejected: '#ef4444'
  }[s] || '#6b7280');

  const checkColor = (r) => r === 'PASS' ? '#10b981' : r === 'FAIL' ? '#ef4444' : '#f59e0b';
  const checkIcon = (r) => r === 'PASS' ? '✅' : r === 'FAIL' ? '❌' : '⚠️';

  return (
    <div className="container" style={{ maxWidth: 860, padding: '24px 16px' }}>
      <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 4 }}>⚡ Claims</h1>
      <p style={{ color: 'var(--text2)', marginBottom: 24, fontSize: 14 }}>
        Parametric claims are auto-triggered by real weather data. All claims go through fraud detection.
      </p>

      {/* Policy Status Banner */}
      {policyStatus && (
        <div className="card" style={{ marginBottom: 20, padding: '14px 20px', background: weeklyCapReached ? '#fef2f2' : 'var(--bg2)', border: `1px solid ${weeklyCapReached ? '#fecaca' : 'var(--border)'}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 4 }}>Weekly Claim Usage</div>
              <div style={{ display: 'flex', gap: 6 }}>
                {Array.from({ length: policyStatus.maxClaims }).map((_, i) => (
                  <div key={i} style={{ width: 32, height: 8, borderRadius: 4, background: i < policyStatus.paidClaimsCount ? '#10b981' : 'var(--border)' }} />
                ))}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 20, fontWeight: 700, color: weeklyCapReached ? '#ef4444' : '#10b981' }}>
                {policyStatus.paidClaimsCount} / {policyStatus.maxClaims}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text2)' }}>
                {weeklyCapReached ? '⛔ Weekly limit reached' : `${policyStatus.claimsRemaining} claims remaining this week`}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab Nav */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 20, borderBottom: '1px solid var(--border)', paddingBottom: 0 }}>
        {[{ id: 'file', label: '📝 File Claim' }, { id: 'history', label: `📋 History (${claims.length})` }, { id: 'txns', label: `💳 Transactions (${transactions.length})` }].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            padding: '10px 18px', border: 'none', background: 'none', cursor: 'pointer', borderBottom: tab === t.id ? '2px solid var(--accent)' : '2px solid transparent',
            color: tab === t.id ? 'var(--accent)' : 'var(--text2)', fontWeight: tab === t.id ? 700 : 400, fontSize: 14
          }}>{t.label}</button>
        ))}
      </div>

      {/* FILE CLAIM TAB */}
      {tab === 'file' && (
        <div>
          <div className="card card-lg" style={{ marginBottom: 20 }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>Select Disruption Type</h3>
            <p style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 16 }}>
              Choose the type of disruption affecting your delivery zone. Each trigger has a 24-hour cooldown after a paid claim.
            </p>

            <div style={{ display: 'grid', gap: 10, marginBottom: 20 }}>
              {TRIGGER_OPTIONS.map(opt => {
                const cd = getCooldownStatus(opt.value);
                const isSelected = selectedTrigger === opt.value;
                return (
                  <div key={opt.value} onClick={() => !cd && !weeklyCapReached && setSelectedTrigger(opt.value)}
                    style={{
                      padding: '12px 16px', borderRadius: 10, border: `2px solid ${isSelected ? 'var(--accent)' : cd ? '#fecaca' : 'var(--border)'}`,
                      background: isSelected ? 'rgba(99,102,241,0.08)' : cd ? '#fef2f2' : 'var(--bg2)',
                      cursor: cd || weeklyCapReached ? 'not-allowed' : 'pointer',
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      opacity: cd && !isSelected ? 0.7 : 1
                    }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{opt.label}</div>
                      <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>Payout: {opt.payout} of daily coverage</div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0, marginLeft: 12 }}>
                      {cd ? (
                        <span style={{ fontSize: 11, color: '#ef4444', fontWeight: 600, background: '#fecaca', padding: '3px 8px', borderRadius: 6 }}>
                          ⏳ {cd.hoursLeft}hr cooldown
                        </span>
                      ) : (
                        <span style={{ fontSize: 11, color: '#10b981', fontWeight: 600, background: '#d1fae5', padding: '3px 8px', borderRadius: 6 }}>
                          {isSelected ? '✓ Selected' : 'Available'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              className="btn btn-block btn-lg"
              onClick={fileClaim}
              disabled={filing || !!cooldown || weeklyCapReached}
              style={{ background: (cooldown || weeklyCapReached) ? '#9ca3af' : 'var(--accent)', color: 'white', opacity: filing ? 0.8 : 1 }}
            >
              {filing ? '⏳ Processing Claim...' :
               weeklyCapReached ? '⛔ Weekly Claim Limit Reached (3/3)' :
               cooldown ? `⏳ Cooldown Active — ${cooldown.hoursLeft}hr remaining` :
               '⚡ File Parametric Claim'}
            </button>

            {cooldown && (
              <div style={{ marginTop: 12, padding: 12, background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, fontSize: 13, color: '#dc2626' }}>
                ⛔ You already claimed <strong>{TRIGGER_OPTIONS.find(o => o.value === selectedTrigger)?.label}</strong> {cooldown.hoursAgo}hr ago.
                The 24-hour cooldown prevents duplicate claims for the same disruption. Try a different trigger type or wait {cooldown.hoursLeft} more hours.
              </div>
            )}
          </div>

          {/* Fraud Engine Animation */}
          {fraudPhase !== 'idle' && (
            <div className="card card-lg" style={{ marginBottom: 20 }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 16 }}>
                🔍 AI Fraud Detection Engine
                {fraudPhase === 'running' && <span style={{ marginLeft: 8, fontSize: 12, color: 'var(--accent)', fontWeight: 400 }}>Running checks...</span>}
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {fraudSteps.map((step, i) => (
                  <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: 12, background: 'var(--bg2)', borderRadius: 8, border: `1px solid ${checkColor(step.result)}30` }}>
                    <div style={{ fontSize: 18, lineHeight: 1 }}>{checkIcon(step.result)}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 600, fontSize: 14 }}>{step.check}</span>
                        <span style={{ fontSize: 12, fontWeight: 700, color: checkColor(step.result), background: checkColor(step.result) + '20', padding: '2px 8px', borderRadius: 6 }}>{step.result}</span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4 }}>{step.detail}</div>
                    </div>
                  </div>
                ))}
                {fraudPhase === 'running' && (
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', padding: 12, background: 'var(--bg2)', borderRadius: 8, opacity: 0.5 }}>
                    <div style={{ fontSize: 18 }}>⏳</div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>Analyzing...</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Claim Result */}
          {result && fraudPhase === 'done' && (
            <div className="card card-lg" style={{ border: `2px solid ${result.success && result.claim?.status === 'paid' ? '#10b981' : result.success && result.claim?.status === 'under_review' ? '#f59e0b' : '#ef4444'}` }}>
              {result.success && result.fraud && (
                <div style={{ marginBottom: 16, padding: 12, background: 'var(--bg2)', borderRadius: 8, border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 8, textTransform: 'uppercase' }}>Fraud Model Output</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                    <div style={{ padding: 10, background: 'var(--card)', borderRadius: 8 }}>
                      <div style={{ fontSize: 11, color: 'var(--text3)' }}>GPS Spoof Likelihood</div>
                      <div style={{ fontWeight: 700, fontFamily: 'DM Mono', marginTop: 3 }}>
                        {Math.round((result.fraud?.ml?.gpsSpoofScore ?? result.fraud?.ml?.gpsSpoofLikelihood ?? 0) * 100)}%
                      </div>
                    </div>
                    <div style={{ padding: 10, background: 'var(--card)', borderRadius: 8 }}>
                      <div style={{ fontSize: 11, color: 'var(--text3)' }}>Bayesian Posterior</div>
                      <div style={{ fontWeight: 700, fontFamily: 'DM Mono', marginTop: 3 }}>
                        {Math.round((result.fraud?.ml?.bayesianPosterior ?? result.fraud?.ml?.posteriorFraud ?? 0) * 100)}%
                      </div>
                    </div>
                    <div style={{ padding: 10, background: 'var(--card)', borderRadius: 8 }}>
                      <div style={{ fontSize: 11, color: 'var(--text3)' }}>Final Decision</div>
                      <div style={{ fontWeight: 700, marginTop: 3 }}>
                        {result.fraud?.finalDecision || result.fraud?.decision || result.claim?.fraudDecision}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {result.success && result.claim?.status === 'paid' && (
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 48, marginBottom: 12 }}>✅</div>
                  <h3 style={{ fontSize: 20, fontWeight: 700, color: '#10b981' }}>Claim Approved!</h3>
                  <p style={{ color: 'var(--text2)', marginBottom: 16 }}>
                    ₹{result.claim.payoutAmount} credited to <strong>{result.claim.upiId}</strong> within 8 minutes
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div style={{ padding: 12, background: 'var(--bg2)', borderRadius: 8 }}>
                      <div style={{ fontSize: 12, color: 'var(--text2)' }}>Claim ID</div>
                      <div style={{ fontFamily: 'DM Mono', fontSize: 12, fontWeight: 600 }}>{result.claim.id?.slice(0, 12)}...</div>
                    </div>
                    <div style={{ padding: 12, background: 'var(--bg2)', borderRadius: 8 }}>
                      <div style={{ fontSize: 12, color: 'var(--text2)' }}>Fraud Score</div>
                      <div style={{ fontWeight: 700, color: '#10b981' }}>{result.claim.fraudScore} — Clean</div>
                    </div>
                    <div style={{ padding: 12, background: 'var(--bg2)', borderRadius: 8 }}>
                      <div style={{ fontSize: 12, color: 'var(--text2)' }}>UPI Reference</div>
                      <div style={{ fontFamily: 'DM Mono', fontSize: 12 }}>{result.claim?.payoutMeta?.gatewayReference || 'Pending'}</div>
                    </div>
                    <div style={{ padding: 12, background: 'var(--bg2)', borderRadius: 8 }}>
                      <div style={{ fontSize: 12, color: 'var(--text2)' }}>Claims Remaining</div>
                      <div style={{ fontWeight: 700 }}>{result.policyStatus?.claimsRemaining} / {result.policyStatus?.maxClaims}</div>
                    </div>
                  </div>
                  <div style={{ marginTop: 16, padding: 12, background: '#d1fae5', borderRadius: 8, fontSize: 13, color: '#065f46' }}>
                    ℹ️ {result.message}
                  </div>
                </div>
              )}
              {result.success && result.claim?.status === 'under_review' && (
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 48, marginBottom: 12 }}>⏳</div>
                  <h3 style={{ fontSize: 18, fontWeight: 700, color: '#f59e0b' }}>Claim Under Review</h3>
                  <p style={{ color: 'var(--text2)', marginBottom: 8 }}>Fraud score: <strong>{result.claim.fraudScore}</strong> — held for manual review</p>
                  <p style={{ color: 'var(--text2)', fontSize: 13 }}>Admin will review within 2 hours. You'll be notified on approval.</p>
                  <div style={{ marginTop: 12, padding: 12, background: '#fef3c7', borderRadius: 8, fontSize: 13, color: '#92400e' }}>
                    ℹ️ {result.message}
                  </div>
                </div>
              )}
              {!result.success && (
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 48, marginBottom: 12 }}>⛔</div>
                  <h3 style={{ fontSize: 18, fontWeight: 700, color: '#ef4444' }}>Claim Blocked</h3>
                  <p style={{ color: 'var(--text2)' }}>{result.error}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* HISTORY TAB */}
      {tab === 'history' && (
        <div>
          {claims.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 40, color: 'var(--text2)' }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>📋</div>
              <div>No claims filed yet. Go to File Claim tab to submit your first claim.</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {claims.map(c => (
                <div key={c.id} className="card" style={{ padding: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>{c.description}</div>
                      <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 4 }}>
                        Filed: {new Date(c.filedAt).toLocaleString('en-IN')}
                      </div>
                      {c.paidAt && <div style={{ fontSize: 12, color: '#10b981', marginTop: 2 }}>Paid: {new Date(c.paidAt).toLocaleString('en-IN')}</div>}
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 700, fontSize: 16, color: c.status === 'paid' ? '#10b981' : statusColor(c.status) }}>
                        {c.status === 'paid' ? `+₹${c.payoutAmount}` : `₹${c.claimAmount} (${c.status})`}
                      </div>
                      <span style={{ fontSize: 11, padding: '3px 8px', borderRadius: 6, background: statusColor(c.status) + '20', color: statusColor(c.status), fontWeight: 700 }}>
                        {c.status.toUpperCase().replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                  <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12, background: 'var(--bg2)', padding: '3px 8px', borderRadius: 6 }}>
                      Fraud Score: {c.fraudScore}
                    </span>
                    <span style={{ fontSize: 12, background: 'var(--bg2)', padding: '3px 8px', borderRadius: 6 }}>
                      Decision: {c.fraudDecision}
                    </span>
                    <span style={{ fontSize: 12, background: 'var(--bg2)', padding: '3px 8px', borderRadius: 6 }}>
                      {c.triggerType?.replace('_', ' ')}
                    </span>
                  </div>
                  {/* Show fraud checks inline */}
                  {c.fraudChecks && (
                    <div style={{ marginTop: 10, display: 'grid', gap: 4 }}>
                      {c.fraudChecks.map((fc, i) => (
                        <div key={i} style={{ display: 'flex', gap: 8, fontSize: 12, alignItems: 'center' }}>
                          <span>{checkIcon(fc.result)}</span>
                          <span style={{ fontWeight: 600 }}>{fc.check}:</span>
                          <span style={{ color: 'var(--text2)' }}>{fc.detail}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TRANSACTIONS TAB */}
      {tab === 'txns' && (
        <div>
          {transactions.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 40, color: 'var(--text2)' }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>💳</div>
              <div>No transactions yet.</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {transactions.map(t => (
                <div key={t.id} className="card" style={{ padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{t.description}</div>
                    <div style={{ fontSize: 12, color: 'var(--text2)', marginTop: 2 }}>{new Date(t.timestamp).toLocaleString('en-IN')} · {t.channel}</div>
                    {t.upiRef && <div style={{ fontSize: 11, fontFamily: 'DM Mono', color: 'var(--text2)', marginTop: 2 }}>Ref: {t.upiRef}</div>}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 16, color: t.amount > 0 ? '#10b981' : '#ef4444' }}>
                    {t.amount > 0 ? '+' : ''}₹{Math.abs(t.amount)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
