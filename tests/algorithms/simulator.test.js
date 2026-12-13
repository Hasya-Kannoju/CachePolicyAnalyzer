const algorithms = require('../../algorithms');
const algorithmsIndex = require('../../algorithms/index.js');
const simulatorDirect = require('../../algorithms/simulator/cacheSimulator');
const simulatorSrc = require('../../algorithms/src/simulator/cacheSimulator');
const { zipfian } = require('../../algorithms/workloads');

const { runSimulation } = algorithms;

describe('cacheSimulator exports', () => {
  test('exports runSimulation from algorithms, algorithms/index.js, and simulator modules', () => {
    expect(typeof runSimulation).toBe('function');
    expect(algorithmsIndex.runSimulation).toBe(runSimulation);
    expect(simulatorDirect.runSimulation).toBe(runSimulation);
    expect(simulatorSrc.runSimulation).toBe(runSimulation);
  });
});

describe('runSimulation', () => {
  describe('input validation', () => {
    test.each([undefined, null, 'invalid', 123, []])(
      'throws TypeError when options is %p',
      (invalidOptions) => {
        expect(() => runSimulation(invalidOptions)).toThrow(TypeError);
      }
    );

    test.each([0, -1, 1.5, NaN, Infinity, '3', null])(
      'throws when capacity is %p',
      (invalidCapacity) => {
        expect(() => runSimulation({ capacity: invalidCapacity, requests: [1, 2] })).toThrow();
      }
    );

    test.each([null, undefined, '123', 123, {}, new Set([1, 2])])(
      'throws TypeError when requests is %p',
      (invalidRequests) => {
        expect(() => runSimulation({ capacity: 3, requests: invalidRequests })).toThrow(TypeError);
      }
    );

    test.each([null, 'LRU', 123, {}])(
      'throws TypeError when policies is not an array (%p)',
      (invalidPolicies) => {
        expect(() =>
          runSimulation({ capacity: 3, requests: [1], policies: invalidPolicies })
        ).toThrow(TypeError);
      }
    );

    test('throws RangeError when policies is empty', () => {
      expect(() => runSimulation({ capacity: 3, requests: [1], policies: [] })).toThrow(
        RangeError
      );
    });

    test.each(['RANDOM', 'lru', 'toString', 'constructor', 123, null])(
      'throws RangeError for unsupported policy %p',
      (unsupportedPolicy) => {
        expect(() =>
          runSimulation({ capacity: 3, requests: [1], policies: ['LRU', unsupportedPolicy] })
        ).toThrow(RangeError);
      }
    );
  });

  describe('required simulation cases', () => {
    test('Case 1: capacity 3 with [101, 102, 103, 101, 104] yields 1 hit, 4 misses, 1 eviction, 20% hit rate for each policy', () => {
      const requests = Object.freeze([101, 102, 103, 101, 104]);
      const result = runSimulation({ capacity: 3, requests });

      expect(result.capacity).toBe(3);
      expect(result.totalRequests).toBe(5);
      expect(result.bestByHitRate).toEqual(['LRU', 'LFU', 'FIFO']);

      for (const policy of ['LRU', 'LFU', 'FIFO']) {
        const stats = result.results[policy];
        expect(stats.hits).toBe(1);
        expect(stats.misses).toBe(4);
        expect(stats.evictions).toBe(1);
        expect(stats.totalRequests).toBe(5);
        expect(stats.hitRate).toBe(20);
        expect(stats.missRate).toBe(80);
        expect(typeof stats.executionTimeMs).toBe('number');
        expect(stats.executionTimeMs).toBeGreaterThanOrEqual(0);
        expect(stats).not.toHaveProperty('steps');
      }

      expect(requests).toEqual([101, 102, 103, 101, 104]);
    });

    test('Case 2: capacity 2 with [A, B, A, C] and includeSteps: true shows LRU and LFU evict B while FIFO evicts A', () => {
      const requests = Object.freeze(['A', 'B', 'A', 'C']);
      const result = runSimulation({
        capacity: 2,
        requests,
        includeSteps: true,
      });

      expect(result.capacity).toBe(2);
      expect(result.totalRequests).toBe(4);
      expect(result.bestByHitRate).toEqual(['LRU', 'LFU', 'FIFO']);

      for (const policy of ['LRU', 'LFU', 'FIFO']) {
        expect(Number.isFinite(result.results[policy].executionTimeMs)).toBe(true);
        expect(result.results[policy].executionTimeMs).toBeGreaterThanOrEqual(0);
        expect(result.results[policy].steps).toHaveLength(4);
      }

      // Step 4 (index 3): C arrives
      expect(result.results.LRU.steps[3]).toEqual({
        key: 'C',
        status: 'MISS',
        evicted: 'B',
        cacheState: ['A', 'C'],
      });
      expect(result.results.LFU.steps[3]).toEqual({
        key: 'C',
        status: 'MISS',
        evicted: 'B',
        cacheState: ['C', 'A'],
      });
      expect(result.results.FIFO.steps[3]).toEqual({
        key: 'C',
        status: 'MISS',
        evicted: 'A',
        cacheState: ['B', 'C'],
      });
    });
  });

  describe('bestByHitRate, empty requests, subsets, and workloads', () => {
    test('returns bestByHitRate: [] and zeroed stats for an empty request list', () => {
      const result = runSimulation({ capacity: 3, requests: [] });

      expect(result.capacity).toBe(3);
      expect(result.totalRequests).toBe(0);
      expect(result.bestByHitRate).toEqual([]);

      for (const policy of ['LRU', 'LFU', 'FIFO']) {
        expect(result.results[policy]).toEqual({
          hits: 0,
          misses: 0,
          evictions: 0,
          totalRequests: 0,
          hitRate: 0,
          missRate: 0,
          executionTimeMs: expect.any(Number),
        });
      }
    });

    test('returns bestByHitRate: [] for empty requests even when includeSteps is true', () => {
      const result = runSimulation({ capacity: 2, requests: [], includeSteps: true });

      expect(result.bestByHitRate).toEqual([]);
      for (const policy of ['LRU', 'LFU', 'FIFO']) {
        expect(Number.isFinite(result.results[policy].executionTimeMs)).toBe(true);
        expect(result.results[policy].executionTimeMs).toBeGreaterThanOrEqual(0);
        expect(result.results[policy].steps).toEqual([]);
      }
    });

    test('identifies a strict winner and partial ties in bestByHitRate', () => {
      // Capacity 2: A, B, A, C, A ->
      // LRU:  M, M, H, M(B), H -> 2 hits (40%)
      // LFU:  M, M, H, M(B), H -> 2 hits (40%)
      // FIFO: M, M, H, M(A), M(B) -> 1 hit (20%)
      const tieResult = runSimulation({
        capacity: 2,
        requests: ['A', 'B', 'A', 'C', 'A'],
      });
      expect(tieResult.results.LRU.hitRate).toBe(40);
      expect(tieResult.results.LFU.hitRate).toBe(40);
      expect(tieResult.results.FIFO.hitRate).toBe(20);
      expect(tieResult.bestByHitRate).toEqual(['LRU', 'LFU']);

      // Capacity 2: A, A, B, C, A ->
      // LFU keeps A (freq 2), evicts B -> final A is HIT (3 hits)
      // LRU promotes B on C? No, B accessed after A, so LRU evicts A on C -> final A is MISS (1 hit)
      const singleWinner = runSimulation({
        capacity: 2,
        requests: ['A', 'A', 'B', 'C', 'A'],
      });
      expect(singleWinner.results.LFU.hits).toBe(2);
      expect(singleWinner.results.LRU.hits).toBe(1);
      expect(singleWinner.results.FIFO.hits).toBe(1);
      expect(singleWinner.bestByHitRate).toEqual(['LFU']);
    });

    test('supports custom policy subsets and deduplicates repeated policy names', () => {
      const result = runSimulation({
        capacity: 2,
        requests: ['A', 'B', 'A', 'C', 'A'],
        policies: ['FIFO', 'LRU', 'FIFO'],
      });

      expect(Object.keys(result.results)).toEqual(['FIFO', 'LRU']);
      expect(result.bestByHitRate).toEqual(['LRU']);
    });

    test('works cleanly with generated workloads and times only the access loop', () => {
      const requests = zipfian({ requests: 500, products: 100, skew: 1.0, seed: 42 });
      const result = runSimulation({ capacity: 20, requests });

      expect(result.totalRequests).toBe(500);
      expect(result.bestByHitRate.length).toBeGreaterThanOrEqual(1);
      for (const policy of ['LRU', 'LFU', 'FIFO']) {
        expect(result.results[policy].totalRequests).toBe(500);
        expect(typeof result.results[policy].executionTimeMs).toBe('number');
        expect(result.results[policy].executionTimeMs).toBeGreaterThanOrEqual(0);
      }
    });
  });
});
