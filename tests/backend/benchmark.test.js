const request = require('supertest');
const app = require('../../backend/src/app');
const simulationService = require('../../backend/src/services/simulationService');
const simulator = require('../../algorithms/src');
const workloads = require('../../algorithms/workloads');

describe('POST /api/benchmark', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('successful benchmarks and defaults', () => {
    test('runs with all defaults when body is {}', async () => {
      const res = await request(app).post('/api/benchmark').send({});

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.benchmarks)).toBe(true);
      expect(res.body.benchmarks).toHaveLength(6);

      const expectedPairs = [
        ['zipfian', 10],
        ['zipfian', 50],
        ['zipfian', 100],
        ['recencyBiased', 10],
        ['recencyBiased', 50],
        ['recencyBiased', 100],
      ];

      res.body.benchmarks.forEach((entry, index) => {
        const [expectedWorkload, expectedCapacity] = expectedPairs[index];
        expect(entry.workload).toBe(expectedWorkload);
        expect(entry.capacity).toBe(expectedCapacity);
        expect(Array.isArray(entry.bestByHitRate)).toBe(true);
        expect(entry.bestByHitRate.length).toBeGreaterThanOrEqual(1);
        expect(Object.keys(entry.results)).toEqual(['LRU', 'LFU', 'FIFO']);

        for (const policy of ['LRU', 'LFU', 'FIFO']) {
          const stats = entry.results[policy];
          expect(stats.totalRequests).toBe(10000);
          expect(typeof stats.hits).toBe('number');
          expect(typeof stats.misses).toBe('number');
          expect(typeof stats.evictions).toBe('number');
          expect(typeof stats.hitRate).toBe('number');
          expect(typeof stats.missRate).toBe('number');
          expect(typeof stats.executionTimeMs).toBe('number');
          expect(stats.executionTimeMs).toBeGreaterThanOrEqual(0);
          expect(stats.steps).toBeUndefined();
        }
      });
    });

    test('runs with all defaults when request has no body', async () => {
      const res = await request(app).post('/api/benchmark');

      expect(res.status).toBe(200);
      expect(res.body.benchmarks).toHaveLength(6);
      expect(res.body.benchmarks[0].results.LRU.totalRequests).toBe(10000);
    });

    test('runs multiple custom capacities across both workloads and allows up to 10 capacities', async () => {
      const capacities = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512];
      const res = await request(app)
        .post('/api/benchmark')
        .send({
          capacities,
          requests: 300,
          products: 200,
          seed: 7,
        });

      expect(res.status).toBe(200);
      expect(res.body.benchmarks).toHaveLength(20);

      const zipfianEntries = res.body.benchmarks.filter((b) => b.workload === 'zipfian');
      const recencyEntries = res.body.benchmarks.filter((b) => b.workload === 'recencyBiased');
      expect(zipfianEntries.map((b) => b.capacity)).toEqual(capacities);
      expect(recencyEntries.map((b) => b.capacity)).toEqual(capacities);
      expect(zipfianEntries.every((b) => b.results.LRU.totalRequests === 300)).toBe(true);
      expect(recencyEntries.every((b) => b.results.LFU.totalRequests === 300)).toBe(true);
    });
  });

  describe('sequence reuse and determinism', () => {
    test('generates one sequence per workload and reuses that identical array across all capacities', async () => {
      const zipfSpy = jest.spyOn(workloads, 'zipfian');
      const recencySpy = jest.spyOn(workloads, 'recencyBiased');
      const simSpy = jest.spyOn(simulator, 'runSimulation');

      const res = await request(app)
        .post('/api/benchmark')
        .send({
          capacities: [10, 25, 50],
          requests: 400,
          products: 100,
          seed: 17,
        });

      expect(res.status).toBe(200);
      expect(zipfSpy).toHaveBeenCalledTimes(1);
      expect(zipfSpy).toHaveBeenCalledWith({ requests: 400, products: 100, seed: 17 });
      expect(recencySpy).toHaveBeenCalledTimes(1);
      expect(recencySpy).toHaveBeenCalledWith({ requests: 400, products: 100, seed: 17 });

      const generatedZipf = zipfSpy.mock.results[0].value;
      const generatedRecency = recencySpy.mock.results[0].value;

      expect(simSpy).toHaveBeenCalledTimes(6);

      // First 3 calls are zipfian capacities [10, 25, 50]
      for (let i = 0; i < 3; i += 1) {
        expect(simSpy.mock.calls[i][0].requests).toBe(generatedZipf);
        expect(simSpy.mock.calls[i][0].includeSteps).toBe(false);
        expect(simSpy.mock.calls[i][0].policies).toEqual(['LRU', 'LFU', 'FIFO']);
      }

      // Next 3 calls are recencyBiased capacities [10, 25, 50]
      for (let i = 3; i < 6; i += 1) {
        expect(simSpy.mock.calls[i][0].requests).toBe(generatedRecency);
        expect(simSpy.mock.calls[i][0].includeSteps).toBe(false);
        expect(simSpy.mock.calls[i][0].policies).toEqual(['LRU', 'LFU', 'FIFO']);
      }
    });

    test('produces deterministic results for identical seeds and varies for different seeds', async () => {
      const payload = {
        capacities: [5, 20],
        requests: 500,
        products: 120,
        seed: 123,
      };

      const first = await request(app).post('/api/benchmark').send(payload);
      const second = await request(app).post('/api/benchmark').send(payload);
      const differentSeed = await request(app)
        .post('/api/benchmark')
        .send({ ...payload, seed: 124 });

      expect(first.status).toBe(200);
      expect(second.status).toBe(200);
      expect(differentSeed.status).toBe(200);

      first.body.benchmarks.forEach((entry, idx) => {
        const match = second.body.benchmarks[idx];
        expect(entry.workload).toBe(match.workload);
        expect(entry.capacity).toBe(match.capacity);
        expect(entry.bestByHitRate).toEqual(match.bestByHitRate);
        for (const policy of ['LRU', 'LFU', 'FIFO']) {
          expect(entry.results[policy].hits).toBe(match.results[policy].hits);
          expect(entry.results[policy].misses).toBe(match.results[policy].misses);
          expect(entry.results[policy].evictions).toBe(match.results[policy].evictions);
          expect(entry.results[policy].hitRate).toBe(match.results[policy].hitRate);
          expect(entry.results[policy].missRate).toBe(match.results[policy].missRate);
        }
      });

      const firstHitRates = first.body.benchmarks.map((b) => b.results.LRU.hitRate);
      const otherHitRates = differentSeed.body.benchmarks.map((b) => b.results.LRU.hitRate);
      expect(firstHitRates).not.toEqual(otherHitRates);
    });

    test('supports seed 0 and negative integer seeds', async () => {
      const zeroSeed = await request(app)
        .post('/api/benchmark')
        .send({ capacities: [10], requests: 100, products: 50, seed: 0 });
      const negSeed = await request(app)
        .post('/api/benchmark')
        .send({ capacities: [10], requests: 100, products: 50, seed: -42 });

      expect(zeroSeed.status).toBe(200);
      expect(negSeed.status).toBe(200);
    });
  });

  describe('validation and error handling', () => {
    test.each([
      ['capacities not an array (number)', { capacities: 10 }],
      ['capacities not an array (string)', { capacities: '10' }],
      ['capacities is null', { capacities: null }],
      ['capacities is empty array', { capacities: [] }],
      ['more than 10 capacities', { capacities: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }],
      ['capacity is 0', { capacities: [10, 0] }],
      ['capacity is negative', { capacities: [10, -5] }],
      ['capacity is float', { capacities: [10, 2.5] }],
      ['capacity is string', { capacities: [10, '50'] }],
      ['capacity is null', { capacities: [null] }],
      ['capacity exceeds 10000', { capacities: [10001] }],
      ['requests is 0', { requests: 0 }],
      ['requests is negative', { requests: -10 }],
      ['requests is float', { requests: 10.5 }],
      ['requests is null', { requests: null }],
      ['requests exceeds 100000', { requests: 100001 }],
      ['products is 0', { products: 0 }],
      ['products is negative', { products: -1 }],
      ['products is float', { products: 5.5 }],
      ['products is null', { products: null }],
      ['products exceeds 10000', { products: 10001 }],
      ['seed is float', { seed: 1.5 }],
      ['seed is string', { seed: '42' }],
      ['seed is null', { seed: null }],
      ['seed is boolean', { seed: true }],
    ])('returns 400 when %s', async (_, payload) => {
      const res = await request(app).post('/api/benchmark').send(payload);

      expect(res.status).toBe(400);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
      expect(res.body.stack).toBeUndefined();
    });

    test('returns 400 for malformed JSON body', async () => {
      const res = await request(app)
        .post('/api/benchmark')
        .set('Content-Type', 'application/json')
        .send('{"capacities": [10, 50');

      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: 'Invalid JSON payload' });
      expect(res.body.stack).toBeUndefined();
    });

    test.each(['[10, 50]', 'null', '"hello"', '123'])(
      'returns 400 when JSON body is non-object (%s)',
      async (rawJson) => {
        const res = await request(app)
          .post('/api/benchmark')
          .set('Content-Type', 'application/json')
          .send(rawJson);

        expect(res.status).toBe(400);
        expect(typeof res.body.error).toBe('string');
        expect(res.body.stack).toBeUndefined();
      }
    );

    test('returns 500 without exposing stack traces on unexpected internal error', async () => {
      jest.spyOn(simulationService, 'executeBenchmark').mockImplementation(() => {
        throw new Error('Unexpected internal database or memory failure');
      });

      const res = await request(app).post('/api/benchmark').send({});

      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: 'Internal server error' });
      expect(res.body.stack).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toContain('Unexpected internal');
    });
  });
});