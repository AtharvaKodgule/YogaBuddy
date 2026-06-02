'use strict';
require('dotenv').config();
const express   = require('express');
const cors      = require('cors');

const authRoutes           = require('./routes/auth');
const profileRoutes        = require('./routes/profile');
const practiceRoutes       = require('./routes/practice');
const userRoutes           = require('./routes/user');
const sequencesRoutes      = require('./routes/sequences');
const dailyChallengeRoutes = require('./routes/dailyChallenge');

const app = express();

// ── CORS ─────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));

// ── Body parsing ─────────────────────────────────────────────
app.use(express.json({ limit: '256kb' }));

// ── Routes ───────────────────────────────────────────────────
app.use('/api/auth',            authRoutes);
app.use('/api/profile',         profileRoutes);
app.use('/api/practice',        practiceRoutes);
app.use('/api/user',            userRoutes);
app.use('/api/sequences',       sequencesRoutes);
app.use('/api/daily-challenge', dailyChallengeRoutes);

// ── Health check ─────────────────────────────────────────────
app.get('/api/health', (_req, res) =>
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
);

// ── 404 ──────────────────────────────────────────────────────
app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));

// ── Global error handler ─────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error('[API Error]', err.message || err);
  res.status(err.statusCode || 500).json({
    error: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// ── Start ─────────────────────────────────────────────────────
const PORT = parseInt(process.env.PORT || '3001', 10);
app.listen(PORT, () => {
  console.log(`[YogaBuddy API] http://localhost:${PORT}`);
});
