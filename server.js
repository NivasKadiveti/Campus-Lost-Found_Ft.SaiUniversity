// server.js - application entry point
require('dotenv').config();

const path = require('path');
const express = require('express');
const helmet = require('helmet');

const connectDB = require('./config/db');
const { CATEGORIES, LOCATION_GROUPS, CUSTOM_FEATURES } = require('./config/constants');
const { apiNotFound, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const itemRoutes = require('./routes/itemRoutes');
const claimRoutes = require('./routes/claimRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();

app.set('trust proxy', 1); // needed behind Render/Railway proxies so rate limiting sees the real IP

// Security headers. "upgrade-insecure-requests" is switched off so http://localhost works in Safari.
app.use(
  helmet({
    contentSecurityPolicy: { useDefaults: true, directives: { 'upgrade-insecure-requests': null } }
  })
);
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false }));

// Serve the frontend (HTML/CSS/JS and uploaded images)
app.use(express.static(path.join(__dirname, 'public')));

// Which custom feature is switched on (set CUSTOM_FEATURE in .env)
const customFeature = CUSTOM_FEATURES.includes(process.env.CUSTOM_FEATURE)
  ? process.env.CUSTOM_FEATURE
  : 'date-sorting';

app.get('/api/health', (req, res) => res.json({ success: true, status: 'ok' }));
app.get('/api/config', (req, res) =>
  res.json({ success: true, customFeature, categories: CATEGORIES, locationGroups: LOCATION_GROUPS })
);

app.use('/api/auth', authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/claims', claimRoutes);
app.use('/api/admin', adminRoutes);

app.use('/api', apiNotFound);
app.use(errorHandler);

async function start() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
    throw new Error('JWT_SECRET is missing or too short. Set a long random value in .env.');
  }
  await connectDB();
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Server running on http://localhost:${port} (custom feature: ${customFeature})`));
}

start().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
