const { createRng } = require('./prng');
const {
  DEFAULTS,
  normalizeOptions,
  validatePositiveInteger,
  validateSeed,
} = require('./validators');

const DEFAULT_ARTICLES = 100;

/**
 * Format a 1-based article ID into a workload cache key.
 * @param {number} articleId
 * @returns {string}
 */
function formatArticleKey(articleId) {
  return `article:${articleId}`;
}

/**
 * Generate a Normal News Traffic workload where requests are distributed
 * approximately uniformly across available news articles.
 * @param {Object} [options]
 * @param {number} [options.requests=10000] - Number of requests to generate.
 * @param {number} [options.articles=100] - Number of distinct news articles (1..articles).
 * @param {number} [options.seed=42] - Deterministic PRNG seed.
 * @returns {Array<string>} Array of cache keys like "article:1".
 */
function normalNews(options) {
  const {
    requests = DEFAULTS.requests,
    articles = DEFAULT_ARTICLES,
    seed = DEFAULTS.seed,
  } = normalizeOptions(options);

  validatePositiveInteger(requests, 'requests');
  validatePositiveInteger(articles, 'articles');
  validateSeed(seed);

  const rng = createRng(seed);
  const keys = new Array(requests);

  for (let i = 0; i < requests; i += 1) {
    const id = Math.floor(rng() * articles) + 1;
    keys[i] = formatArticleKey(id);
  }

  return keys;
}

module.exports = normalNews;
