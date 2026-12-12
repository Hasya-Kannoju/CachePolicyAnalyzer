const { ListNode, DoublyLinkedList } = require('../structures/doublyLinkedList');
const { validateCapacity, validateKey, buildStats } = require('../utils/cacheHelpers');

/**
 * Least Frequently Used (LFU) cache with LRU tie-breaking.
 * Uses keyMap, frequencyMap (frequency -> DoublyLinkedList), and minFrequency
 * for O(1) lookup, insertion, frequency updates, and eviction.
 */
class LFUCache {
  /**
   * Create an LFUCache with a positive integer capacity.
   * @param {number} capacity - Maximum number of keys held by the cache.
   * @param {{ recordState?: boolean }} [options] - Optional behavior flags.
   */
  constructor(capacity, options = {}) {
    validateCapacity(capacity);
    const { recordState = true } = options ?? {};

    this.capacity = capacity;
    this.recordState = Boolean(recordState);
    this.keyMap = new Map();
    this.frequencyMap = new Map();
    this.minFrequency = 0;
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }

  /**
   * Get or create the DoublyLinkedList bucket for a given frequency in O(1).
   * @param {number} frequency
   * @returns {DoublyLinkedList}
   */
  _getOrCreateBucket(frequency) {
    let bucket = this.frequencyMap.get(frequency);
    if (!bucket) {
      bucket = new DoublyLinkedList();
      this.frequencyMap.set(frequency, bucket);
    }
    return bucket;
  }

  /**
   * Promote an existing entry to frequency + 1 and maintain minFrequency in O(1).
   * @param {{ frequency: number, node: ListNode }} entry
   */
  _incrementFrequency(entry) {
    const oldFrequency = entry.frequency;
    const newFrequency = oldFrequency + 1;
    const oldBucket = this.frequencyMap.get(oldFrequency);

    oldBucket.remove(entry.node);
    if (oldBucket.isEmpty()) {
      this.frequencyMap.delete(oldFrequency);
      if (this.minFrequency === oldFrequency) {
        this.minFrequency = newFrequency;
      }
    }

    const newBucket = this._getOrCreateBucket(newFrequency);
    newBucket.addToTail(entry.node);
    entry.frequency = newFrequency;
  }

  /**
   * Access a key, updating frequency and evicting the LFU (LRU tie-broken) key if full on a miss.
   * @param {*} key - Key to access (must not be null or undefined).
   * @returns {{ key: *, status: 'HIT'|'MISS', evicted: *|null, cacheState: Array<*> }}
   */
  access(key) {
    validateKey(key);

    if (this.keyMap.has(key)) {
      this.hits += 1;
      this._incrementFrequency(this.keyMap.get(key));
      return {
        key,
        status: 'HIT',
        evicted: null,
        cacheState: this.recordState ? this.getCacheState() : null,
      };
    }

    this.misses += 1;
    let evicted = null;

    if (this.keyMap.size >= this.capacity) {
      const minBucket = this.frequencyMap.get(this.minFrequency);
      const lfuNode = minBucket.removeHead();
      if (lfuNode) {
        this.keyMap.delete(lfuNode.key);
        evicted = lfuNode.key;
        this.evictions += 1;
      }
      if (minBucket.isEmpty()) {
        this.frequencyMap.delete(this.minFrequency);
      }
    }

    const node = new ListNode(key);
    const bucketOne = this._getOrCreateBucket(1);
    bucketOne.addToTail(node);
    this.keyMap.set(key, { frequency: 1, node });
    this.minFrequency = 1;

    return {
      key,
      status: 'MISS',
      evicted,
      cacheState: this.recordState ? this.getCacheState() : null,
    };
  }

  /**
   * Return an independent snapshot of cached keys ordered next-to-be-evicted first
   * (lowest frequency first, and LRU -> MRU within each frequency bucket).
   * @returns {Array<*>}
   */
  getCacheState() {
    // Sort active frequencies ascending because Map iteration follows bucket creation order,
    // not numeric frequency order (e.g., bucket 1 can be recreated after bucket 2 exists).
    const frequencies = [...this.frequencyMap.keys()].sort((a, b) => a - b);
    const state = [];

    for (const frequency of frequencies) {
      state.push(...this.frequencyMap.get(frequency).toArray());
    }

    return state;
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
    for (const bucket of this.frequencyMap.values()) {
      bucket.clear();
    }
    this.keyMap.clear();
    this.frequencyMap.clear();
    this.minFrequency = 0;
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }
}

module.exports = LFUCache;
