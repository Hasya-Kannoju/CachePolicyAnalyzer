const Queue = require('../structures/queue');
const { validateCapacity, validateKey, buildStats } = require('../utils/cacheHelpers');

/**
 * First In, First Out (FIFO) cache backed by a Map and Queue for O(1) lookup and eviction.
 */
class FIFOCache {
  /**
   * Create a FIFOCache with a positive integer capacity.
   * @param {number} capacity - Maximum number of keys held by the cache.
   * @param {{ recordState?: boolean }} [options] - Optional behavior flags.
   */
  constructor(capacity, options = {}) {
    validateCapacity(capacity);
    const { recordState = true } = options ?? {};

    this.capacity = capacity;
    this.recordState = Boolean(recordState);
    this.map = new Map();
    this.queue = new Queue();
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }

  /**
   * Access a key in O(1) cache update time, evicting the earliest-inserted key if full on a miss.
   * Cache hits never alter insertion order.
   * @param {*} key - Key to access (must not be null or undefined).
   * @returns {{ key: *, status: 'HIT'|'MISS', evicted: *|null, cacheState: Array<*> }}
   */
  access(key) {
    validateKey(key);

    if (this.map.has(key)) {
      this.hits += 1;
      return {
        key,
        status: 'HIT',
        evicted: null,
        cacheState: this.recordState ? this.getCacheState() : null,
      };
    }

    this.misses += 1;
    let evicted = null;

    if (this.map.size >= this.capacity) {
      evicted = this.queue.dequeue();
      this.map.delete(evicted);
      this.evictions += 1;
    }

    this.queue.enqueue(key);
    this.map.set(key, true);

    return {
      key,
      status: 'MISS',
      evicted,
      cacheState: this.recordState ? this.getCacheState() : null,
    };
  }

  /**
   * Return an independent snapshot of cached keys ordered next-to-be-evicted first (oldest -> newest).
   * @returns {Array<*>}
   */
  getCacheState() {
    return this.queue.toArray();
  }

  /**
   * Return cumulative cache statistics with hitRate and missRate as 2-decimal percentages.
   * @returns {{ hits: number, misses: number, evictions: number, totalRequests: number, hitRate: number, missRate: number }}
   */
  getStats() {
    return buildStats(this.hits, this.misses, this.evictions);
  }

  /**
   * Clear all cached entries and reset statistics while preserving capacity.
   */
  reset() {
    this.map.clear();
    this.queue.clear();
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }
}

module.exports = FIFOCache;
