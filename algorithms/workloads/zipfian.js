const { createRng } = require('./prng');
const {
  DEFAULTS,
  normalizeOptions,
  validatePositiveInteger,
  validateNonNegativeNumber,
  validateSeed,
  formatProductKey,
} = require('./validators');

/**
 * Build a normalized Zipfian cumulative distribution function over ranks 1..products.
 * @param {number} products
 * @param {number} skew
 * @returns {Float64Array}
 */
function buildZipfCdf(products, skew) {
  const cdf = new Float64Array(products);
  let cumulative = 0;

  for (let rank = 1; rank <= products; rank += 1) {
    cumulative += 1 / Math.pow(rank, skew);
    cdf[rank - 1] = cumulative;
  }

  for (let i = 0; i < products - 1; i += 1) {
    cdf[i] /= cumulative;
  }
  // Ensure the final bucket closes at 1 despite floating-point rounding.
  cdf[products - 1] = 1;

  return cdf;
}

/**
 * Sample a 1-based rank from a normalized CDF via binary search.
 * @param {Float64Array} cdf
 * @param {number} target - Uniform sample in [0, 1).
 * @returns {number} 1-based product rank.
 */
function sampleRankFromCdf(cdf, target) {
  let low = 0;
  let high = cdf.length - 1;

  while (low < high) {
    const mid = (low + high) >>> 1;
    if (cdf[mid] <= target) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  return low + 1;
}

/**
 * Generate a Zipfian e-commerce workload where P(rank k) is proportional to 1 / k^skew.
 * @param {Object} [options]
 * @param {number} [options.requests=10000] - Number of requests to generate.
 * @param {number} [options.products=500] - Number of distinct products (ranks 1..products).
 * @param {number} [options.skew=1.0] - Non-negative Zipf skew exponent.
 * @param {number} [options.seed=42] - Deterministic PRNG seed.
 * @returns {Array<string>} Array of cache keys like "product:101".
 */
function zipfian(options) {
  const {
    requests = DEFAULTS.requests,
    products = DEFAULTS.products,
    skew = DEFAULTS.skew,
    seed = DEFAULTS.seed,
  } = normalizeOptions(options);

  validatePositiveInteger(requests, 'requests');
  validatePositiveInteger(products, 'products');
  validateNonNegativeNumber(skew, 'skew');
  validateSeed(seed);

  const cdf = buildZipfCdf(products, skew);
  const rng = createRng(seed);
  const keys = new Array(requests);

  for (let i = 0; i < requests; i += 1) {
    const rank = sampleRankFromCdf(cdf, rng());
    keys[i] = formatProductKey(rank);
  }

  return keys;
}

module.exports = zipfian;
