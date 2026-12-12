const { createRng } = require('./prng');
const {
  DEFAULTS,
  normalizeOptions,
  validatePositiveInteger,
  validateProbability,
  validateSeed,
  formatProductKey,
} = require('./validators');

/**
 * Update the bounded recent distinct-key window (oldest -> newest).
 * @param {Array<string>} recent
 * @param {string} key
 * @param {number} windowSize
 */
function recordRecentKey(recent, key, windowSize) {
  const existingIndex = recent.indexOf(key);
  if (existingIndex !== -1) {
    recent.splice(existingIndex, 1);
  } else if (recent.length >= windowSize) {
    recent.shift();
  }
  recent.push(key);
}

/**
 * Generate a recency-biased e-commerce workload where the popular set shifts over time.
 * With probability reuseProbability, picks uniformly from the last windowSize distinct keys;
 * otherwise picks uniformly from all products.
 * @param {Object} [options]
 * @param {number} [options.requests=10000] - Number of requests to generate.
 * @param {number} [options.products=500] - Number of distinct products (1..products).
 * @param {number} [options.windowSize=30] - Maximum number of recent distinct keys tracked.
 * @param {number} [options.reuseProbability=0.8] - Probability in [0, 1] of reusing a recent key.
 * @param {number} [options.seed=42] - Deterministic PRNG seed.
 * @returns {Array<string>} Array of cache keys like "product:101".
 */
function recencyBiased(options) {
  const {
    requests = DEFAULTS.requests,
    products = DEFAULTS.products,
    windowSize = DEFAULTS.windowSize,
    reuseProbability = DEFAULTS.reuseProbability,
    seed = DEFAULTS.seed,
  } = normalizeOptions(options);

  validatePositiveInteger(requests, 'requests');
  validatePositiveInteger(products, 'products');
  validatePositiveInteger(windowSize, 'windowSize');
  validateProbability(reuseProbability, 'reuseProbability');
  validateSeed(seed);

  const rng = createRng(seed);
  const recent = [];
  const keys = new Array(requests);

  for (let i = 0; i < requests; i += 1) {
    let key;
    if (recent.length > 0 && rng() < reuseProbability) {
      const recentIndex = Math.floor(rng() * recent.length);
      key = recent[recentIndex];
    } else {
      const id = Math.floor(rng() * products) + 1;
      key = formatProductKey(id);
    }

    recordRecentKey(recent, key, windowSize);
    keys[i] = key;
  }

  return keys;
}

module.exports = recencyBiased;
