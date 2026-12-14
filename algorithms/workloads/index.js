const uniform = require('./uniform');
const zipfian = require('./zipfian');
const recencyBiased = require('./recencyBiased');
const normalNews = require('./normalNews');
const trendingNews = require('./trendingNews');
const breakingNewsExplosion = require('./breakingNewsExplosion');
const multipleBreakingStories = require('./multipleBreakingStories');
const { DEFAULTS } = require('./validators');

module.exports = {
  uniform,
  zipfian,
  recencyBiased,
  normalNews,
  trendingNews,
  breakingNewsExplosion,
  multipleBreakingStories,
  DEFAULTS,
};
