const algorithms = require('../../algorithms');
const algorithmsIndex = require('../../algorithms/index.js');

const { LRUCache, LFUCache, FIFOCache } = algorithms;

describe('algorithms contract exports', () => {
  test('exports LRUCache, LFUCache, and FIFOCache via algorithms and algorithms/index.js', () => {
    expect(typeof LRUCache).toBe('function');
    expect(typeof LFUCache).toBe('function');
    expect(typeof FIFOCache).toBe('function');
    expect(algorithmsIndex.LFUCache).toBe(LFUCache);
  });
});

describe('LFUCache', () => {
  describe('constructor validation', () => {
    test.each([0, -1, -100, 1.5, 0.1, NaN, Infinity, -Infinity, '3', null, undefined, true, {}])(
      'throws when capacity is %p',
      (invalidCapacity) => {
        expect(() => new LFUCache(invalidCapacity)).toThrow();
      }
    );

    test('accepts positive integer capacities', () => {
      const cache = new LFUCache(3);
      expect(cache.capacity).toBe(3);
      expect(cache.minFrequency).toBe(0);
      expect(cache.getCacheState()).toEqual([]);
    });
  });

  describe('access(), frequency eviction, and LRU tie-breaking', () => {
    test('evicts the least frequently used key regardless of recent insertion', () => {
      const cache = new LFUCache(3);

      expect(cache.access('A')).toEqual({
        key: 'A',
        status: 'MISS',
        evicted: null,
        cacheState: ['A'],
      });
      expect(cache.access('B')).toEqual({
        key: 'B',
        status: 'MISS',
        evicted: null,
        cacheState: ['A', 'B'],
      });
      expect(cache.access('C')).toEqual({
        key: 'C',
        status: 'MISS',
        evicted: null,
        cacheState: ['A', 'B', 'C'],
      });

      // A -> freq 3, B -> freq 2, C -> freq 1
      expect(cache.access('A')).toEqual({
        key: 'A',
        status: 'HIT',
        evicted: null,
        cacheState: ['B', 'C', 'A'],
      });
      expect(cache.access('A')).toEqual({
        key: 'A',
        status: 'HIT',
        evicted: null,
        cacheState: ['B', 'C', 'A'],
      });
      expect(cache.access('B')).toEqual({
        key: 'B',
        status: 'HIT',
        evicted: null,
        cacheState: ['C', 'B', 'A'],
      });

      // Full cache: C has lowest frequency (1), so D evicts C
      expect(cache.access('D')).toEqual({
        key: 'D',
        status: 'MISS',
        evicted: 'C',
        cacheState: ['D', 'B', 'A'],
      });
      expect(cache.minFrequency).toBe(1);
      expect(cache.keyMap.size).toBe(3);
    });

    test('breaks frequency ties by evicting the least recently used key in that bucket', () => {
      const cache = new LFUCache(3);

      cache.access('A'); // freq 1: [A]
      cache.access('B'); // freq 1: [A, B]
      cache.access('C'); // freq 1: [A, B, C]
      cache.access('A'); // freq 2: [A]
      cache.access('B'); // freq 2: [A, B]
      cache.access('C'); // freq 2: [A, B, C]

      // All three share frequency 2; A is least recently used
      expect(cache.minFrequency).toBe(2);
      expect(cache.getCacheState()).toEqual(['A', 'B', 'C']);

      // D arrives: evicts A (freq 2, LRU) and inserts D at freq 1
      expect(cache.access('D')).toEqual({
        key: 'D',
        status: 'MISS',
        evicted: 'A',
        cacheState: ['D', 'B', 'C'],
      });
      expect(cache.minFrequency).toBe(1);

      // E arrives: D (freq 1) is lower than B, C (freq 2), so E evicts D
      expect(cache.access('E')).toEqual({
        key: 'E',
        status: 'MISS',
        evicted: 'D',
        cacheState: ['E', 'B', 'C'],
      });

      // Promote E to freq 2 ([B, C, E]), then promote B to freq 3 ([C, E], [B])
      cache.access('E');
      cache.access('B');
      expect(cache.minFrequency).toBe(2);
      expect(cache.getCacheState()).toEqual(['C', 'E', 'B']);

      // F arrives: C and E tie at freq 2; C is LRU so C is evicted
      expect(cache.access('F')).toEqual({
        key: 'F',
        status: 'MISS',
        evicted: 'C',
        cacheState: ['F', 'E', 'B'],
      });
    });

    test('keeps lowest-frequency keys first in getCacheState() even when bucket 1 is recreated after bucket 2', () => {
      const cache = new LFUCache(2);

      cache.access('A'); // freq 1
      cache.access('A'); // freq 2 (freq 1 deleted)
      expect(cache.minFrequency).toBe(2);

      cache.access('B'); // freq 1 recreated after freq 2
      expect(cache.minFrequency).toBe(1);
      expect(cache.getCacheState()).toEqual(['B', 'A']);

      // Next miss must evict B (freq 1), not A (freq 2)
      expect(cache.access('C')).toEqual({
        key: 'C',
        status: 'MISS',
        evicted: 'B',
        cacheState: ['C', 'A'],
      });
    });

    test('restarts an evicted key at frequency 1 when it returns', () => {
      const cache = new LFUCache(2);

      cache.access('A');
      cache.access('A');
      cache.access('A'); // A -> freq 3
      cache.access('B');
      cache.access('B'); // B -> freq 2

      // B has lowest frequency (2), so C evicts B; A remains at freq 3 and C starts at freq 1
      expect(cache.access('C')).toEqual({
        key: 'C',
        status: 'MISS',
        evicted: 'B',
        cacheState: ['C', 'A'],
      });

      // Promote C to freq 4 so A (freq 3) is evicted when D arrives
      cache.access('C'); // C -> 2
      cache.access('C'); // C -> 3
      cache.access('C'); // C -> 4

      expect(cache.access('D')).toEqual({
        key: 'D',
        status: 'MISS',
        evicted: 'A',
        cacheState: ['D', 'C'],
      });

      // Promote D to freq 2
      cache.access('D');

      // Evicted key A (previously freq 3) returns: evicts D (freq 2) and restarts A at freq 1
      expect(cache.access('A')).toEqual({
        key: 'A',
        status: 'MISS',
        evicted: 'D',
        cacheState: ['A', 'C'],
      });
      expect(cache.keyMap.get('A').frequency).toBe(1);

      // Next miss evicts A (freq 1) rather than C (freq 4), proving A restarted at 1
      expect(cache.access('E')).toEqual({
        key: 'E',
        status: 'MISS',
        evicted: 'A',
        cacheState: ['E', 'C'],
      });
    });

    test('handles capacity of 1 correctly across hits, evictions, and returning keys', () => {
      const cache = new LFUCache(1);

      expect(cache.access('A')).toEqual({
        key: 'A',
        status: 'MISS',
        evicted: null,
        cacheState: ['A'],
      });
      expect(cache.access('A')).toEqual({
        key: 'A',
        status: 'HIT',
        evicted: null,
        cacheState: ['A'],
      });
      expect(cache.access('A')).toEqual({
        key: 'A',
        status: 'HIT',
        evicted: null,
        cacheState: ['A'],
      });
      expect(cache.minFrequency).toBe(3);

      expect(cache.access('B')).toEqual({
        key: 'B',
        status: 'MISS',
        evicted: 'A',
        cacheState: ['B'],
      });
      expect(cache.minFrequency).toBe(1);
      expect(cache.frequencyMap.size).toBe(1);

      expect(cache.access('A')).toEqual({
        key: 'A',
        status: 'MISS',
        evicted: 'B',
        cacheState: ['A'],
      });
      expect(cache.minFrequency).toBe(1);
      expect(cache.keyMap.get('A').frequency).toBe(1);
    });

    test('supports falsy keys (0, "", false) distinctly without falsy eviction bugs', () => {
      const cache = new LFUCache(2);

      expect(cache.access(0)).toEqual({
        key: 0,
        status: 'MISS',
        evicted: null,
        cacheState: [0],
      });
      expect(cache.access('')).toEqual({
        key: '',
        status: 'MISS',
        evicted: null,
        cacheState: [0, ''],
      });
      expect(cache.access('')).toEqual({
        key: '',
        status: 'HIT',
        evicted: null,
        cacheState: [0, ''],
      });
      expect(cache.access('0')).toEqual({
        key: '0',
        status: 'MISS',
        evicted: 0,
        cacheState: ['0', ''],
      });
      expect(cache.access(false)).toEqual({
        key: false,
        status: 'MISS',
        evicted: '0',
        cacheState: [false, ''],
      });
      expect(cache.access(false)).toEqual({
        key: false,
        status: 'HIT',
        evicted: null,
        cacheState: ['', false],
      });
    });

    test.each([null, undefined])(
      'rejects %p keys without changing cache state, frequency buckets, or statistics',
      (invalidKey) => {
        const emptyCache = new LFUCache(2);
        expect(() => emptyCache.access(invalidKey)).toThrow(TypeError);
        expect(emptyCache.getCacheState()).toEqual([]);
        expect(emptyCache.keyMap.size).toBe(0);
        expect(emptyCache.frequencyMap.size).toBe(0);
        expect(emptyCache.minFrequency).toBe(0);
        expect(emptyCache.getStats()).toEqual({
          hits: 0,
          misses: 0,
          evictions: 0,
          totalRequests: 0,
          hitRate: 0,
          missRate: 0,
        });

        const fullCache = new LFUCache(2);
        fullCache.access('A');
        fullCache.access('B');
        fullCache.access('A');

        const stateBefore = fullCache.getCacheState();
        const statsBefore = fullCache.getStats();
        const minFreqBefore = fullCache.minFrequency;

        expect(() => fullCache.access(invalidKey)).toThrow(TypeError);
        expect(fullCache.getCacheState()).toEqual(stateBefore);
        expect(fullCache.keyMap.size).toBe(2);
        expect(fullCache.minFrequency).toBe(minFreqBefore);
        expect(fullCache.getStats()).toEqual(statsBefore);

        // Next valid miss still evicts the true LFU key ('B')
        expect(fullCache.access('C')).toEqual({
          key: 'C',
          status: 'MISS',
          evicted: 'B',
          cacheState: ['C', 'A'],
        });
      }
    );

    test('returns independent array snapshots from getCacheState() and access().cacheState', () => {
      const cache = new LFUCache(2);
      const res = cache.access('A');
      res.cacheState.push('TAMPERED');

      expect(cache.getCacheState()).toEqual(['A']);

      const stateSnapshot = cache.getCacheState();
      expect(stateSnapshot).not.toBe(res.cacheState);
      stateSnapshot.pop();
      stateSnapshot.push('MUTATED');

      expect(cache.getCacheState()).toEqual(['A']);
      const secondAccess = cache.access('B');
      expect(secondAccess.cacheState).toEqual(['A', 'B']);
      expect(secondAccess.cacheState).not.toBe(cache.getCacheState());
    });

    test('evicts 102 and ends as [103, 104, 101] for capacity 3 and requests 101, 102, 103, 101, 104', () => {
      const cache = new LFUCache(3);

      expect(cache.access(101)).toEqual({
        key: 101,
        status: 'MISS',
        evicted: null,
        cacheState: [101],
      });
      expect(cache.access(102)).toEqual({
        key: 102,
        status: 'MISS',
        evicted: null,
        cacheState: [101, 102],
      });
      expect(cache.access(103)).toEqual({
        key: 103,
        status: 'MISS',
        evicted: null,
        cacheState: [101, 102, 103],
      });
      expect(cache.access(101)).toEqual({
        key: 101,
        status: 'HIT',
        evicted: null,
        cacheState: [102, 103, 101],
      });
      expect(cache.access(104)).toEqual({
        key: 104,
        status: 'MISS',
        evicted: 102,
        cacheState: [103, 104, 101],
      });
      expect(cache.getCacheState()).toEqual([103, 104, 101]);
    });

    test('skips cacheState snapshot in access() when recordState is false while keeping getCacheState() live', () => {
      const cache = new LFUCache(2, { recordState: false });
      expect(cache.recordState).toBe(false);

      expect(cache.access('A')).toEqual({
        key: 'A',
        status: 'MISS',
        evicted: null,
        cacheState: null,
      });
      expect(cache.access('B')).toEqual({
        key: 'B',
        status: 'MISS',
        evicted: null,
        cacheState: null,
      });
      expect(cache.access('A')).toEqual({
        key: 'A',
        status: 'HIT',
        evicted: null,
        cacheState: null,
      });
      expect(cache.access('C')).toEqual({
        key: 'C',
        status: 'MISS',
        evicted: 'B',
        cacheState: null,
      });

      expect(cache.getCacheState()).toEqual(['C', 'A']);
      expect(cache.getStats()).toEqual({
        hits: 1,
        misses: 3,
        evictions: 1,
        totalRequests: 4,
        hitRate: 25,
        missRate: 75,
      });

      cache.reset();
      expect(cache.recordState).toBe(false);
      expect(cache.access('X')).toEqual({
        key: 'X',
        status: 'MISS',
        evicted: null,
        cacheState: null,
      });
    });
  });

  describe('getStats()', () => {
    test('returns zeroes when no requests have been made', () => {
      const cache = new LFUCache(3);
      expect(cache.getStats()).toEqual({
        hits: 0,
        misses: 0,
        evictions: 0,
        totalRequests: 0,
        hitRate: 0,
        missRate: 0,
      });
    });

    test('calculates counts and numeric percentages rounded to 2 decimal places', () => {
      const cache = new LFUCache(2);

      cache.access('A'); // MISS
      cache.access('B'); // MISS
      cache.access('A'); // HIT

      const statsAfterThree = cache.getStats();
      expect(statsAfterThree).toEqual({
        hits: 1,
        misses: 2,
        evictions: 0,
        totalRequests: 3,
        hitRate: 33.33,
        missRate: 66.67,
      });
      expect(typeof statsAfterThree.hitRate).toBe('number');
      expect(typeof statsAfterThree.missRate).toBe('number');

      cache.access('C'); // MISS, evicts B
      cache.access('A'); // HIT
      cache.access('A'); // HIT
      cache.access('D'); // MISS, evicts C

      expect(cache.getStats()).toEqual({
        hits: 3,
        misses: 4,
        evictions: 2,
        totalRequests: 7,
        hitRate: 42.86,
        missRate: 57.14,
      });
    });
  });

  describe('reset()', () => {
    test('clears keyMap, frequencyMap, minFrequency, and all statistics while preserving capacity', () => {
      const cache = new LFUCache(2);
      cache.access('A');
      cache.access('B');
      cache.access('A');
      cache.access('C');

      cache.reset();

      expect(cache.capacity).toBe(2);
      expect(cache.keyMap.size).toBe(0);
      expect(cache.frequencyMap.size).toBe(0);
      expect(cache.minFrequency).toBe(0);
      expect(cache.getCacheState()).toEqual([]);
      expect(cache.getStats()).toEqual({
        hits: 0,
        misses: 0,
        evictions: 0,
        totalRequests: 0,
        hitRate: 0,
        missRate: 0,
      });

      expect(cache.access('A')).toEqual({
        key: 'A',
        status: 'MISS',
        evicted: null,
        cacheState: ['A'],
      });
      expect(cache.access('B')).toEqual({
        key: 'B',
        status: 'MISS',
        evicted: null,
        cacheState: ['A', 'B'],
      });
      expect(cache.access('C')).toEqual({
        key: 'C',
        status: 'MISS',
        evicted: 'A',
        cacheState: ['B', 'C'],
      });
    });
  });

  describe('O(1) performance sanity', () => {
    test('handles 10,000 accesses efficiently with recordState disabled', () => {
      const cache = new LFUCache(500, { recordState: false });
      const start = performance.now();

      for (let i = 0; i < 10000; i += 1) {
        cache.access(i % 750);
      }

      const elapsedMs = performance.now() - start;
      expect(cache.keyMap.size).toBe(500);
      expect(cache.getStats().totalRequests).toBe(10000);
      expect(elapsedMs).toBeLessThan(1000);
    });
  });
});