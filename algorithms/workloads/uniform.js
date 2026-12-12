const { createRng } = require('./prng');
const {
  DEFAULTS,
  normalizeOptions,
  validatePositiveInteger,
  validateSeed,
  formatProductKey,
} = require('./validators');

/**
 * Generate a uniform e-commerce workload where every product is equally likely.
 * @param {Object} [options]
 * @param {number} [options.requests=10000] - Number of requests to generate.
 * @param {number} [options.products=500] - Number of distinct products (1..products).
 * @param {number} [options.seed=42] - Deterministic PRNG seed.
 * @returns {Array<string>} Array of cache keys like "product:101".
 */
function uniform(options) {
  const {
    requests = DEFAULTS.requests,
    products = DEFAULTS.products,
    seed = DEFAULTS.seed,
  } = normalizeOptions(options);

  validatePositiveInteger(requests, 'requests');
  validatePositiveInteger(products, 'products');
  validateSeed(seed);

  const rng = createRng(seed);
  const keys = new Array(requests);

  for (let i = 0; i < requests; i += 1) {
    const id = Math.floor(rng() * products) + 1;
    keys[i] = formatProductKey(id);
  }

  return keys;
}

module.exports = uniform;
