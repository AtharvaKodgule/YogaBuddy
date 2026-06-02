'use strict';
const { Router }  = require('express');
const pool        = require('../db');
const requireAuth = require('../middleware/requireAuth');

const router = Router();
router.use(requireAuth);

// Beginner poses are appropriate as fallback daily challenges
const FALLBACK_POSES = [
  'virbhadrasana', 'adho-mukha-svanasana', 'vriksasana',
  'utkatasana', 'setu-bandhasana', 'bhujangasana',
  'navasana', 'anjaneyasana', 'utthita-trikonasana', 'malasana',
];

// ── GET /api/daily-challenge/today ────────────────────────────────────────────
router.get('/today', async (req, res, next) => {
  const today = new Date().toISOString().split('T')[0];
  try {
    let [[challenge]] = await pool.query(
      `SELECT dc.challenge_date, dc.pose_id, dc.xp_multiplier,
              p.english, p.sanskrit, p.difficulty, p.benefit_tags,
              p.avg_duration_seconds
       FROM daily_challenges dc
       JOIN poses p ON p.pose_id = dc.pose_id
       WHERE dc.challenge_date = ?`,
      [today]
    );

    // Auto-generate if no row exists for today
    if (!challenge) {
      const randomPose = FALLBACK_POSES[Math.floor(Math.random() * FALLBACK_POSES.length)];
      await pool.query(
        `INSERT IGNORE INTO daily_challenges (challenge_date, pose_id, xp_multiplier)
         VALUES (?, ?, 2.0)`,
        [today, randomPose]
      );
      [[challenge]] = await pool.query(
        `SELECT dc.challenge_date, dc.pose_id, dc.xp_multiplier,
                p.english, p.sanskrit, p.difficulty, p.benefit_tags,
                p.avg_duration_seconds
         FROM daily_challenges dc
         JOIN poses p ON p.pose_id = dc.pose_id
         WHERE dc.challenge_date = ?`,
        [today]
      );
    }

    if (typeof challenge.benefit_tags === 'string') {
      challenge.benefit_tags = JSON.parse(challenge.benefit_tags);
    }

    // Check if current user has already completed today's challenge
    const userId = req.user.user_id;
    const [[{ completed }]] = await pool.query(
      `SELECT COUNT(*) as completed FROM practice_sessions
       WHERE user_id = ? AND pose_id = ? AND was_daily_challenge = TRUE
         AND DATE(completed_at) = ?`,
      [userId, challenge.pose_id, today]
    );

    return res.json({ ...challenge, already_completed: completed > 0 });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
