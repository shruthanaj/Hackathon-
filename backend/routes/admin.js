const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { db } = require('../data/db');
const { JWT_SECRET } = require('../middleware/auth');
const { predictNextWeekDisruptions } = require('../ml/riskModel');

// POST /api/admin/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

    const admin = db.admins.find(a => a.email === email);
    if (!admin) return res.status(404).json({ error: 'Admin account not found' });

    const valid = await bcrypt.compare(password, admin.password);
    if (!valid) return res.status(401).json({ error: 'Invalid password' });

    const token = jwt.sign({ id: admin.id, email, role: 'admin' }, JWT_SECRET, { expiresIn: '8h' });
    const { password: _, ...adminData } = admin;
    res.json({ token, admin: adminData });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Middleware: admin-only routes
function adminAuth(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (decoded.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    req.admin = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

// GET /api/admin/stats
router.get('/stats', adminAuth, (req, res) => {
  const totalWorkers = db.workers.length;
  const activePolicies = db.policies.filter(p => p.status === 'active').length;
  const totalClaims = db.claims.length;
  const paidClaims = db.claims.filter(c => c.status === 'paid').length;
  const reviewClaims = db.claims.filter(c => c.status === 'under_review').length;
  const rejectedClaims = db.claims.filter(c => c.status === 'rejected').length;
  const totalPremiums = db.transactions.filter(t => t.type === 'PREMIUM').reduce((s, t) => s + Math.abs(t.amount), 0);
  const totalPayouts = db.transactions.filter(t => t.type === 'PAYOUT').reduce((s, t) => s + t.amount, 0);
  const lossRatio = totalPremiums > 0 ? parseFloat((totalPayouts / totalPremiums).toFixed(2)) : 0;

  // Zone breakdown
  const zoneStats = {};
  db.policies.forEach(p => {
    if (!zoneStats[p.zone]) zoneStats[p.zone] = { policies: 0, claims: 0, payouts: 0 };
    zoneStats[p.zone].policies++;
  });
  db.claims.forEach(c => {
    const pol = db.policies.find(p => p.id === c.policyId);
    if (pol && zoneStats[pol.zone]) {
      zoneStats[pol.zone].claims++;
      zoneStats[pol.zone].payouts += c.payoutAmount || 0;
    }
  });

  // Fraud breakdown
  const avgFraudScore = db.claims.length
    ? parseFloat((db.claims.reduce((s, c) => s + (c.fraudScore || 0), 0) / db.claims.length).toFixed(2))
    : 0;
  const fraudHeld = db.claims.filter(c => c.fraudDecision === 'HOLD').length;
  const fraudDistribution = {
    low: db.claims.filter(c => (c.fraudScore || 0) < 0.2).length,
    medium: db.claims.filter(c => (c.fraudScore || 0) >= 0.2 && (c.fraudScore || 0) < 0.45).length,
    high: db.claims.filter(c => (c.fraudScore || 0) >= 0.45).length,
  };

  // All workers with their policy + claim summary
  const workerSummary = db.workers.map(w => {
    const { password, ...safe } = w;
    const policies = db.policies.filter(p => p.workerId === w.id);
    const claims = db.claims.filter(c => c.workerId === w.id);
    const totalPaid = claims.filter(c => c.status === 'paid').reduce((s, c) => s + c.payoutAmount, 0);
    return { ...safe, policies: policies.length, claims: claims.length, totalPaidOut: totalPaid };
  });

  // Recent claims (all workers)
  const recentClaims = [...db.claims]
    .sort((a, b) => new Date(b.filedAt) - new Date(a.filedAt))
    .slice(0, 10)
    .map(c => {
      const worker = db.workers.find(w => w.id === c.workerId);
      const policy = db.policies.find(p => p.id === c.policyId);
      return { ...c, workerName: worker?.name, workerZone: policy?.zone };
    });

  const zoneForecast = Object.keys(zoneStats).map(zone => {
    const forecast = predictNextWeekDisruptions(
      zone,
      db.claims.map(c => {
        const pol = db.policies.find(p => p.id === c.policyId);
        return {
          ...c,
          zone: pol?.zone,
          workerZone: pol?.zone,
        };
      })
    );

    return {
      zone,
      ...forecast,
      riskBand:
        forecast.disruptionProbability >= 0.55
          ? 'HIGH'
          : forecast.disruptionProbability >= 0.3
          ? 'MEDIUM'
          : 'LOW',
    };
  });

  res.json({
    totalWorkers, activePolicies, totalClaims, paidClaims, reviewClaims, rejectedClaims,
    totalPremiumsCollected: totalPremiums,
    totalPayoutsProcessed: totalPayouts,
    netPosition: totalPremiums - totalPayouts,
    lossRatio,
    poolHealth: lossRatio < 0.6 ? 'HEALTHY' : lossRatio < 0.8 ? 'MONITOR' : 'CRITICAL',
    avgFraudScore, fraudHeld,
    fraudDistribution,
    zoneStats,
    zoneForecast,
    workerSummary,
    recentClaims
  });
});

// GET /api/admin/workers — list all workers
router.get('/workers', adminAuth, (req, res) => {
  const workers = db.workers.map(w => {
    const { password, ...safe } = w;
    const policy = db.policies.find(p => p.workerId === w.id && p.status === 'active');
    const claims = db.claims.filter(c => c.workerId === w.id);
    return { ...safe, hasActivePolicy: !!policy, totalClaims: claims.length };
  });
  res.json(workers);
});

// GET /api/admin/claims — list all claims
router.get('/claims', adminAuth, (req, res) => {
  const claims = [...db.claims]
    .sort((a, b) => new Date(b.filedAt) - new Date(a.filedAt))
    .map(c => {
      const worker = db.workers.find(w => w.id === c.workerId);
      const policy = db.policies.find(p => p.id === c.policyId);
      return { ...c, workerName: worker?.name, workerPhone: worker?.phone, zone: policy?.zone };
    });
  res.json(claims);
});

// POST /api/admin/claims/:id/approve — manual approve a held claim
router.post('/claims/:id/approve', adminAuth, (req, res) => {
  const claim = db.claims.find(c => c.id === req.params.id);
  if (!claim) return res.status(404).json({ error: 'Claim not found' });
  if (claim.status !== 'under_review') return res.status(400).json({ error: 'Claim is not under review' });

  const policy = db.policies.find(p => p.id === claim.policyId);
  claim.status = 'paid';
  claim.payoutAmount = claim.claimAmount;
  claim.paidAt = new Date().toISOString();
  claim.adminApproved = true;
  if (policy) policy.paidClaimsCount = (policy.paidClaimsCount || 0) + 1;

  db.transactions.push({
    id: uuidv4(), workerId: claim.workerId, policyId: claim.policyId,
    type: 'PAYOUT', amount: claim.claimAmount,
    description: `Manual Approval - ${claim.triggerType}`,
    timestamp: new Date().toISOString(), channel: 'UPI',
    upiRef: `GADM${Date.now()}`
  });

  res.json({ claim, message: 'Claim manually approved and payout issued.' });
});

// POST /api/admin/claims/:id/reject — reject a held claim
router.post('/claims/:id/reject', adminAuth, (req, res) => {
  const claim = db.claims.find(c => c.id === req.params.id);
  if (!claim) return res.status(404).json({ error: 'Claim not found' });
  claim.status = 'rejected';
  claim.rejectedAt = new Date().toISOString();
  claim.rejectReason = req.body.reason || 'Failed fraud verification';
  res.json({ claim, message: 'Claim rejected.' });
});

const { v4: uuidv4 } = require('uuid');
module.exports = { router, adminAuth };
