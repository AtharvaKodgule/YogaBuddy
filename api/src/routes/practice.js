'use strict';
const { Router }  = require('express');
const { randomUUID } = require('crypto');
const pool        = require('../db');
const requireAuth = require('../middleware/requireAuth');
const {
  levelFromXp,
  masteryLevelFromAttempts,
  calculateStreak,
  checkAndAwardBadges,
  checkPoseUnlocks,
} = require('../lib/gamification');

const router = Router();
router.use(requireAuth);

// ── POST /api/practice/complete ───────────────────────────────────────────────
router.post('/complete', async (req, res, next) => {
  const { pose_id, duration_seconds, feedback_score } = req.body;
  const userId = req.user.user_id;

  // Input validation
  if (!pose_id || typeof duration_seconds !== 'number' || duration_seconds < 1) {
    return res.status(422).json({ error: 'pose_id and duration_seconds (>0) are required' });
  }
  if (feedback_score !== undefined && (feedback_score < 1 || feedback_score > 5)) {
    return res.status(422).json({ error: 'feedback_score must be 1–5' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Verify pose exists
    const [[pose]] = await conn.query(
      'SELECT pose_id FROM poses WHERE pose_id = ?', [pose_id]
    );
    if (!pose) {
      await conn.rollback();
      return res.status(404).json({ error: `Pose '${pose_id}' not found` });
    }

    // 2. Check today's daily challenge
    const today = new Date().toISOString().split('T')[0];
    const [[challenge]] = await conn.query(
      'SELECT * FROM daily_challenges WHERE challenge_date = ?', [today]
    );
    const wasDailyChallenge = !!(challenge && challenge.pose_id === pose_id);
    const xpMultiplier = wasDailyChallenge ? parseFloat(challenge.xp_multiplier) : 1.0;

    // 3. XP earned
    const baseXp   = Math.floor(duration_seconds / 10);
    const xpEarned = Math.floor(baseXp * xpMultiplier);

    // 4. Insert practice session
    const sessionId = randomUUID();
    await conn.query(
      `INSERT INTO practice_sessions
         (session_id, user_id, pose_id, duration_seconds, feedback_score,
          xp_earned, was_daily_challenge)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [sessionId, userId, pose_id, duration_seconds,
       feedback_score ?? null, xpEarned, wasDailyChallenge]
    );

    // 5. Fetch current gamification state
    const [[gam]] = await conn.query(
      'SELECT * FROM user_gamification WHERE user_id = ?', [userId]
    );
    if (!gam) {
      // Ensure row exists (safety — register should have created it)
      await conn.query('INSERT IGNORE INTO user_gamification (user_id) VALUES (?)', [userId]);
    }
    const gamRow = gam || { total_xp: 0, current_level: 1, current_streak: 0,
                             longest_streak: 0, streak_shield_available: false,
                             last_activity_date: null };

    // 6. Streak calculation
    const { newStreak, longestStreak, shieldConsumed } = calculateStreak(gamRow, today);

    // 7. Update gamification
    const newTotalXp = (gamRow.total_xp || 0) + xpEarned;
    const newLevel   = levelFromXp(newTotalXp);

    await conn.query(
      `UPDATE user_gamification SET
         total_xp               = ?,
         current_level          = ?,
         current_streak         = ?,
         longest_streak         = ?,
         streak_shield_available = IF(?, FALSE, streak_shield_available),
         last_activity_date     = ?,
         updated_at             = CURRENT_TIMESTAMP
       WHERE user_id = ?`,
      [newTotalXp, newLevel, newStreak, longestStreak,
       shieldConsumed, today, userId]
    );

    // 8. Upsert user_pose_progress — increment attempts, update mastery
    await conn.query(
      `INSERT INTO user_pose_progress
         (progress_id, user_id, pose_id, attempts, is_unlocked, last_practiced)
       VALUES (UUID(), ?, ?, 1, TRUE, CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE
         attempts       = attempts + 1,
         is_unlocked    = TRUE,
         last_practiced = CURRENT_TIMESTAMP`,
      [userId, pose_id]
    );

    const [[progress]] = await conn.query(
      'SELECT attempts FROM user_pose_progress WHERE user_id = ? AND pose_id = ?',
      [userId, pose_id]
    );
    const newMasteryLevel = masteryLevelFromAttempts(progress.attempts);
    await conn.query(
      'UPDATE user_pose_progress SET mastery_level = ? WHERE user_id = ? AND pose_id = ?',
      [newMasteryLevel, userId, pose_id]
    );

    // 9. Total session count
    const [[{ totalSessions }]] = await conn.query(
      'SELECT COUNT(*) as totalSessions FROM practice_sessions WHERE user_id = ?',
      [userId]
    );

    // 10. Check and award badges
    const ctx = { newStreak, newLevel, totalSessions, poseId: pose_id,
                  newMasteryLevel, wasDailyChallenge };
    const newlyEarnedBadges = await checkAndAwardBadges(conn, userId, ctx);

    // Recalculate XP/level if badge XP was awarded
    const badgeXp    = newlyEarnedBadges.reduce((s, b) => s + (b.xp_reward || 0), 0);
    const finalXp    = newTotalXp + badgeXp;
    const finalLevel = badgeXp > 0 ? levelFromXp(finalXp) : newLevel;
    if (badgeXp > 0) {
      await conn.query(
        'UPDATE user_gamification SET total_xp = ?, current_level = ? WHERE user_id = ?',
        [finalXp, finalLevel, userId]
      );
    }

    // 11. Check for pose unlocks
    const unlockedPoses = await checkPoseUnlocks(conn, userId);

    await conn.commit();

    return res.json({
      xp_earned:           xpEarned,
      new_total_xp:        finalXp,
      new_level:           finalLevel,
      new_streak:          newStreak,
      longest_streak:      longestStreak,
      was_daily_challenge: wasDailyChallenge,
      xp_multiplier:       xpMultiplier,
      shield_consumed:     shieldConsumed,
      new_mastery_level:   newMasteryLevel,
      newly_earned_badges: newlyEarnedBadges,
      unlocked_poses:      unlockedPoses,
    });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

module.exports = router;
