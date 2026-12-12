const DEFAULTS = Object.freeze({
  requests: 10000,
  products: 500,
  skew: 1.0,
  windowSize: 30,
  reuseProbability: 0.8,
  seed: 42,
});

/**
 * Validate that options is either undefined or a plain object.
 * @param {*} options
 * @returns {Object}
 */
function normalizeOptions(options) {
  if (options === undefined) {
    return {};
  }
  if (typeof options !== 'object' || options === null || Array.isArray(options)) {
    throw new TypeError('Workload options must be a plain object');
  }
  return options;
}

/**
 * Validate a positive integer option.
 * @param {*} value
 * @param {string} name
 * @returns {number}
 */
function validatePositiveInteger(value, name) {
  if (!Number.isInteger(value) || value <= 0) {
    throw new RangeError(`${name} must be a positive integer`);
  }
  return value;
}

/**
 * Validate an integer PRNG seed.
 * @param {*} seed
 * @returns {number}
 */
function validateSeed(seed) {
  if (!Number.isInteger(seed)) {
    throw new TypeError('seed must be an integer');
  }
  return seed;
}

/**
 * Validate a non-negative finite number option.
 * @param {*} value
 * @param {string} name
 * @returns {number}
 */
function validateNonNegativeNumber(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative finite number`);
  }
  return value;
}

/**
 * Validate a probability in [0, 1].
 * @param {*} value
 * @param {string} name
 * @returns {number}
 */
function validateProbability(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new RangeError(`${name} must be a finite number between 0 and 1`);
  }
  return value;
}

/**
 * Format a 1-based product ID into a workload cache key.
 * @param {number} productId
 * @returns {string}
 */
function formatProductKey(productId) {
  return `product:${productId}`;
}

module.exports = {
  DEFAULTS,
  normalizeOptions,
  validatePositiveInteger,
  validateSeed,
  validateNonNegativeNumber,
  validateProbability,
  formatProductKey,
};
