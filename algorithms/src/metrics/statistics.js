/**
 * Comparison statistics over simulation results.
 * These only read hit rates; they never touch cache behaviour.
 */

const round2 = (n) => Number(n.toFixed(2));

/**
 * Compare every policy with a baseline policy (FIFO by default).
 *
 * pointsGained is the difference in hit rate in percentage points.
 * relativeImprovement is that gain as a percentage of the baseline hit rate,
 * or null when the baseline hit rate is 0 (the ratio is undefined).
 *
 * @param {Object<string, {hitRate: number}>} results
 * @param {string} [baseline='FIFO']
 * @returns {{ baseline: string, policies: Object } | null} null when the baseline was not simulated
 */
function compareToBaseline(results, baseline = 'FIFO') {
  if (!results || !Object.prototype.hasOwnProperty.call(results, baseline)) {
    return null;
  }

  const base = results[baseline].hitRate;
  const policies = {};

  for (const [name, result] of Object.entries(results)) {
    if (name === baseline) continue;
    policies[name] = {
      pointsGained: round2(result.hitRate - base),
      relativeImprovement: base === 0 ? null : round2(((result.hitRate - base) / base) * 100),
    };
  }

  return { baseline, policies };
}

/**
 * Rank policies by hit rate, highest first. Ties keep their input order and share a rank.
 * @param {Object<string, {hitRate: number}>} results
 * @returns {Array<{ policy: string, hitRate: number, rank: number }>}
 */
function rankByHitRate(results) {
  const sorted = Object.entries(results || {})
    .map(([policy, r]) => ({ policy, hitRate: r.hitRate }))
    .sort((a, b) => b.hitRate - a.hitRate);

  let rank = 0;
  let previous = null;
  return sorted.map((entry, index) => {
    if (entry.hitRate !== previous) {
      rank = index + 1;
      previous = entry.hitRate;
    }
    return { ...entry, rank };
  });
}

module.exports = { compareToBaseline, rankByHitRate };
