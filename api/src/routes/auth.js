'use strict';
const { Router }   = require('express');
const bcrypt       = require('bcrypt');
const jwt          = require('jsonwebtoken');
const { randomUUID } = require('crypto');
const pool         = require('../db');

const router = Router();

// ── Token helpers ─────────────────────────────────────────────────────────────
function signAccessToken(user_id, email) {
  return jwt.sign(
    { user_id, email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRES || '15m' }
  );
}

function signRefreshToken(user_id) {
  return jwt.sign(
    { user_id, type: 'refresh' },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES || '7d' }
  );
}

// ── POST /api/auth/register ───────────────────────────────────────────────────
router.post('/register', async (req, res, next) => {
  try {
    const { email, password, display_name } = req.body;

    if (!email || !password || !display_name) {
      return res.status(422).json({ error: 'email, password, and display_name are required' });
    }
    if (password.length < 6) {
      return res.status(422).json({ error: 'Password must be at least 6 characters' });
    }

    // Check for existing account
    const [[existing]] = await pool.query(
      'SELECT user_id FROM users WHERE email = ?', [email.toLowerCase().trim()]
    );
    if (existing) {
      return res.status(409).json({ error: 'An account with that email already exists' });
    }

    const userId      = randomUUID();
    const passwordHash = await bcrypt.hash(password, 12);
    const refreshToken = signRefreshToken(userId);
    const refreshHash  = await bcrypt.hash(refreshToken, 10);

    // Atomic: insert user + gamification row
    await pool.query(
      `INSERT INTO users (user_id, email, password_hash, display_name, refresh_token_hash)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, email.toLowerCase().trim(), passwordHash, display_name.trim(), refreshHash]
    );
    await pool.query(
      'INSERT INTO user_gamification (user_id) VALUES (?)',
      [userId]
    );

    const accessToken = signAccessToken(userId, email);

    return res.status(201).json({
      access_token:  accessToken,
      refresh_token: refreshToken,
      user: { user_id: userId, email, display_name: display_name.trim() },
    });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/auth/login ──────────────────────────────────────────────────────
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(422).json({ error: 'email and password are required' });
    }

    const [[user]] = await pool.query(
      'SELECT user_id, email, display_name, password_hash, auth_provider FROM users WHERE email = ?',
      [email.toLowerCase().trim()]
    );

    // Non-existent account vs wrong password — distinct messages
    if (!user) {
      return res.status(401).json({ error: 'No account found with that email', code: 'USER_NOT_FOUND' });
    }
    if (user.auth_provider === 'google') {
      return res.status(401).json({ error: 'This account uses Google sign-in', code: 'WRONG_PROVIDER' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Incorrect password', code: 'WRONG_PASSWORD' });
    }

    const refreshToken = signRefreshToken(user.user_id);
    const refreshHash  = await bcrypt.hash(refreshToken, 10);

    await pool.query(
      'UPDATE users SET last_login = CURRENT_TIMESTAMP, refresh_token_hash = ? WHERE user_id = ?',
      [refreshHash, user.user_id]
    );

    const accessToken = signAccessToken(user.user_id, user.email);

    return res.json({
      access_token:  accessToken,
      refresh_token: refreshToken,
      user: { user_id: user.user_id, email: user.email, display_name: user.display_name },
    });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/auth/refresh ────────────────────────────────────────────────────
router.post('/refresh', async (req, res, next) => {
  try {
    const { refresh_token } = req.body;
    if (!refresh_token) {
      return res.status(422).json({ error: 'refresh_token is required' });
    }

    let payload;
    try {
      payload = jwt.verify(refresh_token, process.env.JWT_REFRESH_SECRET);
    } catch (e) {
      return res.status(401).json({ error: 'Invalid or expired refresh token' });
    }

    if (payload.type !== 'refresh') {
      return res.status(401).json({ error: 'Invalid token type' });
    }

    const [[user]] = await pool.query(
      'SELECT user_id, email, refresh_token_hash FROM users WHERE user_id = ?',
      [payload.user_id]
    );
    if (!user) return res.status(401).json({ error: 'User not found' });

    const valid = await bcrypt.compare(refresh_token, user.refresh_token_hash);
    if (!valid) return res.status(401).json({ error: 'Refresh token has been revoked' });

    const accessToken = signAccessToken(user.user_id, user.email);
    return res.json({ access_token: accessToken });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/auth/validate  (called by AuthContext on page load) ───────────────
// Accepts: Authorization: Bearer <access_token>
// Returns the user object if the token is valid.
router.get('/validate', async (req, res) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }
  const token = header.slice(7);
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const [[user]] = await pool.query(
      'SELECT user_id, email, display_name FROM users WHERE user_id = ?',
      [payload.user_id]
    );
    if (!user) return res.status(401).json({ error: 'User not found' });
    return res.json({
      success: true,
      user: { user_id: user.user_id, email: user.email, displayName: user.display_name },
    });
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired', code: 'TOKEN_EXPIRED' });
    }
    return res.status(401).json({ error: 'Invalid token' });
  }
});

module.exports = router;
