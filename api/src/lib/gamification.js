'use strict';

// ── XP → Level conversion ─────────────────────────────────────────────────────
// Level thresholds use a triangular progression: xp(n) = 150 * (n-1)*n / 2
// L1=0, L2=150, L3=450, L4=900, L5=1500, L6=2250, …

function xpThresholdForLevel(level) {
  if (level <= 1) return 0;
  return 150 * (level - 1) * level / 2;
}

function levelFromXp(totalXp) {
  let level = 1;
  while (xpThresholdForLevel(level + 1) <= totalXp) {
    level++;
    if (level >= 100) break; // safety cap
  }
  return level;
}

function xpProgressInLevel(totalXp) {
  const level          = levelFromXp(totalXp);
  const currentFloor   = xpThresholdForLevel(level);
  const nextFloor      = xpThresholdForLevel(level + 1);
  const rangeSize      = nextFloor - currentFloor;
  const xpInLevel      = totalXp - currentFloor;
  return {
    level,
    xp_in_level:      xpInLevel,
    xp_to_next_level: rangeSize - xpInLevel,
    xp_range:         rangeSize,
    progress_percent: Math.floor((xpInLevel / rangeSize) * 100),
  };
}

// ── Mastery ───────────────────────────────────────────────────────────────────
// Thresholds: 1 attempt → L1, 5 → L2, 15 → L3
const MASTERY_THRESHOLDS = [0, 1, 5, 15];

function masteryLevelFromAttempts(attempts) {
  let level = 0;
  for (let m = 3; m >= 0; m--) {
    if (attempts >= MASTERY_THRESHOLDS[m]) { level = m; break; }
  }
  return level;
}

// ── Streak ────────────────────────────────────────────────────────────────────
/**
 * Calculates new streak state given the current gamification row and today's date.
 * Returns { newStreak, longestStreak, shieldConsumed }.
 */
function calculateStreak(gam, today) {
  const yesterday = new Date(Date.now() - 86_400_000)
    .toISOString().split('T')[0];

  const lastDate = gam.last_activity_date || null;

  let newStreak    = gam.current_streak;
  let longestStreak = gam.longest_streak;
  let shieldConsumed = false;

  if (lastDate === today) {
    // Already practiced today — no change
  } else if (lastDate === yesterday) {
    newStreak = gam.current_streak + 1;
  } else if (gam.streak_shield_available) {
    // Shield bridges the gap — streak is preserved, shield consumed
    shieldConsumed = true;
    newStreak = gam.current_streak; // unchanged
  } else {
    newStreak = 1; // reset
  }

  if (newStreak > longestStreak) longestStreak = newStreak;

  return { newStreak, longestStreak, shieldConsumed };
}

// ── Badge checking ────────────────────────────────────────────────────────────
/**
 * Checks all un-earned badges against the current practice context.
 * Awards matching badges, deducts XP rewards, returns newly earned list.
 *
 * @param {import('mysql2/promise').PoolConnection} conn
 * @param {string} userId
 * @param {{ newStreak, newLevel, totalSessions, poseId, newMasteryLevel, wasDailyChallenge }} ctx
 */
async function checkAndAwardBadges(conn, userId, ctx) {
  const { randomUUID } = require('crypto');

  const [unearnedBadges] = await conn.query(
    `SELECT b.* FROM badges b
     WHERE b.badge_id NOT IN (
       SELECT badge_id FROM user_badges WHERE user_id = ?
     )`,
    [userId]
  );

  const newlyEarned = [];

  for (const badge of unearnedBadges) {
    let earned = false;

    switch (badge.trigger_type) {

      case 'streak':
        earned = ctx.newStreak >= parseInt(badge.trigger_value, 10);
        break;

      case 'level_up':
        earned = ctx.newLevel >= parseInt(badge.trigger_value, 10);
        break;

      case 'pose_mastered':
        earned = ctx.poseId === badge.trigger_value && ctx.newMasteryLevel >= 3;
        break;

      case 'category_complete':
        if (badge.trigger_value === 'beginner') {
          const [[{ total }]] = await conn.query(
            "SELECT COUNT(*) as total FROM poses WHERE difficulty = 'Beginner'"
          );
          const [[{ done }]] = await conn.query(
            `SELECT COUNT(*) as done FROM user_pose_progress upp
             JOIN poses p ON p.pose_id = upp.pose_id
             WHERE upp.user_id = ? AND p.difficulty = 'Beginner' AND upp.mastery_level >= 1`,
            [userId]
          );
          earned = total > 0 && done >= total;
        }
        break;

      case 'special':
        switch (badge.trigger_value) {
          case 'sessions_1':
            earned = ctx.totalSessions >= 1;
            break;
          case 'sessions_10':
            earned = ctx.totalSessions >= 10;
            break;
          case 'daily_challenge_first':
            earned = ctx.wasDailyChallenge === true;
            break;
          case 'intermediate_first': {
            const [[{ cnt }]] = await conn.query(
              `SELECT COUNT(*) as cnt FROM user_pose_progress upp
               JOIN poses p ON p.pose_id = upp.pose_id
               WHERE upp.user_id = ? AND p.difficulty = 'Intermediate' AND upp.mastery_level >= 1`,
              [userId]
            );
            earned = cnt >= 1;
            break;
          }
        }
        break;
    }

    if (earned) {
      await conn.query(
        'INSERT IGNORE INTO user_badges (id, user_id, badge_id) VALUES (?, ?, ?)',
        [randomUUID(), userId, badge.badge_id]
      );
      // Award badge XP
      if (badge.xp_reward > 0) {
        await conn.query(
          'UPDATE user_gamification SET total_xp = total_xp + ? WHERE user_id = ?',
          [badge.xp_reward, userId]
        );
      }
      newlyEarned.push({
        badge_id:    badge.badge_id,
        name:        badge.name,
        description: badge.description,
        icon_key:    badge.icon_key,
        xp_reward:   badge.xp_reward,
      });
    }
  }

  return newlyEarned;
}

