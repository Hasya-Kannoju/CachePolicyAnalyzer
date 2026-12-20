/**
 * Upper bounds that keep one request from exhausting the server.
 * MAX_STEP_CELLS caps requests x cache size when step recording is on, because
 * every recorded step carries a snapshot of the whole cache.
 */
const LIMITS = Object.freeze({
  MAX_CAPACITY: 100000,
  MAX_REQUESTS: 20000,
  MAX_STEP_CELLS: 1000000,
  MAX_SEARCH_LENGTH: 100,
});

module.exports = { LIMITS };
