'use strict';

/**
 * @fileoverview personalizationService.js — YogaBuddy Personalisation Engine
 *
 * Exports two functions:
 *
 *   1. calculatePersonalizedMap(userProfile, fullPosesList)
 *      Pure scoring function — no DB access. Accepts profile + poses,
 *      returns a ranked, annotated array. Use this for testing or embedding
 *      in any context that already has the data in memory.
 *
 *   2. recalculateAndPersist(userId, profile, pool)          [default integration]
 *      Fetches poses + progress from DB, runs the scorer, bulk-upserts
 *      user_pose_map, and stamps last_recalculated_at. Called by profile.js.
 */

'use strict';

const { randomUUID } = require('crypto');

// ─────────────────────────────────────────────────────────────────────────────
//  Internal constants
// ─────────────────────────────────────────────────────────────────────────────

/** Inversion poses that are dangerous with hypertension. */
const HYPERTENSION_INVERSIONS = new Set([
  'vrischikasana',
  'adho-mukha-svanasana',
  'adho_mukha_svanasana',
  'ardha-chandrasana',
  'ardha_chandrasana',
  'ardha_chandrasana_right',
  'urdhva-mukha-svanasana',
  'upward_dog',
]);

/** Low-impact poses explicitly recommended for obese BMI bracket. */
const OBESE_SAFE_POSES = new Set([
  'sukhasana',
  'chakravakasana',   // cow_pose
  'cow_pose',
  'makarasana',
  'setu-bandhasana',
  'setu_bandhasana',
]);

/** Low-impact poses boosted for users over 50. */
const SENIOR_SAFE_POSES = new Set([
  'sukhasana',
  'dandasana',
  'makarasana',
]);

/** Difficulty ordering used for locked-pose sort fallback. */
const DIFFICULTY_ORDER = { Beginner: 0, Intermediate: 1, Advanced: 2 };

// ─────────────────────────────────────────────────────────────────────────────
//  Helper utilities
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Safely parse a value that may already be an array or a JSON string.
 * @param {any} val
 * @returns {string[]}
 */
function toArray(val) {
  if (Array.isArray(val)) return val;
  if (typeof val === 'string' && val.startsWith('[')) {
    try { return JSON.parse(val); } catch { return []; }
  }
  return [];
}

/**
 * Calculate BMI from weight (kg) and height (cm).
 * @param {number} weight_kg
 * @param {number} height_cm
 * @returns {number}
 */
function calcBMI(weight_kg, height_cm) {
  if (!weight_kg || !height_cm || height_cm <= 0) return 22; // assume healthy
  const h = height_cm / 100;
  return weight_kg / (h * h);
}

/**
 * Clamp a number between min and max (inclusive).
 */
function clamp(value, min = 0, max = 100) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Pretty-print a goal key as a readable label.
 * e.g. 'weight_loss' → 'Weight Loss'
 */
