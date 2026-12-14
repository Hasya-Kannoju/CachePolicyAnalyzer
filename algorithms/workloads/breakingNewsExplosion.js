const { createRng } = require('./prng');
const {
  DEFAULTS,
  normalizeOptions,
  validatePositiveInteger,
  validateSeed,
} = require('./validators');

const DEFAULT_ARTICLES = 100;
const DEFAULT_BREAKING_ARTICLE_ID = 1;
const DEFAULT_BURST_START = 4000;
const DEFAULT_BURST_LENGTH = 2000;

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
 * Generate a Breaking News Explosion workload where uniform background news traffic
 * is interrupted by a sustained burst of requests for a single breaking article.
 * @param {Object} [options]
 * @param {number} [options.requests=10000] - Total number of requests to generate.
 * @param {number} [options.articles=100] - Number of distinct news articles (1..articles).
 * @param {number} [options.breakingArticleId=1] - Article ID receiving the burst (1..articles).
 * @param {number} [options.burstStart=4000] - Zero-based inclusive start index of the burst.
 * @param {number} [options.burstLength=2000] - Number of consecutive burst requests.
 * @param {number} [options.seed=42] - Deterministic PRNG seed for background traffic.
 * @returns {Array<string>} Array of cache keys like "article:1".
 */
function breakingNewsExplosion(options) {
  const {
    requests = DEFAULTS.requests,
    articles = DEFAULT_ARTICLES,
    breakingArticleId = DEFAULT_BREAKING_ARTICLE_ID,
    burstStart = DEFAULT_BURST_START,
    burstLength = DEFAULT_BURST_LENGTH,
    seed = DEFAULTS.seed,
  } = normalizeOptions(options);

  validatePositiveInteger(requests, 'requests');
  validatePositiveInteger(articles, 'articles');
  validatePositiveInteger(breakingArticleId, 'breakingArticleId');
  if (breakingArticleId > articles) {
    throw new RangeError('breakingArticleId cannot exceed articles');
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
  const breakingKey = formatArticleKey(breakingArticleId);

  for (let i = 0; i < requests; i += 1) {
    if (i >= burstStart && i < burstEnd) {
      keys[i] = breakingKey;
    } else {
      const id = Math.floor(rng() * articles) + 1;
      keys[i] = formatArticleKey(id);
    }
  }

  return keys;
}

module.exports = breakingNewsExplosion;
