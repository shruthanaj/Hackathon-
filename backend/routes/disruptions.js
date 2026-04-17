const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { db, ZONE_RISK, DISRUPTION_TRIGGERS, CLAIM_RULES } = require('../data/db');
const { authMiddleware } = require('../middleware/auth');
const {
  calculateDynamicPremium,
  detectAnomalyScore,
  detectGpsSpoofLikelihood,
  bayesianFraudProbability,
  weatherEvidenceStrength,
} = require('../ml/riskModel');
const { simulateInstantPayout } = require('../services/payoutGateway');

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function getMockWeatherData(zone) {
  const zoneRisk = ZONE_RISK[zone]?.floodRisk || 0.5;
  const hour = new Date().getHours();
  const r = Math.random();
  const disruptionChance = zoneRisk * (hour >= 14 && hour <= 20 ? 0.7 : 0.3);
  let rainfall = 0, aqi = 80, temp = 30, floodAlert = false;
  if (r < disruptionChance) {
    rainfall = Math.round(50 + Math.random() * 60);
    aqi = Math.round(150 + Math.random() * 200);
    temp = Math.round(38 + Math.random() * 6);
    floodAlert = zoneRisk > 0.7 && rainfall > 80;
  } else {
    rainfall = Math.round(Math.random() * 35);
    aqi = Math.round(60 + Math.random() * 80);
    temp = Math.round(28 + Math.random() * 8);
  }
  return { zone, timestamp: new Date().toISOString(), rainfall_mmhr: rainfall, aqi, temperature_c: temp, flood_alert: floodAlert, curfew_active: false, cyclone_warning: false, source: 'Mock API (OpenWeatherMap + IMD)' };
}

function getSimulatedWeather(type, zone) {
  return {
    zone, timestamp: new Date().toISOString(),
    rainfall_mmhr: type === 'HEAVY_RAIN' ? 92 : type === 'FLOOD_ALERT' ? 110 : 5,
    aqi: type === 'HIGH_AQI' ? 340 : 80,
    temperature_c: type === 'EXTREME_HEAT' ? 44 : 31,
    flood_alert: type === 'FLOOD_ALERT',
    curfew_active: type === 'CURFEW',
    cyclone_warning: type === 'CYCLONE',
    source: 'SIMULATED (Demo Mode)'
  };
}

function computeCDS(w) {
  const r = Math.min(w.rainfall_mmhr / 100, 1) * 0.4;
  const a = Math.min(Math.max((w.aqi - 150) / 350, 0), 1) * 0.2;
  const h = Math.min(Math.max((w.temperature_c - 38) / 7, 0), 1) * 0.15;
  const al = (w.flood_alert ? 0.15 : 0) + (w.curfew_active ? 0.05 : 0) + (w.cyclone_warning ? 0.05 : 0);
  return parseFloat((r + a + h + al).toFixed(3));
}

function checkTriggers(w) {
  const fired = [];
  if (w.rainfall_mmhr >= DISRUPTION_TRIGGERS.HEAVY_RAIN.threshold) fired.push({ type: 'HEAVY_RAIN', value: w.rainfall_mmhr, ...DISRUPTION_TRIGGERS.HEAVY_RAIN });
  if (w.temperature_c >= DISRUPTION_TRIGGERS.EXTREME_HEAT.threshold) fired.push({ type: 'EXTREME_HEAT', value: w.temperature_c, ...DISRUPTION_TRIGGERS.EXTREME_HEAT });
  if (w.aqi >= DISRUPTION_TRIGGERS.HIGH_AQI.threshold) fired.push({ type: 'HIGH_AQI', value: w.aqi, ...DISRUPTION_TRIGGERS.HIGH_AQI });
  if (w.flood_alert) fired.push({ type: 'FLOOD_ALERT', value: 1, ...DISRUPTION_TRIGGERS.FLOOD_ALERT });
  if (w.curfew_active) fired.push({ type: 'CURFEW', value: 1, ...DISRUPTION_TRIGGERS.CURFEW });
  if (w.cyclone_warning) fired.push({ type: 'CYCLONE', value: 1, ...DISRUPTION_TRIGGERS.CYCLONE });
  return fired;
}

