const algorithms = require('../../algorithms');
const algorithmsIndex = require('../../algorithms/index.js');

const { FIFOCache, Queue } = algorithms;

describe('algorithms FIFO exports', () => {
  test('exports FIFOCache and Queue via algorithms and algorithms/index.js', () => {
    expect(typeof FIFOCache).toBe('function');
    expect(typeof Queue).toBe('function');
    expect(algorithmsIndex.FIFOCache).toBe(FIFOCache);
    expect(algorithmsIndex.Queue).toBe(Queue);
  });
});

describe('Queue', () => {
  test('initializes empty and handles enqueue, peek, dequeue, and clear in FIFO order', () => {
    const queue = new Queue();

    expect(queue.size).toBe(0);
    expect(queue.isEmpty()).toBe(true);
    expect(queue.peek()).toBeNull();
    expect(queue.dequeue()).toBeNull();
    expect(queue.toArray()).toEqual([]);

    queue.enqueue(0);
    queue.enqueue('');
    queue.enqueue(false);

    expect(queue.size).toBe(3);
    expect(queue.isEmpty()).toBe(false);
    expect(queue.peek()).toBe(0);
    expect(queue.toArray()).toEqual([0, '', false]);

    expect(queue.dequeue()).toBe(0);
    expect(queue.peek()).toBe('');
    expect(queue.dequeue()).toBe('');
    expect(queue.dequeue()).toBe(false);
    expect(queue.size).toBe(0);
    expect(queue.isEmpty()).toBe(true);
    expect(queue.dequeue()).toBeNull();

    queue.enqueue('A');
    queue.enqueue('B');
    queue.clear();
    expect(queue.size).toBe(0);
    expect(queue.isEmpty()).toBe(true);
    expect(queue.peek()).toBeNull();
    expect(queue.toArray()).toEqual([]);
  });

  test.each([null, undefined])(
    'rejects %p in enqueue() without modifying queue size or contents',
    (invalidValue) => {
      const emptyQueue = new Queue();
      expect(() => emptyQueue.enqueue(invalidValue)).toThrow(TypeError);
      expect(emptyQueue.size).toBe(0);
      expect(emptyQueue.isEmpty()).toBe(true);
      expect(emptyQueue.peek()).toBeNull();
      expect(emptyQueue.toArray()).toEqual([]);

      const populatedQueue = new Queue();
      populatedQueue.enqueue('A');
      populatedQueue.enqueue('B');

      expect(() => populatedQueue.enqueue(invalidValue)).toThrow(TypeError);
      expect(populatedQueue.size).toBe(2);
      expect(populatedQueue.isEmpty()).toBe(false);
      expect(populatedQueue.peek()).toBe('A');
      expect(populatedQueue.toArray()).toEqual(['A', 'B']);
    }
  );
});

