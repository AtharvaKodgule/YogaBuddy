'use strict';
const { Router }     = require('express');
const { randomUUID } = require('crypto');
const pool           = require('../db');
const requireAuth    = require('../middleware/requireAuth');

const router = Router();
router.use(requireAuth);

// Difficulty rank for auto-difficulty calculation
const DIFF_RANK = { Beginner: 1, Intermediate: 2, Advanced: 3 };
const RANK_DIFF = { 1: 'Beginner', 2: 'Intermediate', 3: 'Advanced' };

// ── POST /api/sequences/save ──────────────────────────────────────────────────
router.post('/save', async (req, res, next) => {
  const userId = req.user.user_id;
  const { name, pose_ids } = req.body;

  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    return res.status(422).json({ error: 'name is required' });
  }
  if (!Array.isArray(pose_ids) || pose_ids.length === 0) {
    return res.status(422).json({ error: 'pose_ids must be a non-empty array' });
  }

  try {
    // Validate all pose_ids exist
    const [found] = await pool.query(
      'SELECT pose_id, difficulty FROM poses WHERE pose_id IN (?)',
      [pose_ids]
    );
    if (found.length !== pose_ids.length) {
      const missing = pose_ids.filter(id => !found.find(p => p.pose_id === id));
      return res.status(422).json({ error: 'Unknown pose_ids', missing });
    }

    // Auto-detect difficulty from highest-tier pose in sequence
    const maxRank = found.reduce((m, p) => Math.max(m, DIFF_RANK[p.difficulty] || 1), 1);
    const autoDifficulty = RANK_DIFF[maxRank] || 'Beginner';

    const sequenceId = randomUUID();
    await pool.query(
      `INSERT INTO user_sequences
         (sequence_id, user_id, name, pose_ids, auto_difficulty)
       VALUES (?, ?, ?, ?, ?)`,
      [sequenceId, userId, name.trim(), JSON.stringify(pose_ids), autoDifficulty]
    );

    // Check and award first-sequence badge
    const [[{ seq_count }]] = await pool.query(
      'SELECT COUNT(*) as seq_count FROM user_sequences WHERE user_id = ?', [userId]
    );
    if (seq_count === 1) {
      await pool.query(
        `INSERT IGNORE INTO user_badges (id, user_id, badge_id) VALUES (UUID(), ?, 'first_sequence')`,
        [userId]
      );
      // Award badge XP
      await pool.query(
        `UPDATE user_gamification SET total_xp = total_xp +
           (SELECT xp_reward FROM badges WHERE badge_id = 'first_sequence')
         WHERE user_id = ?`,
        [userId]
      );
    }

    return res.status(201).json({
      sequence_id:     sequenceId,
      name:            name.trim(),
      pose_ids,
      auto_difficulty: autoDifficulty,
      times_completed: 0,
    });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/sequences ────────────────────────────────────────────────────────
router.get('/', async (req, res, next) => {
  const userId = req.user.user_id;
  try {
    const [sequences] = await pool.query(
      `SELECT sequence_id, name, pose_ids, auto_difficulty, times_completed, created_at
       FROM user_sequences WHERE user_id = ? ORDER BY created_at DESC`,
      [userId]
    );
    for (const s of sequences) {
      if (typeof s.pose_ids === 'string') s.pose_ids = JSON.parse(s.pose_ids);
    }
    return res.json({ sequences });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
