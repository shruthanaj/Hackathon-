const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { db, ZONE_RISK, PLATFORM_MULTIPLIER, DISRUPTION_TRIGGERS } = require('../data/db');
const { authMiddleware } = require('../middleware/auth');

// GET /api/policies/quote - Get premium quote for worker
router.get('/quote', authMiddleware, (req, res) => {
  const worker = db.workers.find(w => w.id === req.user.id);
  if (!worker) return res.status(404).json({ error: 'Worker not found' });

  const quote = calculatePremium(worker);
  res.json(quote);
});

// POST /api/policies/quote - Quote for any params (pre-registration)
router.post('/quote', (req, res) => {
  const { zone, platform, avgDailyEarning, yearsActive } = req.body;
  const worker = { zone, platform, avgDailyEarning: parseInt(avgDailyEarning) || 700, yearsActive: parseInt(yearsActive) || 1 };
  const quote = calculatePremium(worker);
  res.json(quote);
});

// POST /api/policies/activate - Create/activate a new policy
router.post('/activate', authMiddleware, (req, res) => {
  const worker = db.workers.find(w => w.id === req.user.id);
  if (!worker) return res.status(404).json({ error: 'Worker not found' });

  // Check if active policy already exists
  const activePolicy = db.policies.find(p => p.workerId === worker.id && p.status === 'active');
  if (activePolicy) return res.status(409).json({ error: 'Active policy already exists', policy: activePolicy });

  const premium = calculatePremium(worker);
  const policyId = uuidv4();
  const now = new Date();
  const endDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const policy = {
    id: policyId,
    workerId: worker.id,
    status: 'active',
    zone: worker.zone,
    platform: worker.platform,
    weeklyPremium: premium.total,
    coverageAmount: premium.coverageAmount,
    startDate: now.toISOString(),
    endDate: endDate.toISOString(),
    exclusions: ['War/Terrorism', 'Pandemic (declared)', 'Nuclear Events', 'Vehicle Repairs', 'Health/Life/Accidents'],
    triggers: Object.keys(DISRUPTION_TRIGGERS),
    premiumBreakdown: premium.breakdown
  };

  db.policies.push(policy);

  // Record premium payment transaction
  db.transactions.push({
    id: uuidv4(),
    workerId: worker.id,
    policyId,
    type: 'PREMIUM',
    amount: -premium.total,
    description: `Week 1 Premium - ${worker.zone} Zone`,
    timestamp: now.toISOString(),
    channel: 'UPI'
  });

  res.status(201).json({ policy, message: 'Policy activated successfully!' });
});

// GET /api/policies/my - Get worker's policies
router.get('/my', authMiddleware, (req, res) => {
  const policies = db.policies.filter(p => p.workerId === req.user.id);
  res.json(policies);
});

// GET /api/policies/:id - Get specific policy
router.get('/:id', authMiddleware, (req, res) => {
  const policy = db.policies.find(p => p.id === req.params.id && p.workerId === req.user.id);
  if (!policy) return res.status(404).json({ error: 'Policy not found' });
  res.json(policy);
});

// POST /api/policies/:id/renew - Renew expired policy
router.post('/:id/renew', authMiddleware, (req, res) => {
  const policy = db.policies.find(p => p.id === req.params.id && p.workerId === req.user.id);
  if (!policy) return res.status(404).json({ error: 'Policy not found' });

  const worker = db.workers.find(w => w.id === req.user.id);
  const now = new Date();
  policy.status = 'active';
  policy.startDate = now.toISOString();
  policy.endDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

  db.transactions.push({
    id: uuidv4(),
    workerId: worker.id,
    policyId: policy.id,
    type: 'PREMIUM',
    amount: -policy.weeklyPremium,
    description: `Policy Renewal - ${worker.zone} Zone`,
    timestamp: now.toISOString(),
    channel: 'UPI'
  });

  res.json({ policy, message: 'Policy renewed for 1 week!' });
});

// Helper: Calculate weekly premium using ML-inspired formula
function calculatePremium(worker) {
  const zoneData = ZONE_RISK[worker.zone] || { floodRisk: 0.5, baseMultiplier: 1.2, weeklyBase: 18 };
  const platformMult = PLATFORM_MULTIPLIER[worker.platform] || 1.0;

  const basePremium = 15;
  const zoneRiskAdj = Math.round((zoneData.weeklyBase - 15) * 0.8);
  const platformAdj = Math.round((platformMult - 1) * 10);
  const experienceDiscount = Math.min(Math.floor(worker.yearsActive * 0.7), 5) * -1;

  const subtotal = basePremium + zoneRiskAdj + platformAdj + Math.abs(experienceDiscount) * (experienceDiscount < 0 ? -1 : 1);
  const gst = Math.round(subtotal * 0.18);
  const total = subtotal + gst;

  // Coverage = 80% of avg daily earning × 1 day (parametric, not indemnity)
  const coverageAmount = Math.round(worker.avgDailyEarning * 0.80);

  return {
    zone: worker.zone,
    platform: worker.platform,
    basePremium,
    total,
    coverageAmount,
    coveragePerEvent: coverageAmount,
    maxWeeklyCoverage: coverageAmount * 3,
    breakdown: {
      basePremium,
      zoneRiskAdj,
      platformAdj,
      experienceDiscount,
      gst,
      total
    },
    triggers: Object.entries(DISRUPTION_TRIGGERS).map(([key, val]) => ({
      id: key,
      label: val.label,
      threshold: `${val.threshold} ${val.unit}`,
      payoutPct: val.payoutPct,
      payoutAmount: Math.round(coverageAmount * val.payoutPct)
    }))
  };
}

module.exports = router;
