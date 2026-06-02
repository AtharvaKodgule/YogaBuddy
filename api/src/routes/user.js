'use strict';
const { Router }  = require('express');
const pool        = require('../db');
const requireAuth = require('../middleware/requireAuth');

const router = Router();
router.use(requireAuth);

// ── GET /api/user/map ─────────────────────────────────────────────────────────
router.get('/map', async (req, res, next) => {
  const userId = req.user.user_id;
  try {
    // Check whether a map exists
    const [[mapCount]] = await pool.query(
      'SELECT COUNT(*) as cnt FROM user_pose_map WHERE user_id = ?', [userId]
    );
    if (mapCount.cnt === 0) {
      return res.json({ map_ready: false });
    }

    // Full map: poses joined with progress
    const [poses] = await pool.query(
      `SELECT
         upm.pose_id,
         upm.priority_score,
         upm.recommended_order,
         upm.is_recommended,
         upm.is_locked,
         upm.reason_tags,
         upm.warning_message,
         upm.recalculated_at,
         p.sanskrit,
         p.english,
         p.difficulty,
         p.benefit_tags,
         p.contraindications,
         p.avg_duration_seconds,
         p.description,
         COALESCE(upp.mastery_level, 0)  AS mastery_level,
         COALESCE(upp.attempts, 0)       AS attempts,
         COALESCE(upp.is_favourite, 0)   AS is_favourite,
         COALESCE(upp.is_unlocked, 0)    AS is_unlocked,
         upp.last_practiced
       FROM user_pose_map upm
       JOIN poses p ON p.pose_id = upm.pose_id
       LEFT JOIN user_pose_progress upp
         ON upp.pose_id = upm.pose_id AND upp.user_id = upm.user_id
       WHERE upm.user_id = ?
       ORDER BY upm.recommended_order ASC`,
      [userId]
    );

    // Parse JSON columns that mysql2 might return as strings
    for (const p of poses) {
      if (typeof p.benefit_tags    === 'string') p.benefit_tags    = JSON.parse(p.benefit_tags);
      if (typeof p.contraindications === 'string') p.contraindications = JSON.parse(p.contraindications);
      if (typeof p.reason_tags     === 'string') p.reason_tags     = JSON.parse(p.reason_tags);
      p.is_recommended = !!p.is_recommended;
      p.is_locked      = !!p.is_locked;
      p.is_favourite   = !!p.is_favourite;
      p.is_unlocked    = !!p.is_unlocked;
    }

    // Gamification state
    const [[gam]] = await pool.query(
      `SELECT total_xp, current_level, current_streak, longest_streak,
              streak_shield_available
       FROM user_gamification WHERE user_id = ?`,
      [userId]
    );

    // Today's daily challenge
    const today = new Date().toISOString().split('T')[0];
    const [[dc]] = await pool.query(
      'SELECT pose_id, xp_multiplier FROM daily_challenges WHERE challenge_date = ?',
      [today]
    );

    return res.json({
      map_ready:       true,
      poses,
      gamification:    gam || {},
      daily_challenge: dc  || null,
    });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/user/profile ─────────────────────────────────────────────────────
router.get('/profile', async (req, res, next) => {
  const userId = req.user.user_id;
  try {
    const [[profile]] = await pool.query(
      'SELECT * FROM user_profile WHERE user_id = ?', [userId]
    );
    if (!profile) {
      return res.status(404).json({ error: 'Profile not found' });
    }
    if (typeof profile.health_conditions === 'string') {
      profile.health_conditions = JSON.parse(profile.health_conditions);
    }
    return res.json(profile);
  } catch (err) {
    next(err);
  }
});

// ── GET /api/user/badges ──────────────────────────────────────────────────────
router.get('/badges', async (req, res, next) => {
  const userId = req.user.user_id;
  try {
    const [badges] = await pool.query(
      `SELECT
         b.badge_id,
         b.name,
         b.description,
         b.icon_key,
         b.xp_reward,
         ub.earned_at
       FROM user_badges ub
       JOIN badges b ON b.badge_id = ub.badge_id
       WHERE ub.user_id = ?
       ORDER BY ub.earned_at DESC`,
      [userId]
    );
    return res.json({ badges });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