function goalLabel(goal) {
  return goal
    .split('_')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

// ─────────────────────────────────────────────────────────────────────────────
//  STEP 1 — BMI Scoring
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Apply BMI-derived score adjustments.
 * Mutates the `adjustments` object and appends to `reasonTags`.
 *
 * @param {object} ctx        - { bmi, pose, benefitTags, score }
 * @returns {{ delta: number, reasons: string[], forcedMin: number|null }}
 */
function applyBMIScoring(bmi, pose, benefitTags) {
  let delta = 0;
  const reasons = [];
  let forcedMin = null;

  if (bmi < 18.5) {
    // Underweight — promote strength & stress relief, de-prioritise inversions
    if (benefitTags.includes('strength')) {
      delta += 15;
      reasons.push('Builds strength for your profile');
    }
    if (benefitTags.includes('stress_relief')) {
      delta += 10;
      reasons.push('Supports stress relief');
    }
    if (HYPERTENSION_INVERSIONS.has(pose.pose_id)) {
      delta -= 15;
    }
  } else if (bmi <= 24.9) {
    // Healthy — flat bonus for balanced profile
    delta += 10;
    reasons.push('Well-suited for your balanced profile');
  } else if (bmi <= 29.9) {
    // Overweight — promote weight loss & flexibility, reduce harder poses
    if (benefitTags.includes('weight_loss')) {
      delta += 20;
      reasons.push('Supports your weight management');
    }
    if (benefitTags.includes('flexibility')) {
      delta += 10;
    }
    if (pose.difficulty === 'Intermediate' || pose.difficulty === 'Advanced') {
      delta -= 10;
    }
  } else {
    // BMI ≥ 30 — aggressive safe-pose surfacing
    if (OBESE_SAFE_POSES.has(pose.pose_id)) {
      forcedMin = 70; // will be applied after clamping
      reasons.push('Highly accessible and safe for your body');
    }
    if (benefitTags.includes('weight_loss')) {
      delta += 25;
      reasons.push('Strongly aligned with your weight loss goal');
    }
    if (pose.difficulty === 'Intermediate') delta -= 20;
    if (pose.difficulty === 'Advanced')     delta -= 35;
  }

  return { delta, reasons, forcedMin };
}

// ─────────────────────────────────────────────────────────────────────────────
//  STEP 2 — Goal Matching
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @param {string[]} benefitTags - pose benefit tags
 * @param {string}   primaryGoal - user's primary goal key
 * @returns {{ delta: number, reason: string|null }}
 */
function applyGoalMatching(benefitTags, primaryGoal) {
  const matched = benefitTags.includes(primaryGoal);
  return {
    delta:  matched ? 30 : 0,
    reason: matched ? `Matches your ${goalLabel(primaryGoal)} goal` : null,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
//  STEP 3 — Session Duration Fit
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @param {number} avgDurationSeconds  - pose's average hold duration
 * @param {number} availableMinutes    - user's session budget
 * @returns {{ delta: number, reason: string|null }}
 */
function applyDurationFit(avgDurationSeconds, availableMinutes) {
  // 40% of the session is the budget ceiling for a single pose
  const budgetSeconds = availableMinutes * 60 * 0.4;
  const overage = avgDurationSeconds - budgetSeconds;

  if (overage <= 0) {
    // Fits comfortably
    return { delta: 10, reason: 'Fits well within your session time' };
  } else if (overage <= 120) {
    // Tight but manageable — neutral
    return { delta: 0, reason: null };
  } else {
    // Significantly over budget
    return { delta: -15, reason: null };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  STEP 4 — Health Condition Flags
// ─────────────────────────────────────────────────────────────────────────────

const HEALTH_RULES = [
  {
    condition: 'hypertension',
    test: (poseId, _contras) => HYPERTENSION_INVERSIONS.has(poseId),
    hardLock: true,
    message:  'Not recommended with hypertension. Consult your doctor.',
    penalty:  0, // score set to 0 via lock
  },
  {
    condition: 'pregnancy',
    test: (_poseId, _contras) => true, // any pose in contraindications
    hardLock: true,
    message:  'Not recommended during pregnancy.',
    penalty:  0,
  },
  {
    condition: 'lower_back_pain',
    hardLock: false,
    message:  'Use caution — may aggravate lower back pain.',
    penalty:  -25,
  },
  {
    condition: 'wrist_pain',
    hardLock: false,
    message:  'Use caution — puts weight on wrists.',
    penalty:  -20,
  },
  {
    condition: 'knee_issues',
    hardLock: false,
    message:  'Use caution — may stress the knee joint.',
    penalty:  -20,
  },
];

/**
 * Apply health-condition penalties and locks.
 *
 * @param {string}   poseId
 * @param {string[]} contraindications - pose's contraindication list
 * @param {string[]} healthConditions  - user's declared conditions
 * @returns {{ totalPenalty: number, isLocked: boolean, warningMessage: string|null, reason: string|null }}
 */
function applyHealthFlags(poseId, contraindications, healthConditions) {
  if (!healthConditions.length || !contraindications.length) {
    return { totalPenalty: 0, isLocked: false, warningMessage: null, reason: null };
  }

  let totalPenalty  = 0;
  let isLocked      = false;
  let warningMessage = null;
  let cautionReason  = false;

  for (const rule of HEALTH_RULES) {
    // Only fire if user has this condition
    if (!healthConditions.includes(rule.condition)) continue;

    // Only fire if pose lists this condition as a contraindication
    const poseContraIndicates = contraindications.includes(rule.condition);
    if (!poseContraIndicates) continue;

    // Special inversion check for hypertension
    if (rule.condition === 'hypertension' && rule.test) {
      if (!rule.test(poseId, contraindications)) continue;
    }

    if (rule.hardLock) {
      isLocked      = true;
      warningMessage = rule.message;
    } else {
      totalPenalty  += rule.penalty;
      warningMessage = warningMessage || rule.message;
      cautionReason  = true;
    }
  }

  // Cap total penalty for non-lock conditions at -40
  if (!isLocked) {
    totalPenalty = Math.max(totalPenalty, -40);
  }

  const reason = cautionReason ? 'Review health guidance before attempting' : null;

  return { totalPenalty, isLocked, warningMessage, reason };
}

// ─────────────────────────────────────────────────────────────────────────────
//  STEP 5 — Experience Gating
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Apply experience-based locks and score caps.
 *
 * @param {string} experienceYears - 'none' | 'less_than_1' | 'one_to_three' | 'three_plus'
 * @param {string} difficulty      - 'Beginner' | 'Intermediate' | 'Advanced'
 * @returns {{ scoreCap: number|null, isLocked: boolean, delta: number, reason: string|null }}
 */
function applyExperienceGating(experienceYears, difficulty) {
  if (experienceYears === 'none') {
    if (difficulty === 'Intermediate') {
      return {
        scoreCap: 30,
        isLocked: true,
        delta:    0,
        reason:   'Unlocks after completing 8 Beginner poses',
      };
    }
    if (difficulty === 'Advanced') {
      return {
        scoreCap: 10,
        isLocked: true,
        delta:    0,
        reason:   'Unlocks after completing 8 Beginner poses',
      };
    }
  }

  if (experienceYears === 'less_than_1') {
    if (difficulty === 'Advanced') {
      return {
        scoreCap: 20,
        isLocked: true,
        delta:    0,
        reason:   'Unlocks after mastering 5 Intermediate poses',
      };
    }
  }

  // Experienced users: bonus for advanced poses
  if (
    (experienceYears === 'one_to_three' || experienceYears === 'three_plus') &&
    difficulty === 'Advanced'
  ) {
    return {
      scoreCap: null,
      isLocked: false,
      delta:    10,
      reason:   'Advanced pose — suits your experience level',
    };
  }

  return { scoreCap: null, isLocked: false, delta: 0, reason: null };
}

// ─────────────────────────────────────────────────────────────────────────────
//  STEP 6 — Age Adjustment
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Apply age-related bonuses and penalties.
 *
 * @param {number}   age
 * @param {string}   difficulty
 * @param {string[]} benefitTags
 * @param {string}   poseId
 * @returns {{ delta: number, reason: string|null }}
 */
function applyAgeAdjustment(age, difficulty, benefitTags, poseId) {
  let delta  = 0;
  let reason = null;

  if (age < 20) {
    if (benefitTags.includes('balance')) {
      delta  += 10;
      reason  = 'Great for building balance habits early';
    }
  } else if (age > 50) {
    if (difficulty === 'Advanced') {
      delta -= 10;
    }
    if (benefitTags.includes('stress_relief') || benefitTags.includes('flexibility')) {
      delta  += 10;
      reason  = reason || 'Recommended for your age group';
    }
    if (SENIOR_SAFE_POSES.has(poseId)) {
      delta  += 15;
      reason  = 'Low-impact — ideal for mature practitioners';
    }
  }

  return { delta, reason };
}

// ─────────────────────────────────────────────────────────────────────────────
//  REASON TAG BUILDER
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Deduplicate and limit reason tags to 3 maximum.
 * @param {string[]} candidates
 * @returns {string[]}
 */
function buildReasonTags(candidates) {
  const seen = new Set();
  const out  = [];
  for (const r of candidates) {
    if (r && !seen.has(r)) {
      seen.add(r);
      out.push(r);
      if (out.length === 3) break;
    }
  }
  return out;
}

// ─────────────────────────────────────────────────────────────────────────────
//  PRIMARY EXPORT — Pure scoring function
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Calculate a personalised priority map for every pose in the catalogue.
 *
 * No database access — pass pre-fetched data in; get a ranked array back.
 *
 * @param {object} userProfile - Onboarding profile submitted by the user.
 * @param {string}   userProfile.user_id
 * @param {number}   userProfile.height_cm
 * @param {number}   userProfile.weight_kg
 * @param {number}   userProfile.age
 * @param {'beginner'|'moderate'|'active'} userProfile.fitness_level
 * @param {1|2|3|4|5} userProfile.flexibility_level
 * @param {'none'|'less_than_1'|'one_to_three'|'three_plus'} userProfile.experience_years
 * @param {'weight_loss'|'stress_relief'|'strength'|'flexibility'|'balance'} userProfile.primary_goal
 * @param {string[]} userProfile.health_conditions  e.g. ['lower_back_pain']
 * @param {number}   userProfile.available_minutes  e.g. 20
 *
 * @param {object[]} fullPosesList - Every pose from the poses table.
 * @param {string}   fullPosesList[].pose_id
 * @param {string}   fullPosesList[].sanskrit
 * @param {string}   fullPosesList[].english
 * @param {'Beginner'|'Intermediate'|'Advanced'} fullPosesList[].difficulty
 * @param {string[]} fullPosesList[].benefit_tags
 * @param {string[]} fullPosesList[].contraindications
 * @param {number}   fullPosesList[].avg_duration_seconds
 *
 * @returns {Array<{
 *   user_id:           string,
 *   pose_id:           string,
 *   priority_score:    number,
 *   recommended_order: number,
 *   is_recommended:    boolean,
 *   is_locked:         boolean,
 *   reason_tags:       string[],
 *   warning_message:   string|null
 * }>}
 */
function calculatePersonalizedMap(userProfile, fullPosesList) {
  const {
    user_id,
    height_cm,
    weight_kg,
    age              = 25,
    fitness_level,
    flexibility_level,
    experience_years,
    primary_goal,
    health_conditions: rawConditions,
    available_minutes,
  } = userProfile;

  const healthConditions = toArray(rawConditions);
  const bmi              = calcBMI(weight_kg, height_cm);

  // ── Score every pose ───────────────────────────────────────────────────────
  const scored = fullPosesList.map(pose => {
    const benefitTags      = toArray(pose.benefit_tags);
    const contraindications = toArray(pose.contraindications);
    const avgDuration      = pose.avg_duration_seconds || 45;

    let   score            = 50; // base
    const reasonCandidates = [];
    let   isLocked         = false;
    let   scoreCap         = null;
    let   forcedMin        = null;
    let   warningMessage   = null;

    // ── STEP 1 — BMI ────────────────────────────────────────────────────────
    const bmiResult = applyBMIScoring(bmi, pose, benefitTags);
    score          += bmiResult.delta;
    if (bmiResult.forcedMin !== null) forcedMin = bmiResult.forcedMin;
    reasonCandidates.push(...bmiResult.reasons);

    // ── STEP 2 — Goal matching ───────────────────────────────────────────────
    const goalResult = applyGoalMatching(benefitTags, primary_goal);
    score           += goalResult.delta;
    if (goalResult.reason) reasonCandidates.push(goalResult.reason);

    // ── STEP 3 — Duration fit ────────────────────────────────────────────────
    const durResult = applyDurationFit(avgDuration, available_minutes);
    score          += durResult.delta;
    if (durResult.reason) reasonCandidates.push(durResult.reason);

    // ── STEP 4 — Health conditions ───────────────────────────────────────────
    const healthResult = applyHealthFlags(pose.pose_id, contraindications, healthConditions);
    if (healthResult.isLocked) {
      isLocked      = true;
      score         = 0;
      warningMessage = healthResult.warningMessage;
    } else {
      score         += healthResult.totalPenalty;
      warningMessage = healthResult.warningMessage;
      if (healthResult.reason) reasonCandidates.push(healthResult.reason);
    }

    // ── STEP 5 — Experience gating ───────────────────────────────────────────
    // (Skip if already hard-locked by health)
    if (!isLocked) {
      const expResult = applyExperienceGating(experience_years, pose.difficulty);
      score          += expResult.delta;
      if (expResult.isLocked) {
        isLocked = true;
        // Cap score for locked-but-visible poses
        if (expResult.scoreCap !== null) scoreCap = expResult.scoreCap;
      }
      if (expResult.reason) reasonCandidates.push(expResult.reason);
    }

    // ── STEP 6 — Age adjustment ──────────────────────────────────────────────
    const ageResult = applyAgeAdjustment(age, pose.difficulty, benefitTags, pose.pose_id);
    score          += ageResult.delta;
    if (ageResult.reason) reasonCandidates.push(ageResult.reason);

    // ── Final score clamping ─────────────────────────────────────────────────
    if (isLocked && score === 0) {
      // Hard lock — score stays 0
    } else {
      score = clamp(score, 0, 100);
      if (scoreCap !== null) score = Math.min(score, scoreCap);
      if (forcedMin !== null) score = Math.max(score, forcedMin);
    }

    const priorityScore   = parseFloat(score.toFixed(2));
    const isRecommended   = !isLocked && priorityScore >= 65;
    const reasonTags      = buildReasonTags(reasonCandidates);

    return {
      user_id,
      pose_id:         pose.pose_id,
      priority_score:  priorityScore,
      recommended_order: 0,          // assigned in sort pass below
      is_recommended:  isRecommended,
      is_locked:       isLocked,
      reason_tags:     reasonTags,
      warning_message: warningMessage,
      // internal sort helper — stripped before return
      _difficulty:     pose.difficulty,
    };
  });

  // ── Sorting ────────────────────────────────────────────────────────────────
  // 1. Unlocked first, locked last
  // 2. Within unlocked: descending priority_score
  // 3. Within locked: ascending difficulty (Beginner → Intermediate → Advanced)
  scored.sort((a, b) => {
    if (a.is_locked !== b.is_locked) return a.is_locked ? 1 : -1;
    if (!a.is_locked) return b.priority_score - a.priority_score;
    return (DIFFICULTY_ORDER[a._difficulty] || 0) - (DIFFICULTY_ORDER[b._difficulty] || 0);
  });

  // ── Assign recommended_order (1-based) + strip internal field ─────────────
  scored.forEach((item, idx) => {
    item.recommended_order = idx + 1;
    delete item._difficulty;
  });

  return scored;
}

// ─────────────────────────────────────────────────────────────────────────────
//  DATABASE INTEGRATION WRAPPER
//  Called by profile.js / recalculate route — signature unchanged.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Fetch poses + user progress from DB, run the scorer, and persist results
 * into user_pose_map. Updates last_recalculated_at on user_profile.
 *
 * @param {string}                         userId
 * @param {object}                         profile  - Row from user_profile (or onboarding body)
 * @param {import('mysql2/promise').Pool}  pool
 */
async function recalculateAndPersist(userId, profile, pool) {
  // ── Fetch raw data ─────────────────────────────────────────────────────────
  const [poses]    = await pool.query('SELECT * FROM poses');
  const [progress] = await pool.query(
    'SELECT * FROM user_pose_progress WHERE user_id = ?', [userId]
  );
  const [[userRow]] = await pool.query(
    'SELECT created_at FROM users WHERE user_id = ?', [userId]
  );

  // Build progress lookup for unlock overrides
  const progressByPose = {};
  for (const row of progress) progressByPose[row.pose_id] = row;

  // Count mastered poses for unlock eligibility
  const begMastered = progress.filter(p => {
    const pose = poses.find(ps => ps.pose_id === p.pose_id);
    return pose && pose.difficulty === 'Beginner' && p.mastery_level >= 1;
  }).length;

  const intMastered = progress.filter(p => {
    const pose = poses.find(ps => ps.pose_id === p.pose_id);
    return pose && pose.difficulty === 'Intermediate' && p.mastery_level >= 1;
  }).length;

  const accountAgeDays = userRow
    ? Math.floor((Date.now() - new Date(userRow.created_at)) / 86_400_000)
    : 0;

  // ── Run pure scoring ───────────────────────────────────────────────────────
  const userProfile = {
    user_id: userId,
    height_cm:         profile.height_cm       || null,
    weight_kg:         profile.weight_kg       || null,
    age:               profile.age             || 25,
    fitness_level:     profile.fitness_level   || 'beginner',
    flexibility_level: profile.flexibility_level || 3,
    experience_years:  profile.experience_years || 'none',
    primary_goal:      profile.primary_goal    || 'stress_relief',
    health_conditions: profile.health_conditions,
    available_minutes: profile.available_minutes || 20,
  };

  const rawScored = calculatePersonalizedMap(userProfile, poses);

  // ── Apply DB-aware unlock overrides ───────────────────────────────────────
  // If a user has explicit progress unlock in user_pose_progress, honour it.
  // Also apply mastery-count gating as a second pass.
  const finalScored = rawScored.map(item => {
    const prog = progressByPose[item.pose_id];
    const pose = poses.find(p => p.pose_id === item.pose_id);
    if (!pose) return item;

    // DB mastery overrides experience gating
    if (prog && prog.is_unlocked) {
      item.is_locked = false;
    } else if (!item.is_locked) {
      // Re-apply mastery-count gate (may re-lock if experience gating passed but
      // the user hasn't actually completed enough poses yet)
      if (pose.difficulty === 'Intermediate' && begMastered < 8) {
        item.is_locked = true;
        item.reason_tags = ['Unlocks after completing 8 Beginner poses'];
        item.priority_score = Math.min(item.priority_score, 30);
      } else if (pose.difficulty === 'Advanced' &&
                 (intMastered < 5 || accountAgeDays < 30)) {
        item.is_locked = true;
        item.reason_tags = ['Unlocks after mastering 5 Intermediate poses'];
        item.priority_score = Math.min(item.priority_score, 20);
      }
    }

    item.is_recommended = !item.is_locked && item.priority_score >= 65;
    return item;
  });

  // Re-sort after override pass
  finalScored.sort((a, b) => {
    if (a.is_locked !== b.is_locked) return a.is_locked ? 1 : -1;
    return b.priority_score - a.priority_score;
  });
  finalScored.forEach((item, idx) => { item.recommended_order = idx + 1; });

  // ── Persist to user_pose_map ───────────────────────────────────────────────
  await pool.query('DELETE FROM user_pose_map WHERE user_id = ?', [userId]);

  if (finalScored.length > 0) {
    const rows = finalScored.map(sp => [
      randomUUID(),
      userId,
      sp.pose_id,
      sp.priority_score,
      sp.recommended_order,
      sp.is_recommended ? 1 : 0,
      sp.is_locked      ? 1 : 0,
      JSON.stringify(sp.reason_tags),
      sp.warning_message,
      new Date(),
    ]);

    await pool.query(
      `INSERT INTO user_pose_map
         (id, user_id, pose_id, priority_score, recommended_order,
          is_recommended, is_locked, reason_tags, warning_message, recalculated_at)
       VALUES ?`,
      [rows]
    );
  }

  // ── Stamp recalculation time ───────────────────────────────────────────────
  await pool.query(
    'UPDATE user_profile SET last_recalculated_at = CURRENT_TIMESTAMP WHERE user_id = ?',
    [userId]
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Exports
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  /**
   * Pure scoring function — no DB required.
   * Spec-compliant: calculatePersonalizedMap(userProfile, fullPosesList)
   */
  calculatePersonalizedMap,

  /**
   * DB-integrated wrapper used by profile.js and recalculate route.
   * Same call signature as the old personalization.js calculatePersonalizedMap(userId, profile, pool).
   * Aliased so profile.js requires no changes.
   */
  recalculateAndPersist,
};
