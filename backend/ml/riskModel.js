const { ZONE_RISK } = require('../data/db');

function sigmoid(x) {
  return 1 / (1 + Math.exp(-x));
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function normalizeWeather(weatherData) {
  return {
    rainfall: clamp((weatherData.rainfall_mmhr || 0) / 120, 0, 1),
    aqi: clamp(((weatherData.aqi || 0) - 80) / 320, 0, 1),
    heat: clamp(((weatherData.temperature_c || 0) - 30) / 15, 0, 1),
    floodAlert: weatherData.flood_alert ? 1 : 0,
    curfew: weatherData.curfew_active ? 1 : 0,
    cyclone: weatherData.cyclone_warning ? 1 : 0,
  };
}

function computeRiskFeatures(worker, weatherData, policy, claims) {
  const weather = normalizeWeather(weatherData);
  const zone = ZONE_RISK[worker.zone] || { floodRisk: 0.5, weeklyBase: 18 };
  const last30Days = claims.filter(
    c => new Date(c.filedAt).getTime() > Date.now() - 30 * 24 * 60 * 60 * 1000
  );
  const paidRate = last30Days.length
    ? last30Days.filter(c => c.status === 'paid').length / last30Days.length
    : 0;

  return {
    weather,
    zoneFloodRisk: zone.floodRisk || 0.5,
    zonePremiumBase: (zone.weeklyBase || 18) / 30,
    sessionNorm: clamp((worker.sessionCount || 0) / 100, 0, 1),
    experienceNorm: clamp((worker.yearsActive || 0) / 8, 0, 1),
    earningsNorm: clamp((worker.avgDailyEarning || 700) / 1200, 0, 1),
    paidClaimsNorm: clamp((policy?.paidClaimsCount || 0) / 3, 0, 1),
    priorClaimRate: clamp(paidRate, 0, 1),
  };
}

function calculateDynamicPremium(worker, weatherData, policy, claims) {
  const f = computeRiskFeatures(worker, weatherData, policy, claims);

  // Linear model weights tuned for weekly pricing behavior.
  const weighted =
    0.9 * f.zoneFloodRisk +
    0.6 * f.weather.rainfall +
    0.4 * f.weather.aqi +
    0.35 * f.weather.heat +
    0.2 * f.weather.floodAlert +
    0.1 * f.weather.curfew +
    0.1 * f.weather.cyclone -
    0.35 * f.experienceNorm -
    0.2 * f.sessionNorm +
    0.15 * f.priorClaimRate;

  const riskScore = clamp(sigmoid(weighted), 0.05, 0.95);
  const weeklyPremium = Math.round(14 + riskScore * 22); // weekly band 15-35 approx

  return {
    riskScore: Number(riskScore.toFixed(3)),
    weeklyPremium,
    model: 'logistic-risk-v1',
    confidence: Number((0.75 + Math.abs(0.5 - riskScore) * 0.4).toFixed(3)),
    features: {
      rainfall: f.weather.rainfall,
      aqi: f.weather.aqi,
      heat: f.weather.heat,
      zoneFloodRisk: f.zoneFloodRisk,
      sessionNorm: f.sessionNorm,
      experienceNorm: f.experienceNorm,
      priorClaimRate: f.priorClaimRate,
    },
  };
}

function detectAnomalyScore(worker, claimAmount, triggerType, claims) {
  const workerClaims = claims
    .filter(c => c.workerId === worker.id)
    .map(c => c.claimAmount || 0)
    .filter(Boolean);

  if (!workerClaims.length) {
    return { zScore: 0, anomalyScore: 0.12, baselineMean: claimAmount, baselineStd: 1 };
  }

  const mean = workerClaims.reduce((s, v) => s + v, 0) / workerClaims.length;
  const variance = workerClaims.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / workerClaims.length;
  const std = Math.max(Math.sqrt(variance), 1);
  const z = (claimAmount - mean) / std;

  // Combine amount anomaly and repeat-trigger behavior.
  const recentSameType = claims.filter(
    c => c.workerId === worker.id && c.triggerType === triggerType && new Date(c.filedAt).getTime() > Date.now() - 72 * 60 * 60 * 1000
  ).length;

  const anomaly = clamp(Math.abs(z) / 4 + recentSameType * 0.08, 0, 1);
  return {
    zScore: Number(z.toFixed(3)),
    anomalyScore: Number(anomaly.toFixed(3)),
    baselineMean: Number(mean.toFixed(2)),
    baselineStd: Number(std.toFixed(2)),
  };
}

function detectGpsSpoofLikelihood(worker, weatherData, claimHistory) {
  const zone = ZONE_RISK[worker.zone] || { floodRisk: 0.5 };
  const recentClaims = claimHistory.filter(
    c => c.workerId === worker.id && new Date(c.filedAt).getTime() > Date.now() - 24 * 60 * 60 * 1000
  );

  const impossibleBurst = recentClaims.length >= 3;
  const weakWeatherEvidence =
    (weatherData.rainfall_mmhr || 0) < 20 &&
    (weatherData.aqi || 0) < 180 &&
    (weatherData.temperature_c || 0) < 38 &&
    !weatherData.flood_alert &&
    !weatherData.curfew_active &&
    !weatherData.cyclone_warning;

  let likelihood = 0.08;
  if (impossibleBurst) likelihood += 0.35;
  if (weakWeatherEvidence) likelihood += 0.3;
  if ((worker.sessionCount || 0) < 3) likelihood += 0.15;
  if (zone.floodRisk < 0.35 && (weatherData.rainfall_mmhr || 0) > 90) likelihood += 0.1;

  return Number(clamp(likelihood, 0.02, 0.95).toFixed(3));
}

function bayesianFraudProbability({ anomalyScore, gpsSpoofLikelihood, historyRisk, weatherStrength }) {
  // Naive Bayes style posterior approximation.
  const priorFraud = 0.08;
  const pEvidenceGivenFraud =
    0.55 * anomalyScore + 0.75 * gpsSpoofLikelihood + 0.35 * historyRisk + 0.2 * (1 - weatherStrength);
  const pEvidenceGivenLegit =
    0.25 * anomalyScore + 0.2 * gpsSpoofLikelihood + 0.15 * historyRisk + 0.1 * (1 - weatherStrength);

  const num = priorFraud * pEvidenceGivenFraud;
  const den = num + (1 - priorFraud) * pEvidenceGivenLegit;
  const posterior = den === 0 ? priorFraud : num / den;
  return Number(clamp(posterior, 0.01, 0.99).toFixed(3));
}

function weatherEvidenceStrength(weatherData) {
  const w = normalizeWeather(weatherData);
  const strength =
    0.45 * w.rainfall +
    0.2 * w.aqi +
    0.15 * w.heat +
    0.2 * Math.max(w.floodAlert, w.curfew, w.cyclone);
  return Number(clamp(strength, 0, 1).toFixed(3));
}

function predictNextWeekDisruptions(zone, claims, now = new Date()) {
  const zoneClaims = claims.filter(c => {
    const t = new Date(c.filedAt).getTime();
    return c.zone === zone || c.workerZone === zone || (t > Date.now() - 45 * 24 * 60 * 60 * 1000);
  });

  const byTrigger = {};
  zoneClaims.forEach(c => {
    byTrigger[c.triggerType] = (byTrigger[c.triggerType] || 0) + 1;
  });

  const monsoonMonths = [6, 7, 8, 9, 10];
  const month = now.getMonth() + 1;
  const seasonBoost = monsoonMonths.includes(month) ? 0.16 : 0.04;

  const base = clamp((zoneClaims.length / 20) * 0.25 + seasonBoost, 0.05, 0.85);
  const topTrigger = Object.entries(byTrigger).sort((a, b) => b[1] - a[1])[0]?.[0] || 'HEAVY_RAIN';

  return {
    zone,
    disruptionProbability: Number(base.toFixed(3)),
    mostLikelyTrigger: topTrigger,
    expectedClaimsRange: {
      min: Math.max(0, Math.round(zoneClaims.length * 0.25)),
      max: Math.max(1, Math.round(zoneClaims.length * 0.45) + 2),
    },
    model: 'seasonal-poisson-v1',
    confidence: Number((0.62 + Math.min(zoneClaims.length / 100, 0.25)).toFixed(3)),
  };
}

module.exports = {
  calculateDynamicPremium,
  detectAnomalyScore,
  detectGpsSpoofLikelihood,
  bayesianFraudProbability,
  weatherEvidenceStrength,
  predictNextWeekDisruptions,
};