// ── Pose unlock escalation ────────────────────────────────────────────────────
/**
 * Checks whether Intermediate or Advanced pose tiers should be unlocked
 * based on mastery thresholds and account age.
 * Mutates user_pose_progress and user_pose_map accordingly.
 *
 * Returns an array of newly unlocked pose_ids.
 */
async function checkPoseUnlocks(conn, userId) {
  const unlocked = [];

  // ── Intermediate: unlock after 8 Beginner poses at mastery >= 1 ──
  const [[{ beg_mastered }]] = await conn.query(
    `SELECT COUNT(*) as beg_mastered
     FROM user_pose_progress upp
     JOIN poses p ON p.pose_id = upp.pose_id
     WHERE upp.user_id = ? AND p.difficulty = 'Beginner' AND upp.mastery_level >= 1`,
    [userId]
  );

  if (beg_mastered >= 8) {
    const [locked] = await conn.query(
      `SELECT p.pose_id FROM poses p
       LEFT JOIN user_pose_progress upp
         ON upp.pose_id = p.pose_id AND upp.user_id = ?
       WHERE p.difficulty = 'Intermediate'
         AND (upp.is_unlocked = FALSE OR upp.is_unlocked IS NULL)`,
      [userId]
    );
    for (const { pose_id } of locked) {
      await conn.query(
        `INSERT INTO user_pose_progress (progress_id, user_id, pose_id, is_unlocked)
         VALUES (UUID(), ?, ?, TRUE)
         ON DUPLICATE KEY UPDATE is_unlocked = TRUE`,
        [userId, pose_id]
      );
      unlocked.push(pose_id);
    }
    if (locked.length) {
      await conn.query(
        `UPDATE user_pose_map SET is_locked = FALSE
         WHERE user_id = ? AND pose_id IN (?)`,
        [userId, locked.map(r => r.pose_id)]
      );
    }
  }

  // ── Advanced: unlock after 5 Intermediate at mastery >= 1 AND account >= 30 days ──
  const [[{ account_days }]] = await conn.query(
    'SELECT DATEDIFF(NOW(), created_at) as account_days FROM users WHERE user_id = ?',
    [userId]
  );

  if (account_days >= 30) {
    const [[{ int_mastered }]] = await conn.query(
      `SELECT COUNT(*) as int_mastered
       FROM user_pose_progress upp
       JOIN poses p ON p.pose_id = upp.pose_id
       WHERE upp.user_id = ? AND p.difficulty = 'Intermediate' AND upp.mastery_level >= 1`,
      [userId]
    );

    if (int_mastered >= 5) {
      const [locked] = await conn.query(
        `SELECT p.pose_id FROM poses p
         LEFT JOIN user_pose_progress upp
           ON upp.pose_id = p.pose_id AND upp.user_id = ?
         WHERE p.difficulty = 'Advanced'
           AND (upp.is_unlocked = FALSE OR upp.is_unlocked IS NULL)`,
        [userId]
      );
      for (const { pose_id } of locked) {
        await conn.query(
          `INSERT INTO user_pose_progress (progress_id, user_id, pose_id, is_unlocked)
           VALUES (UUID(), ?, ?, TRUE)
           ON DUPLICATE KEY UPDATE is_unlocked = TRUE`,
          [userId, pose_id]
        );
        unlocked.push(pose_id);
      }
      if (locked.length) {
        await conn.query(
          `UPDATE user_pose_map SET is_locked = FALSE
           WHERE user_id = ? AND pose_id IN (?)`,
          [userId, locked.map(r => r.pose_id)]
        );
      }
    }
  }

  return unlocked;
}

module.exports = {
  xpThresholdForLevel,
  levelFromXp,
  xpProgressInLevel,
  masteryLevelFromAttempts,
  calculateStreak,
  checkAndAwardBadges,
  checkPoseUnlocks,
  MASTERY_THRESHOLDS,
};
