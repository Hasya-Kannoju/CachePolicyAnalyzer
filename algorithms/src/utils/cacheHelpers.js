/**
 * Validate that cache capacity is a positive integer.
 * @param {*} capacity - Candidate capacity value.
 */
function validateCapacity(capacity) {
  if (!Number.isInteger(capacity) || capacity <= 0) {
    throw new RangeError('Capacity must be a positive integer');
  }
}

/**
 * Validate that a cache key is neither null nor undefined.
 * @param {*} key - Candidate cache key.
 */
function validateKey(key) {
  if (key === null || key === undefined) {
    throw new TypeError('Cache key must not be null or undefined');
  }
}

/**
 * Format a percentage rate rounded to 2 decimal places, returning 0 when total is 0.
 * @param {number} count
 * @param {number} total
 * @returns {number}
 */
function calculateRate(count, total) {
  if (total === 0) {
    return 0;
  }
  return Number(((count / total) * 100).toFixed(2));
}

/**
 * Build the contract statistics object from hit/miss/eviction counts.
 * @param {number} hits
 * @param {number} misses
 * @param {number} evictions
 * @returns {{ hits: number, misses: number, evictions: number, totalRequests: number, hitRate: number, missRate: number }}
 */
function buildStats(hits, misses, evictions) {
  const totalRequests = hits + misses;
  return {
    hits,
    misses,
    evictions,
    totalRequests,
    hitRate: calculateRate(hits, totalRequests),
    missRate: calculateRate(misses, totalRequests),
  };
}

module.exports = {
  validateCapacity,
  validateKey,
  calculateRate,
  buildStats,
};