describe('FIFOCache', () => {
  describe('constructor validation', () => {
    test.each([0, -1, -100, 1.5, 0.1, NaN, Infinity, -Infinity, '3', null, undefined, true, {}])(
      'throws when capacity is %p',
      (invalidCapacity) => {
        expect(() => new FIFOCache(invalidCapacity)).toThrow();
      }
    );

    test('accepts positive integer capacities', () => {
      const cache = new FIFOCache(3);
      expect(cache.capacity).toBe(3);
      expect(cache.getCacheState()).toEqual([]);
    });
  });

  describe('access(), FIFO eviction order, and cache state', () => {
    test('evicts earliest-inserted key and never changes insertion order on hits', () => {
      const cache = new FIFOCache(3);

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

      // Hit on A must NOT change its position in FIFO order
      expect(cache.access('A')).toEqual({
        key: 'A',
        status: 'HIT',
        evicted: null,
        cacheState: ['A', 'B', 'C'],
      });

      // Hit on B also preserves FIFO insertion order
      expect(cache.access('B')).toEqual({
        key: 'B',
        status: 'HIT',
        evicted: null,
        cacheState: ['A', 'B', 'C'],
      });

      // Miss on D evicts A (entered earliest)
      expect(cache.access('D')).toEqual({
        key: 'D',
        status: 'MISS',
        evicted: 'A',
        cacheState: ['B', 'C', 'D'],
      });

      // Re-accessing evicted key A is a miss, evicts B, and places A at the back
      expect(cache.access('A')).toEqual({
        key: 'A',
        status: 'MISS',
        evicted: 'B',
        cacheState: ['C', 'D', 'A'],
      });

      expect(cache.queue.size).toBe(3);
      expect(cache.map.size).toBe(3);
      expect(cache.getCacheState()).toEqual(['C', 'D', 'A']);
    });

    test('handles capacity of 1 correctly', () => {
      const cache = new FIFOCache(1);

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
      expect(cache.access('B')).toEqual({
        key: 'B',
        status: 'MISS',
        evicted: 'A',
        cacheState: ['B'],
      });
      expect(cache.access('A')).toEqual({
        key: 'A',
        status: 'MISS',
        evicted: 'B',
        cacheState: ['A'],
      });
      expect(cache.queue.size).toBe(1);
    });

    test('supports falsy keys (0, "", false) distinctly without falsy eviction bugs', () => {
      const cache = new FIFOCache(2);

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
      expect(cache.access(0)).toEqual({
        key: 0,
        status: 'HIT',
        evicted: null,
        cacheState: [0, ''],
      });
      expect(cache.access('0')).toEqual({
        key: '0',
        status: 'MISS',
        evicted: 0,
        cacheState: ['', '0'],
      });
      expect(cache.access(false)).toEqual({
        key: false,
        status: 'MISS',
        evicted: '',
        cacheState: ['0', false],
      });
      expect(cache.access(false)).toEqual({
        key: false,
        status: 'HIT',
        evicted: null,
        cacheState: ['0', false],
      });
    });

    test.each([null, undefined])(
      'rejects %p keys without changing cache state or statistics',
      (invalidKey) => {
        const emptyCache = new FIFOCache(2);
        expect(() => emptyCache.access(invalidKey)).toThrow(TypeError);
        expect(emptyCache.getCacheState()).toEqual([]);
        expect(emptyCache.queue.size).toBe(0);
        expect(emptyCache.map.size).toBe(0);
        expect(emptyCache.getStats()).toEqual({
          hits: 0,
          misses: 0,
          evictions: 0,
          totalRequests: 0,
          hitRate: 0,
          missRate: 0,
        });

        const fullCache = new FIFOCache(2);
        fullCache.access('A');
        fullCache.access('B');
        fullCache.access('A');

        const stateBefore = fullCache.getCacheState();
        const statsBefore = fullCache.getStats();

        expect(() => fullCache.access(invalidKey)).toThrow(TypeError);
        expect(fullCache.getCacheState()).toEqual(stateBefore);
        expect(fullCache.queue.size).toBe(2);
        expect(fullCache.map.size).toBe(2);
        expect(fullCache.getStats()).toEqual(statsBefore);

        // Next valid miss still evicts earliest inserted key ('A')
        expect(fullCache.access('C')).toEqual({
          key: 'C',
          status: 'MISS',
          evicted: 'A',
          cacheState: ['B', 'C'],
        });
      }
    );

    test('returns independent array snapshots from getCacheState() and access().cacheState', () => {
      const cache = new FIFOCache(2);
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

    test('skips cacheState snapshot in access() when recordState is false while keeping getCacheState() live', () => {
      const cache = new FIFOCache(2, { recordState: false });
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
        evicted: 'A',
        cacheState: null,
      });

      expect(cache.getCacheState()).toEqual(['B', 'C']);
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
      const cache = new FIFOCache(3);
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
      const cache = new FIFOCache(2);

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

      cache.access('C'); // MISS, evicts A
      cache.access('B'); // HIT
      cache.access('C'); // HIT
      cache.access('D'); // MISS, evicts B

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
    test('clears map, queue, and all statistics while preserving capacity', () => {
      const cache = new FIFOCache(2);
      cache.access('A');
      cache.access('B');
      cache.access('A');
      cache.access('C');

      cache.reset();

      expect(cache.capacity).toBe(2);
      expect(cache.map.size).toBe(0);
      expect(cache.queue.size).toBe(0);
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
      const cache = new FIFOCache(500, { recordState: false });
      const start = performance.now();

      for (let i = 0; i < 10000; i += 1) {
        cache.access(i % 750);
      }

      const elapsedMs = performance.now() - start;
      expect(cache.queue.size).toBe(500);
      expect(cache.map.size).toBe(500);
      expect(cache.getStats().totalRequests).toBe(10000);
      expect(elapsedMs).toBeLessThan(1000);
    });
  });
});
