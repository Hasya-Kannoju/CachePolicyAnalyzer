const { runSimulation } = require('../../algorithms');
const {
  normalNews,
  trendingNews,
  breakingNewsExplosion,
  multipleBreakingStories,
} = require('../../algorithms/workloads');

const POLICIES = ['LRU', 'LFU', 'FIFO'];

/**
 * Strip non-deterministic wall-clock timing from simulation results for consistency checks.
 * @param {Object} simulationResult
 * @returns {Object}
 */
function stripExecutionTimings(simulationResult) {
  const deterministicResults = {};
  for (const policy of Object.keys(simulationResult.results)) {
    const { executionTimeMs, ...stats } = simulationResult.results[policy];
    deterministicResults[policy] = stats;
  }

  return {
    capacity: simulationResult.capacity,
    totalRequests: simulationResult.totalRequests,
    bestByHitRate: simulationResult.bestByHitRate,
    results: deterministicResults,
  };
}

describe('news workloads end-to-end simulation integration', () => {
  const scenarios = [
    {
      name: 'Normal News Traffic (normalNews)',
      generate: () => normalNews({ requests: 2000, articles: 100, seed: 42 }),
      articles: 100,
      capacity: 15,
    },
    {
      name: 'Trending News Traffic (trendingNews)',
      generate: () =>
        trendingNews({
          requests: 2000,
          articles: 100,
          trendingArticles: 10,
          trendingProbability: 0.8,
          seed: 42,
        }),
      articles: 100,
      capacity: 15,
    },
    {
      name: 'Breaking News Explosion (breakingNewsExplosion)',
      generate: () =>
        breakingNewsExplosion({
          requests: 2000,
          articles: 100,
          breakingArticleId: 1,
          burstStart: 800,
          burstLength: 400,
          seed: 42,
        }),
      articles: 100,
      capacity: 15,
    },
    {
      name: 'Multiple Breaking Stories (multipleBreakingStories)',
      generate: () =>
        multipleBreakingStories({
          requests: 2000,
          articles: 100,
          breakingArticles: 5,
          burstStart: 800,
          burstLength: 600,
          seed: 42,
        }),
      articles: 100,
      capacity: 15,
    },
  ];

  test.each(scenarios)(
    'simulates $name across LRU, LFU, and FIFO without mutating requests and enforces metric invariants',
    ({ generate, articles, capacity }) => {
      const requests = generate();
      const requestSnapshot = [...requests];
      Object.freeze(requests);

      expect(requests.length).toBeGreaterThan(capacity);
      expect(requests.every((key) => /^article:\d+$/.test(key))).toBe(true);
      const ids = requests.map((key) => Number(key.split(':')[1]));
      expect(Math.min(...ids)).toBeGreaterThanOrEqual(1);
      expect(Math.max(...ids)).toBeLessThanOrEqual(articles);

      const simulation = runSimulation({
        capacity,
        requests,
        policies: POLICIES,
      });

      expect(requests).toEqual(requestSnapshot);
      expect(simulation.capacity).toBe(capacity);
      expect(simulation.totalRequests).toBe(requests.length);
      expect(Object.keys(simulation.results)).toEqual(POLICIES);
      expect(Array.isArray(simulation.bestByHitRate)).toBe(true);
      expect(simulation.bestByHitRate.length).toBeGreaterThanOrEqual(1);
      expect(
        simulation.bestByHitRate.every((policy) => POLICIES.includes(policy))
      ).toBe(true);

      for (const policy of POLICIES) {
        const stats = simulation.results[policy];
        expect(stats.totalRequests).toBe(requests.length);
        expect(stats.hits + stats.misses).toBe(stats.totalRequests);
        expect(stats.evictions).toBeGreaterThan(0);
        expect(stats.evictions).toBeLessThanOrEqual(stats.misses);

        expect(typeof stats.hitRate).toBe('number');
        expect(typeof stats.missRate).toBe('number');
        expect(Number.isFinite(stats.hitRate)).toBe(true);
        expect(Number.isFinite(stats.missRate)).toBe(true);
        expect(stats.hitRate).toBeGreaterThanOrEqual(0);
        expect(stats.hitRate).toBeLessThanOrEqual(100);
        expect(stats.missRate).toBeGreaterThanOrEqual(0);
        expect(stats.missRate).toBeLessThanOrEqual(100);
        expect(Math.abs(stats.hitRate + stats.missRate - 100)).toBeLessThanOrEqual(0.01);

        expect(typeof stats.executionTimeMs).toBe('number');
        expect(Number.isFinite(stats.executionTimeMs)).toBe(true);
        expect(stats.executionTimeMs).toBeGreaterThanOrEqual(0);
        expect(stats).not.toHaveProperty('steps');
      }
    }
  );

  test.each(scenarios)(
    'produces deterministic simulation metrics across repeated seeded runs for $name',
    ({ generate, capacity }) => {
      const firstRun = runSimulation({
        capacity,
        requests: generate(),
        policies: POLICIES,
      });
      const secondRun = runSimulation({
        capacity,
        requests: generate(),
        policies: POLICIES,
      });

      expect(stripExecutionTimings(firstRun)).toEqual(
        stripExecutionTimings(secondRun)
      );
    }
  );

  test('supports default 10000-request configurations and step-level simulation snapshots across news workloads', () => {
    const defaultRequests = breakingNewsExplosion();
    expect(defaultRequests).toHaveLength(10000);
    expect(defaultRequests.every((key) => /^article:\d+$/.test(key))).toBe(true);

    const defaultSimulation = runSimulation({
      capacity: 20,
      requests: defaultRequests,
    });
    expect(defaultSimulation.totalRequests).toBe(10000);
    for (const policy of POLICIES) {
      const stats = defaultSimulation.results[policy];
      expect(stats.hits + stats.misses).toBe(10000);
      expect(stats.evictions).toBeGreaterThan(0);
    }

    const traceRequests = multipleBreakingStories({
      requests: 80,
      articles: 15,
      breakingArticles: 3,
      burstStart: 25,
      burstLength: 30,
      seed: 17,
    });
    const traced = runSimulation({
      capacity: 4,
      requests: Object.freeze(traceRequests),
      policies: POLICIES,
      includeSteps: true,
    });

    for (const policy of POLICIES) {
      const { steps, hits, misses, evictions } = traced.results[policy];
      expect(steps).toHaveLength(traceRequests.length);
      expect(evictions).toBeGreaterThan(0);

      let stepHits = 0;
      let stepMisses = 0;
      let stepEvictions = 0;

      for (let i = 0; i < steps.length; i += 1) {
        const step = steps[i];
        expect(step.key).toBe(traceRequests[i]);
        expect(['HIT', 'MISS']).toContain(step.status);
        expect(Array.isArray(step.cacheState)).toBe(true);
        expect(step.cacheState.length).toBeLessThanOrEqual(4);
        expect(step.cacheState.every((key) => /^article:\d+$/.test(key))).toBe(true);

        if (step.status === 'HIT') {
          stepHits += 1;
          expect(step.evicted).toBeNull();
        } else {
          stepMisses += 1;
        }

        if (step.evicted !== null) {
          stepEvictions += 1;
          expect(step.evicted).toMatch(/^article:\d+$/);
        }
      }

      expect(stepHits).toBe(hits);
      expect(stepMisses).toBe(misses);
      expect(stepEvictions).toBe(evictions);
    }
  });
});