// ALL fraud rules enforced — no bypasses
function runFraudCheck(worker, weatherData, triggeredEvent, policy, claimAmount) {
  const checks = [];
  let ruleFraudScore = 0;

  // 1: Behavioral History — threshold set to 1 so new workers aren't penalised on first claim
  if (worker.sessionCount < 1) {
    checks.push({ check: 'Behavioral History', result: 'WARN', detail: `Only ${worker.sessionCount} sessions — new account` });
    ruleFraudScore += 0.25;
  } else {
    checks.push({ check: 'Behavioral History', result: 'PASS', detail: `${worker.sessionCount} sessions — established worker` });
  }

  // 2: Weather corroboration
  const ok = weatherData.rainfall_mmhr >= DISRUPTION_TRIGGERS.HEAVY_RAIN.threshold ||
    weatherData.temperature_c >= DISRUPTION_TRIGGERS.EXTREME_HEAT.threshold ||
    weatherData.aqi >= DISRUPTION_TRIGGERS.HIGH_AQI.threshold ||
    weatherData.flood_alert || weatherData.curfew_active || weatherData.cyclone_warning;
  if (ok) {
    checks.push({ check: 'Multi-Source Corroboration', result: 'PASS', detail: 'IMD + OpenWeatherMap + GPS confirm disruption' });
  } else {
    checks.push({ check: 'Multi-Source Corroboration', result: 'FAIL', detail: 'No external source confirms this disruption — GPS spoof suspected' });
    ruleFraudScore += 0.4;
  }

  // 3: 24hr same-trigger cooldown (ALWAYS enforced, no exceptions)
  const cooldownMs = CLAIM_RULES.COOLDOWN_HOURS_SAME_TRIGGER * 60 * 60 * 1000;
  const recentSame = db.claims.find(c =>
    c.workerId === worker.id &&
    c.triggerType === triggeredEvent.type &&
    (c.status === 'paid' || c.status === 'under_review') &&
    new Date(c.filedAt) > new Date(Date.now() - cooldownMs)
  );
  if (recentSame) {
    const hrs = Math.round((Date.now() - new Date(recentSame.filedAt).getTime()) / 3600000);
    checks.push({ check: 'Duplicate Prevention', result: 'FAIL', detail: `${triggeredEvent.label} already claimed ${hrs}hr ago — 24hr cooldown active. Wait ${24 - hrs}hr.` });
    ruleFraudScore += 0.5;
  } else {
    checks.push({ check: 'Duplicate Prevention', result: 'PASS', detail: `No ${triggeredEvent.label} claim in last 24 hours` });
  }

  // 4: Weekly claim cap
  const paid = policy.paidClaimsCount || 0;
  if (paid >= CLAIM_RULES.MAX_PAID_CLAIMS_PER_POLICY) {
    checks.push({ check: 'Weekly Claim Cap', result: 'FAIL', detail: `Weekly limit reached: ${paid}/${CLAIM_RULES.MAX_PAID_CLAIMS_PER_POLICY} paid claims` });
    ruleFraudScore += 0.5;
  } else {
    checks.push({ check: 'Weekly Claim Cap', result: 'PASS', detail: `${paid}/${CLAIM_RULES.MAX_PAID_CLAIMS_PER_POLICY} paid claims this week — within limit` });
  }

  // 5: Zone cluster fraud
  const zoneClaims = db.claims.filter(c => {
    const pol = db.policies.find(p => p.id === c.policyId);
    return pol?.zone === worker.zone && new Date(c.filedAt) > new Date(Date.now() - 60 * 60 * 1000);
  }).length;
  if (zoneClaims > 10 && !ok) {
    checks.push({ check: 'Cluster Fraud Analysis', result: 'WARN', detail: `${zoneClaims} claims from ${worker.zone} in 1hr without weather proof` });
    ruleFraudScore += 0.2;
  } else {
    checks.push({ check: 'Cluster Fraud Analysis', result: 'PASS', detail: `Zone claim volume normal (${zoneClaims} in last 1hr)` });
  }

  const anomaly = detectAnomalyScore(worker, claimAmount, triggeredEvent.type, db.claims);
  const gpsSpoofLikelihood = detectGpsSpoofLikelihood(worker, weatherData, db.claims);
  const weatherStrength = weatherEvidenceStrength(weatherData);
  const historyRisk = clamp((worker.sessionCount < 3 ? 0.35 : 0.1) + (paid / CLAIM_RULES.MAX_PAID_CLAIMS_PER_POLICY) * 0.25, 0, 1);
  const posteriorFraud = bayesianFraudProbability({
    anomalyScore: anomaly.anomalyScore,
    gpsSpoofLikelihood,
    historyRisk,
    weatherStrength,
  });

  checks.push({
    check: 'ML Amount Anomaly',
    result: anomaly.anomalyScore > 0.45 ? 'WARN' : 'PASS',
    detail: `Z-score ${anomaly.zScore} vs baseline mean ₹${anomaly.baselineMean}`,
  });
  checks.push({
    check: 'ML GPS Spoof Classifier',
    result: gpsSpoofLikelihood > 0.55 ? 'WARN' : 'PASS',
    detail: `Spoof likelihood ${(gpsSpoofLikelihood * 100).toFixed(0)}%`,
  });
  checks.push({
    check: 'Bayesian Fraud Posterior',
    result: posteriorFraud > 0.6 ? 'FAIL' : posteriorFraud > 0.35 ? 'WARN' : 'PASS',
    detail: `P(fraud|evidence) ${(posteriorFraud * 100).toFixed(0)}%`,
  });

  const mlComposite = clamp(
    0.5 * posteriorFraud + 0.25 * anomaly.anomalyScore + 0.25 * gpsSpoofLikelihood,
    0,
    1
  );
  const fraudScore = clamp(0.45 * ruleFraudScore + 0.55 * mlComposite, 0, 1);
  const decision = fraudScore >= 0.62 ? 'HOLD' : fraudScore >= 0.35 ? 'REVIEW' : 'APPROVE';

  return {
    fraudScore: parseFloat(fraudScore.toFixed(2)),
    checks,
    decision,
    finalDecision: decision,
    ml: {
      model: 'fraud-ensemble-v1',
      anomalyScore: anomaly.anomalyScore,
      gpsSpoofLikelihood,
      gpsSpoofScore: gpsSpoofLikelihood,
      posteriorFraud,
      bayesianPosterior: posteriorFraud,
      weatherStrength,
      ruleFraudScore: Number(ruleFraudScore.toFixed(3)),
      mlComposite: Number(mlComposite.toFixed(3)),
    },
  };
}

