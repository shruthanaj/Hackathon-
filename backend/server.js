const express = require('express');
const cors = require('cors');
const { seedDemoData } = require('./data/db');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.use('/api/auth', require('./routes/auth'));
app.use('/api/policies', require('./routes/policies'));
app.use('/api/disruptions', require('./routes/disruptions'));
app.use('/api/admin', require('./routes/admin').router);

app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'GigRakshak API', version: '2.1', team: 'TrailBytes' }));

async function start() {
  await seedDemoData();
  app.listen(PORT, () => {
    console.log(`🛡️  GigRakshak Backend → http://localhost:${PORT}`);
  });
}
start();
