const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');

const db = {
  workers: [],
  admins: [],
  policies: [],
  claims: [],
  transactions: [],
};

const ZONE_RISK = {
  'Velachery':     { floodRisk: 0.9, weeklyBase: 27 },
  'Tambaram':      { floodRisk: 0.7, weeklyBase: 22 },
  'Adyar':         { floodRisk: 0.6, weeklyBase: 20 },
  'T-Nagar':       { floodRisk: 0.4, weeklyBase: 17 },
  'Anna Nagar':    { floodRisk: 0.2, weeklyBase: 15 },
  'Porur':         { floodRisk: 0.5, weeklyBase: 18 },
  'Guindy':        { floodRisk: 0.5, weeklyBase: 18 },
  'Sholinganallur':{ floodRisk: 0.6, weeklyBase: 20 }
};

const PLATFORM_MULTIPLIER = {
  'Swiggy': 1.0, 'Zomato': 1.0,
  'Zepto': 0.95, 'Blinkit': 0.95,
  'Amazon': 1.05, 'Flipkart': 1.05
};

const DISRUPTION_TRIGGERS = {
  HEAVY_RAIN:   { threshold: 64.5, unit: 'mm/hr', payoutPct: 0.80, label: 'Heavy Rainfall' },
  EXTREME_HEAT: { threshold: 42,   unit: '°C',    payoutPct: 0.60, label: 'Extreme Heat' },
  HIGH_AQI:     { threshold: 300,  unit: 'AQI',   payoutPct: 0.50, label: 'Severe Air Pollution' },
  FLOOD_ALERT:  { threshold: 1,    unit: 'alert', payoutPct: 1.00, label: 'Flood Alert' },
  CURFEW:       { threshold: 1,    unit: 'alert', payoutPct: 1.00, label: 'Curfew/Strike' },
  CYCLONE:      { threshold: 1,    unit: 'alert', payoutPct: 1.00, label: 'Cyclone Warning' }
};

// STRICT CLAIM RULES
const CLAIM_RULES = {
  MAX_PAID_CLAIMS_PER_POLICY: 3,        // Max 3 paid claims per 7-day policy
  COOLDOWN_HOURS_SAME_TRIGGER: 24,      // 24hr cooldown before same trigger can be claimed again
};

async function seedDemoData() {
  const password = await bcrypt.hash('demo123', 10);
  const adminPassword = await bcrypt.hash('admin123', 10);
  const workerId = uuidv4();
  const adminId = uuidv4();

  // Demo gig worker
  db.workers.push({
    id: workerId,
    name: 'Arjun Kumar',
    phone: '9876543210',
    email: 'arjun@demo.com',
    password,
    platform: 'Swiggy',
    zone: 'Velachery',
    vehicleType: 'Two-Wheeler',
    avgDailyEarning: 850,
    yearsActive: 3,
    sessionCount: 47,
    riskScore: 0.72,
    createdAt: new Date().toISOString(),
    verified: true,
    upiId: 'arjun@upi'
  });

  // Separate admin account
  db.admins.push({
    id: adminId,
    name: 'GigRakshak Admin',
    email: 'admin@gigrakshak.com',
    password: adminPassword,
    role: 'admin',
    createdAt: new Date().toISOString()
  });

  // Active policy for Arjun
  const policyId = uuidv4();
  const policyStart = new Date();
  db.policies.push({
    id: policyId,
    workerId,
    status: 'active',
    zone: 'Velachery',
    platform: 'Swiggy',
    weeklyPremium: 27,
    coverageAmount: 680,
    maxWeeklyPayout: 680 * 3,
    paidClaimsCount: 0,         // tracked against MAX_PAID_CLAIMS_PER_POLICY
    totalPayoutThisWeek: 0,
    startDate: policyStart.toISOString(),
    endDate: new Date(policyStart.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    exclusions: ['War/Terrorism', 'Pandemic (declared)', 'Nuclear Events', 'Vehicle Repairs', 'Health/Life/Accidents'],
    triggers: Object.keys(DISRUPTION_TRIGGERS),
    premiumBreakdown: { basePremium: 15, zoneRiskAdj: 8, platformAdj: 0, experienceDiscount: -2, gst: 6, total: 27 }
  });

  // One historical paid claim (older than 24hr, doesn't affect cooldown)
  db.claims.push({
    id: uuidv4(), workerId, policyId,
    triggerType: 'HEAVY_RAIN', triggerValue: 89.2,
    status: 'paid', claimAmount: 544, payoutAmount: 544,
    filedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    paidAt:  new Date(Date.now() - 5 * 24 * 60 * 60 * 1000 + 8 * 60 * 1000).toISOString(),
    fraudScore: 0.12, fraudChecks: [], fraudDecision: 'APPROVE',
    payoutChannel: 'UPI', upiId: 'arjun@upi',
    description: 'Auto-triggered: Heavy rain 89.2mm/hr exceeded threshold of 64.5mm/hr'
  });

  db.transactions.push({
    id: uuidv4(), workerId, policyId,
    type: 'PREMIUM', amount: -27,
    description: 'Week 1 Premium — Velachery Zone',
    timestamp: policyStart.toISOString(), channel: 'UPI'
  });

  console.log('\n✅  GigRakshak seed data ready');
  console.log('    Worker → phone: 9876543210   | password: demo123');
  console.log('    Admin  → email: admin@gigrakshak.com | password: admin123\n');
}

module.exports = { db, ZONE_RISK, PLATFORM_MULTIPLIER, DISRUPTION_TRIGGERS, CLAIM_RULES, seedDemoData };
