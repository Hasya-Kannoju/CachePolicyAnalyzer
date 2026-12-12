const { ListNode, DoublyLinkedList } = require('../structures/doublyLinkedList');
const { validateCapacity, validateKey, buildStats } = require('../utils/cacheHelpers');

/**
 * Least Recently Used (LRU) cache backed by a Map and DoublyLinkedList for O(1) access/eviction.
 */
class LRUCache {
  /**
   * Create an LRUCache with a positive integer capacity.
   * @param {number} capacity - Maximum number of keys held by the cache.
   * @param {{ recordState?: boolean }} [options] - Optional behavior flags.
   */
  constructor(capacity, options = {}) {
    validateCapacity(capacity);
    const { recordState = true } = options ?? {};

    this.capacity = capacity;
    this.recordState = Boolean(recordState);
    this.map = new Map();
    this.list = new DoublyLinkedList();
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }

  /**
   * Access a key in O(1) cache update time, evicting the LRU key if full on a miss.
   * @param {*} key - Key to access (must not be null or undefined).
   * @returns {{ key: *, status: 'HIT'|'MISS', evicted: *|null, cacheState: Array<*> }}
   */
  access(key) {
    validateKey(key);

    if (this.map.has(key)) {
      this.hits += 1;
      this.list.moveToTail(this.map.get(key));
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
      const lruNode = this.list.removeHead();
      if (lruNode) {
        this.map.delete(lruNode.key);
        evicted = lruNode.key;
        this.evictions += 1;
      }
    }

    const node = new ListNode(key);
    this.list.addToTail(node);
    this.map.set(key, node);

    return {
      key,
      status: 'MISS',
      evicted,
      cacheState: this.recordState ? this.getCacheState() : null,
    };
  }

  /**
   * Return an independent snapshot of cached keys ordered next-to-be-evicted first (LRU -> MRU).
   * @returns {Array<*>}
   */
  getCacheState() {
    return this.list.toArray();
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
    this.list.clear();
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }
}

module.exports = LRUCache;