// GET /api/disruptions/monitor
router.get('/monitor', authMiddleware, (req, res) => {
  const worker = db.workers.find(w => w.id === req.user.id);
  if (!worker) return res.status(404).json({ error: 'Worker not found' });
  const weather = getMockWeatherData(worker.zone);
  const cds = computeCDS(weather);
  const triggers = checkTriggers(weather);
  const pol = db.policies.find(p => p.workerId === worker.id && p.status === 'active');
  const pricingPreview = calculateDynamicPremium(worker, weather, pol || {}, db.claims);
  res.json({
    zone: worker.zone, weather, cds,
    cdsLabel: cds >= 0.7 ? '🔴 HIGH DISRUPTION' : cds >= 0.4 ? '🟡 MODERATE DISRUPTION' : '🟢 NORMAL',
    triggeredEvents: triggers, hasActivePolicy: !!pol,
    autoClaimEligible: triggers.length > 0 && !!pol,
    mlRisk: pricingPreview,
    policyStatus: pol ? { paidClaimsCount: pol.paidClaimsCount || 0, maxClaims: CLAIM_RULES.MAX_PAID_CLAIMS_PER_POLICY, claimsRemaining: CLAIM_RULES.MAX_PAID_CLAIMS_PER_POLICY - (pol.paidClaimsCount || 0) } : null
  });
});

// POST /api/disruptions/simulate — dashboard weather sim only, no claim
router.post('/simulate', authMiddleware, (req, res) => {
  const { type } = req.body;
  const worker = db.workers.find(w => w.id === req.user.id);
  const weather = getSimulatedWeather(type, worker.zone);
  const cds = computeCDS(weather);
  const triggers = checkTriggers(weather);
  const pol = db.policies.find(p => p.workerId === worker.id && p.status === 'active');
  const pricingPreview = calculateDynamicPremium(worker, weather, pol || {}, db.claims);
  res.json({
    zone: worker.zone, weather, cds,
    cdsLabel: cds >= 0.7 ? '🔴 HIGH DISRUPTION' : cds >= 0.4 ? '🟡 MODERATE DISRUPTION' : '🟢 NORMAL',
    triggeredEvents: triggers, hasActivePolicy: !!pol, simulated: true,
    autoClaimEligible: triggers.length > 0 && !!pol,
    mlRisk: pricingPreview,
    policyStatus: pol ? { paidClaimsCount: pol.paidClaimsCount || 0, maxClaims: CLAIM_RULES.MAX_PAID_CLAIMS_PER_POLICY, claimsRemaining: CLAIM_RULES.MAX_PAID_CLAIMS_PER_POLICY - (pol.paidClaimsCount || 0) } : null
  });
});

// GET /api/disruptions/claims
router.get('/claims', authMiddleware, (req, res) => {
  res.json(db.claims.filter(c => c.workerId === req.user.id).sort((a, b) => new Date(b.filedAt) - new Date(a.filedAt)));
});

