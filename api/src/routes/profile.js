'use strict';
const { Router }  = require('express');
const { body, validationResult } = require('express-validator');
const pool        = require('../db');
const requireAuth = require('../middleware/requireAuth');
const { calculatePersonalizedMap } = require('../lib/personalization');

const router = Router();
router.use(requireAuth);

// ── Validation rules ──────────────────────────────────────────────────────────
const profileRules = [
  body('fitness_level').isIn(['beginner','moderate','active'])
    .withMessage('fitness_level must be beginner, moderate, or active'),
  body('flexibility_level').isInt({ min: 1, max: 5 })
    .withMessage('flexibility_level must be 1–5'),
  body('experience_years').isIn(['none','less_than_1','one_to_three','three_plus'])
    .withMessage('Invalid experience_years'),
  body('primary_goal').isIn(['weight_loss','stress_relief','strength','flexibility','balance'])
    .withMessage('Invalid primary_goal'),
  body('health_conditions').isArray()
    .withMessage('health_conditions must be an array'),
  body('available_minutes').isInt({ min: 5, max: 120 })
    .withMessage('available_minutes must be 5–120'),
  body('preferred_units').isIn(['metric','imperial'])
    .withMessage('preferred_units must be metric or imperial'),
  body('height_cm').optional({ nullable: true }).isFloat({ min: 50, max: 300 })
    .withMessage('height_cm out of range'),
  body('weight_kg').optional({ nullable: true }).isFloat({ min: 20, max: 500 })
    .withMessage('weight_kg out of range'),
  body('age').optional({ nullable: true }).isInt({ min: 5, max: 120 })
    .withMessage('age out of range'),
  body('gender').optional({ nullable: true })
    .isIn(['male','female','non_binary','prefer_not_to_say'])
    .withMessage('Invalid gender'),
];

// ── POST /api/profile/save ────────────────────────────────────────────────────
router.post('/save', profileRules, async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({ errors: errors.array() });
  }

  const userId = req.user.user_id;
  const {
    height_cm, weight_kg, age, gender,
    fitness_level, flexibility_level, experience_years,
    primary_goal, health_conditions, available_minutes, preferred_units,
  } = req.body;

  try {
    // 1. Upsert user_profile
    await pool.query(
      `INSERT INTO user_profile
         (user_id, height_cm, weight_kg, age, gender, fitness_level,
          flexibility_level, experience_years, primary_goal,
          health_conditions, available_minutes, preferred_units,
          profile_completed_at, last_recalculated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE
         height_cm            = VALUES(height_cm),
         weight_kg            = VALUES(weight_kg),
         age                  = VALUES(age),
         gender               = VALUES(gender),
         fitness_level        = VALUES(fitness_level),
         flexibility_level    = VALUES(flexibility_level),
         experience_years     = VALUES(experience_years),
         primary_goal         = VALUES(primary_goal),
         health_conditions    = VALUES(health_conditions),
         available_minutes    = VALUES(available_minutes),
         preferred_units      = VALUES(preferred_units),
         profile_completed_at = COALESCE(profile_completed_at, CURRENT_TIMESTAMP),
         last_recalculated_at = CURRENT_TIMESTAMP`,
      [
        userId, height_cm ?? null, weight_kg ?? null, age ?? null, gender ?? null,
        fitness_level, flexibility_level, experience_years, primary_goal,
        JSON.stringify(health_conditions), available_minutes, preferred_units,
      ]
    );

    // 2. Initialise user_pose_progress for all 25 poses
    //    Unlock logic based on declared experience
    const [poses] = await pool.query('SELECT pose_id, difficulty FROM poses');
    const unlockAll = experience_years !== 'none';

    const progressRows = poses.map(p => {
      const isUnlocked =
        p.difficulty === 'Beginner' ||
        (unlockAll && p.difficulty === 'Intermediate') ||
        (experience_years === 'three_plus' && p.difficulty === 'Advanced');
      return [userId, p.pose_id, isUnlocked ? 1 : 0];
    });

    // Bulk insert — ignore duplicates (user may have existing progress)
    for (const [uid, poseId, isUnlocked] of progressRows) {
      await pool.query(
        `INSERT INTO user_pose_progress (progress_id, user_id, pose_id, is_unlocked)
         VALUES (UUID(), ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           is_unlocked = GREATEST(is_unlocked, VALUES(is_unlocked))`,
        [uid, poseId, isUnlocked]
      );
    }

    // 3. Ensure gamification row exists
    await pool.query(
      'INSERT IGNORE INTO user_gamification (user_id) VALUES (?)',
      [userId]
    );

    // 4. Calculate personalised map (async within same request for data consistency)
    const profile = {
      fitness_level, flexibility_level, experience_years,
      primary_goal, health_conditions, available_minutes,
    };
    await calculatePersonalizedMap(userId, profile, pool);

    return res.json({ success: true, map_ready: true });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/profile/recalculate ─────────────────────────────────────────────
router.post('/recalculate', async (req, res, next) => {
  const userId = req.user.user_id;
  try {
    const [[profile]] = await pool.query(
      'SELECT * FROM user_profile WHERE user_id = ?', [userId]
    );
    if (!profile) {
      return res.status(404).json({ error: 'Profile not found — complete onboarding first' });
    }

    await calculatePersonalizedMap(userId, profile, pool);

    const [[updated]] = await pool.query(
      'SELECT last_recalculated_at FROM user_profile WHERE user_id = ?', [userId]
    );
    return res.json({
      map_updated:      true,
      recalculated_at:  updated.last_recalculated_at,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
