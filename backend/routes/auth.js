const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { db, ZONE_RISK, PLATFORM_MULTIPLIER } = require('../data/db');
const { JWT_SECRET } = require('../middleware/auth');

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, phone, email, password, platform, zone, vehicleType, avgDailyEarning, yearsActive, upiId } = req.body;

    if (!name || !phone || !password || !platform || !zone) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const existing = db.workers.find(w => w.phone === phone);
    if (existing) return res.status(409).json({ error: 'Phone number already registered' });

    const hashedPassword = await bcrypt.hash(password, 10);
    const workerId = uuidv4();

    // AI Risk Score calculation (simulated ML model)
    const zoneRisk = ZONE_RISK[zone]?.floodRisk || 0.5;
    const experienceFactor = Math.min(yearsActive / 5, 1);
    const earningsFactor = avgDailyEarning > 800 ? 0.8 : 1.0;
    const riskScore = parseFloat((zoneRisk * 0.5 + (1 - experienceFactor) * 0.3 + earningsFactor * 0.2).toFixed(2));

    const worker = {
      id: workerId,
      name,
      phone,
      email: email || '',
      password: hashedPassword,
      platform,
      zone,
      vehicleType: vehicleType || 'Two-Wheeler',
      avgDailyEarning: parseInt(avgDailyEarning) || 700,
      yearsActive: parseInt(yearsActive) || 1,
      sessionCount: 0,
      riskScore,
      createdAt: new Date().toISOString(),
      verified: true,
      bankAccount: '',
      upiId: upiId || `${phone}@upi`
    };

    db.workers.push(worker);

    const token = jwt.sign({ id: workerId, phone }, JWT_SECRET, { expiresIn: '7d' });
    const { password: _, ...workerData } = worker;

    res.status(201).json({ token, worker: workerData, message: 'Registration successful!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { phone, password } = req.body;
    const worker = db.workers.find(w => w.phone === phone);
    if (!worker) return res.status(404).json({ error: 'Worker not found' });

    const valid = await bcrypt.compare(password, worker.password);
    if (!valid) return res.status(401).json({ error: 'Invalid password' });

    // Increment session count (used for fraud detection)
    worker.sessionCount += 1;

    const token = jwt.sign({ id: worker.id, phone }, JWT_SECRET, { expiresIn: '7d' });
    const { password: _, ...workerData } = worker;

    res.json({ token, worker: workerData });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