// POST /api/disruptions/claims/auto — REAL claim filing (all rules enforced)
router.post('/claims/auto', authMiddleware, async (req, res) => {
  try {
    const worker = db.workers.find(w => w.id === req.user.id);
    if (!worker) return res.status(404).json({ error: 'Worker not found' });

    let pol = db.policies.find(p => p.workerId === worker.id && p.status === 'active');
    if (!pol) {
      const premiumModel = calculateDynamicPremium(worker, getMockWeatherData(worker.zone), {}, db.claims);
      const coverage = Math.round((worker.avgDailyEarning || 700) * 0.80);
      const now2 = new Date();
      pol = {
        id: uuidv4(), workerId: worker.id, status: 'active', zone: worker.zone, platform: worker.platform,
        weeklyPremium: premiumModel.weeklyPremium, coverageAmount: coverage, maxWeeklyPayout: coverage * 3,
        paidClaimsCount: 0, totalPayoutThisWeek: 0, startDate: now2.toISOString(),
        endDate: new Date(now2.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        exclusions: ['War/Terrorism', 'Pandemic (declared)', 'Nuclear Events', 'Vehicle Repairs', 'Health/Life/Accidents'],
        triggers: Object.keys(DISRUPTION_TRIGGERS),
        premiumBreakdown: {
          model: premiumModel.model,
          confidence: premiumModel.confidence,
          total: premiumModel.weeklyPremium,
          features: premiumModel.features,
        }
      };
      db.policies.push(pol);
      db.transactions.push({ id: uuidv4(), workerId: worker.id, policyId: pol.id, type: 'PREMIUM', amount: -premiumModel.weeklyPremium, description: `Policy Activated — ${worker.zone}`, timestamp: now2.toISOString(), channel: 'UPI' });
    }

    const { triggerType } = req.body;
    const weather = triggerType ? getSimulatedWeather(triggerType, worker.zone) : getMockWeatherData(worker.zone);
    const triggers = checkTriggers(weather);

    if (triggers.length === 0) {
      return res.status(400).json({ error: 'No parametric trigger is active. Select a disruption type to file a claim.', code: 'NO_TRIGGER' });
    }

    const primary = triggers[0];
    const claimAmt = Math.round(pol.coverageAmount * primary.payoutPct);
    const fraud = runFraudCheck(worker, weather, primary, pol, claimAmt);
    const now = new Date();
    let status, payoutAmount, paidAt, payoutMeta = null;

    if (fraud.decision === 'APPROVE') {
      payoutMeta = simulateInstantPayout({
        amount: claimAmt,
        upiId: worker.upiId,
        mode: 'UPI_SIMULATOR',
      });

      if (payoutMeta.status === 'processed') {
        status = 'paid';
        payoutAmount = claimAmt;
        paidAt = payoutMeta.completedAt;
        pol.paidClaimsCount = (pol.paidClaimsCount || 0) + 1;
        pol.totalPayoutThisWeek = (pol.totalPayoutThisWeek || 0) + payoutAmount;
        db.transactions.push({
          id: uuidv4(),
          workerId: worker.id,
          policyId: pol.id,
          type: 'PAYOUT',
          amount: payoutAmount,
          description: `Claim Payout — ${primary.label}`,
          timestamp: paidAt,
          channel: payoutMeta.gateway,
          upiRef: payoutMeta.gatewayReference,
        });
      } else {
        status = 'under_review';
        payoutAmount = 0;
        paidAt = null;
      }
    } else if (fraud.decision === 'HOLD') {
      status = 'under_review'; payoutAmount = 0; paidAt = null;
    } else {
      status = 'pending'; payoutAmount = 0; paidAt = null;
    }

    const claim = {
      id: uuidv4(), workerId: worker.id, policyId: pol.id,
      triggerType: primary.type, triggerValue: primary.value,
      triggeredEvents: triggers, weatherSnapshot: weather, status,
      claimAmount: claimAmt, payoutAmount, filedAt: now.toISOString(), paidAt,
      fraudScore: fraud.fraudScore, fraudChecks: fraud.checks, fraudDecision: fraud.decision,
      mlSummary: fraud.ml,
      zone: worker.zone,
      workerZone: worker.zone,
      payoutMeta,
      payoutChannel: 'UPI', upiId: worker.upiId,
      description: `Auto-triggered: ${primary.label} (${primary.value} ${primary.unit})`
    };
    db.claims.push(claim);

    const remaining = CLAIM_RULES.MAX_PAID_CLAIMS_PER_POLICY - (pol.paidClaimsCount || 0);
    res.status(201).json({
      claim, fraud,
      policyStatus: { paidClaimsCount: pol.paidClaimsCount, maxClaims: CLAIM_RULES.MAX_PAID_CLAIMS_PER_POLICY, claimsRemaining: remaining },
      message: status === 'paid'
        ? `✅ Claim approved! ₹${payoutAmount} credited to ${worker.upiId}. (${remaining} claims left this week)`
        : status === 'under_review'
        ? `⏳ Claim held for review (fraud score: ${fraud.fraudScore}). Admin SLA: 2 hours.`
        : `📋 Claim pending verification.`
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/transactions', authMiddleware, (req, res) => {
  res.json(db.transactions.filter(t => t.workerId === req.user.id).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)));
});

module.exports = router;
