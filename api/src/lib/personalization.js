'use strict';
/**
 * lib/personalization.js
 *
 * Thin re-export shim so existing callers (profile.js, practice.js, etc.)
 * that do:
 *
 *   const { calculatePersonalizedMap } = require('../lib/personalization');
 *   await calculatePersonalizedMap(userId, profile, pool);
 *
 * continue to work unchanged.
 *
 * All scoring logic now lives in personalizationService.js.
 */

const {
  calculatePersonalizedMap: _pure,
  recalculateAndPersist,
} = require('./personalizationService');

/**
 * DB-integrated wrapper — matches the original signature used throughout the codebase:
 *   calculatePersonalizedMap(userId, profile, pool)
 */
async function calculatePersonalizedMap(userId, profile, pool) {
  return recalculateAndPersist(userId, profile, pool);
}

module.exports = {
  calculatePersonalizedMap,
  /** Pure scoring function (no DB) — exposed for testing / API use */
  calculatePersonalizedMapPure: _pure,
};
