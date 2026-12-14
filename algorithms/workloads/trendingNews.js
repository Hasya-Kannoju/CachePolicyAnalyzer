const { createRng } = require('./prng');
const {
  DEFAULTS,
  normalizeOptions,
  validatePositiveInteger,
  validateSeed,
  validateProbability,
} = require('./validators');

const DEFAULT_ARTICLES = 100;
const DEFAULT_TRENDING_ARTICLES = 10;
const DEFAULT_TRENDING_PROBABILITY = 0.8;

/**
 * Format a 1-based article ID into a workload cache key.
 * @param {number} articleId
 * @returns {string}
 */
function formatArticleKey(articleId) {
  return `article:${articleId}`;
}

/**
 * Generate a Trending News Traffic workload where a small subset of articles
 * receives a disproportionately high share of requests.
 * @param {Object} [options]
 * @param {number} [options.requests=10000] - Number of requests to generate.
 * @param {number} [options.articles=100] - Total distinct news articles (1..articles).
 * @param {number} [options.trendingArticles=10] - Number of trending articles (1..trendingArticles).
 * @param {number} [options.trendingProbability=0.8] - Probability in [0, 1] of requesting a trending article.
 * @param {number} [options.seed=42] - Deterministic PRNG seed.
 * @returns {Array<string>} Array of cache keys like "article:1".
 */
function trendingNews(options) {
  const {
    requests = DEFAULTS.requests,
    articles = DEFAULT_ARTICLES,
    trendingArticles = DEFAULT_TRENDING_ARTICLES,
    trendingProbability = DEFAULT_TRENDING_PROBABILITY,
    seed = DEFAULTS.seed,
  } = normalizeOptions(options);

  validatePositiveInteger(requests, 'requests');
  validatePositiveInteger(articles, 'articles');
  validatePositiveInteger(trendingArticles, 'trendingArticles');
  if (trendingArticles > articles) {
    throw new RangeError('trendingArticles cannot exceed articles');
  }
  validateProbability(trendingProbability, 'trendingProbability');
  validateSeed(seed);

  const rng = createRng(seed);
  const keys = new Array(requests);
  const nonTrendingCount = articles - trendingArticles;

  for (let i = 0; i < requests; i += 1) {
    let id;
    if (nonTrendingCount === 0 || rng() < trendingProbability) {
      id = Math.floor(rng() * trendingArticles) + 1;
    } else {
      id = trendingArticles + Math.floor(rng() * nonTrendingCount) + 1;
    }
    keys[i] = formatArticleKey(id);
  }

  return keys;
}

module.exports = trendingNews;
