const { createRng } = require('./prng');
const {
  DEFAULTS,
  normalizeOptions,
  validatePositiveInteger,
  validateSeed,
} = require('./validators');

const DEFAULT_ARTICLES = 100;
const DEFAULT_BREAKING_ARTICLES = 5;
const DEFAULT_BURST_START = 4000;
const DEFAULT_BURST_LENGTH = 3000;

/**
 * Format a 1-based article ID into a workload cache key.
 * @param {number} articleId
 * @returns {string}
 */
function formatArticleKey(articleId) {
  return `article:${articleId}`;
}

/**
 * Validate a non-negative integer option.
 * @param {*} value
 * @param {string} name
 * @returns {number}
 */
function validateNonNegativeInteger(value, name) {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer`);
  }
  return value;
}

/**
 * Generate a Multiple Breaking Stories workload where uniform background traffic
 * is interrupted by a burst of concurrent demand across multiple breaking articles.
 * @param {Object} [options]
 * @param {number} [options.requests=10000] - Total number of requests to generate.
 * @param {number} [options.articles=100] - Total distinct news articles (1..articles).
 * @param {number} [options.breakingArticles=5] - Number of breaking articles (1..breakingArticles).
 * @param {number} [options.burstStart=4000] - Zero-based inclusive start index of the burst.
 * @param {number} [options.burstLength=3000] - Number of consecutive burst requests.
 * @param {number} [options.seed=42] - Deterministic PRNG seed.
 * @returns {Array<string>} Array of cache keys like "article:1".
 */
function multipleBreakingStories(options) {
  const {
    requests = DEFAULTS.requests,
    articles = DEFAULT_ARTICLES,
    breakingArticles = DEFAULT_BREAKING_ARTICLES,
    burstStart = DEFAULT_BURST_START,
    burstLength = DEFAULT_BURST_LENGTH,
    seed = DEFAULTS.seed,
  } = normalizeOptions(options);

  validatePositiveInteger(requests, 'requests');
  validatePositiveInteger(articles, 'articles');
  validatePositiveInteger(breakingArticles, 'breakingArticles');
  if (breakingArticles > articles) {
    throw new RangeError('breakingArticles cannot exceed articles');
  }
  validateNonNegativeInteger(burstStart, 'burstStart');
  validatePositiveInteger(burstLength, 'burstLength');
  if (burstStart + burstLength > requests) {
    throw new RangeError('burstStart + burstLength cannot exceed requests');
  }
  validateSeed(seed);

  const rng = createRng(seed);
  const keys = new Array(requests);
  const burstEnd = burstStart + burstLength;

  for (let i = 0; i < requests; i += 1) {
    const poolSize = i >= burstStart && i < burstEnd ? breakingArticles : articles;
    const id = Math.floor(rng() * poolSize) + 1;
    keys[i] = formatArticleKey(id);
  }

  return keys;
}

module.exports = multipleBreakingStories;
