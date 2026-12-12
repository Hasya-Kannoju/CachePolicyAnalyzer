const request = require('supertest');
const app = require('../../backend/src/app');
const simulationService = require('../../backend/src/services/simulationService');

describe('Backend API', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('GET /api/health', () => {
    test('returns 200 with { status: "ok" } and CORS headers', async () => {
      const res = await request(app).get('/api/health');

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ status: 'ok' });
      expect(res.headers['access-control-allow-origin']).toBe('*');
    });
  });

  describe('404 handling', () => {
    test('returns JSON 404 for unknown endpoints', async () => {
      const res = await request(app).get('/api/does-not-exist');

      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: 'Route not found' });
    });
  });

  describe('POST /api/simulate with direct requests array', () => {
    test('verifies sample sequence [101, 102, 103, 101, 104] with capacity 3 yields 1 hit, 4 misses, 1 eviction, 20% hitRate', async () => {
      const res = await request(app)
        .post('/api/simulate')
        .send({
          capacity: 3,
          requests: [101, 102, 103, 101, 104],
        });

      expect(res.status).toBe(200);
      expect(res.body.capacity).toBe(3);
      expect(res.body.totalRequests).toBe(5);
      expect(res.body.bestByHitRate).toEqual(['LRU', 'LFU', 'FIFO']);

      for (const policy of ['LRU', 'LFU', 'FIFO']) {
        const stats = res.body.results[policy];
        expect(stats.hits).toBe(1);
        expect(stats.misses).toBe(4);
        expect(stats.evictions).toBe(1);
        expect(stats.totalRequests).toBe(5);
        expect(stats.hitRate).toBe(20);
        expect(stats.missRate).toBe(80);
        expect(typeof stats.executionTimeMs).toBe('number');
        expect(stats.executionTimeMs).toBeGreaterThanOrEqual(0);
        expect(stats.steps).toBeUndefined();
      }
    });

    test('supports includeSteps: true and returns executionTimeMs: null with step snapshots', async () => {
      const res = await request(app)
        .post('/api/simulate')
        .send({
          capacity: 2,
          requests: ['A', 'B', 'A', 'C'],
          includeSteps: true,
        });

      expect(res.status).toBe(200);
      expect(res.body.results.LRU.executionTimeMs).toBeNull();
      expect(res.body.results.LFU.executionTimeMs).toBeNull();
      expect(res.body.results.FIFO.executionTimeMs).toBeNull();
      expect(res.body.results.LRU.steps[3].evicted).toBe('B');
      expect(res.body.results.LFU.steps[3].evicted).toBe('B');
      expect(res.body.results.FIFO.steps[3].evicted).toBe('A');
    });

    test('supports empty requests array and custom policies subset', async () => {
      const res = await request(app)
        .post('/api/simulate')
        .send({
          capacity: 2,
          requests: [],
          policies: ['LRU', 'FIFO'],
        });

      expect(res.status).toBe(200);
      expect(res.body.totalRequests).toBe(0);
      expect(res.body.bestByHitRate).toEqual([]);
      expect(Object.keys(res.body.results)).toEqual(['LRU', 'FIFO']);
    });
  });

  describe('POST /api/simulate with generated workloads', () => {
    test('runs deterministic uniform workload simulation', async () => {
      const payload = {
        capacity: 15,
        workload: {
          type: 'uniform',
          requests: 250,
          products: 60,
          seed: 42,
        },
      };

      const first = await request(app).post('/api/simulate').send(payload);
      const second = await request(app).post('/api/simulate').send(payload);

      expect(first.status).toBe(200);
      expect(first.body.capacity).toBe(15);
      expect(first.body.totalRequests).toBe(250);
      expect(first.body.bestByHitRate.length).toBeGreaterThanOrEqual(1);
      for (const policy of ['LRU', 'LFU', 'FIFO']) {
        expect(first.body.results[policy].totalRequests).toBe(250);
        expect(first.body.results[policy].hits).toBe(second.body.results[policy].hits);
        expect(first.body.results[policy].misses).toBe(second.body.results[policy].misses);
      }
    });

    test('runs deterministic zipfian workload simulation', async () => {
      const payload = {
        capacity: 15,
        workload: {
          type: 'zipfian',
          requests: 300,
          products: 100,
          skew: 1.1,
          seed: 99,
        },
      };

      const first = await request(app).post('/api/simulate').send(payload);
      const second = await request(app).post('/api/simulate').send(payload);

      expect(first.status).toBe(200);
      expect(first.body.totalRequests).toBe(300);
      for (const policy of ['LRU', 'LFU', 'FIFO']) {
        expect(first.body.results[policy].hitRate).toBe(second.body.results[policy].hitRate);
      }
    });

    test('runs deterministic recencyBiased workload simulation with includeSteps', async () => {
      const payload = {
        capacity: 15,
        includeSteps: true,
        workload: {
          type: 'recencyBiased',
          requests: 200,
          products: 100,
          windowSize: 20,
          reuseProbability: 0.85,
          seed: 7,
        },
      };

      const res = await request(app).post('/api/simulate').send(payload);

      expect(res.status).toBe(200);
      expect(res.body.totalRequests).toBe(200);
      for (const policy of ['LRU', 'LFU', 'FIFO']) {
        expect(res.body.results[policy].executionTimeMs).toBeNull();
        expect(res.body.results[policy].steps).toHaveLength(200);
      }
    });

    test('accepts upper boundary limits (capacity 10000, products 10000, requests 1000 with includeSteps)', async () => {
      const res = await request(app)
        .post('/api/simulate')
        .send({
          capacity: 10000,
          includeSteps: true,
          workload: {
            type: 'uniform',
            requests: 1000,
            products: 10000,
            seed: 42,
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.capacity).toBe(10000);
      expect(res.body.totalRequests).toBe(1000);
      expect(res.body.results.LRU.steps).toHaveLength(1000);
    });
  });

  describe('HTTP 400 validation and error handling', () => {
    test('returns 400 with { error } for malformed JSON', async () => {
      const res = await request(app)
        .post('/api/simulate')
        .set('Content-Type', 'application/json')
        .send('{"capacity": 3, "requests": [1, 2');

      expect(res.status).toBe(400);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
      expect(res.body.stack).toBeUndefined();
    });

    test.each([
      ['missing capacity', { requests: [1, 2] }],
      ['non-integer capacity', { capacity: 2.5, requests: [1, 2] }],
      ['zero capacity', { capacity: 0, requests: [1, 2] }],
      ['capacity over 10000', { capacity: 10001, requests: [1, 2] }],
      ['non-boolean includeSteps string', { capacity: 2, requests: [1], includeSteps: 'true' }],
      ['non-boolean includeSteps number', { capacity: 2, requests: [1], includeSteps: 1 }],
      ['non-boolean includeSteps null', { capacity: 2, requests: [1], includeSteps: null }],
      ['neither requests nor workload', { capacity: 2 }],
      ['both requests and workload', { capacity: 2, requests: [1], workload: { type: 'uniform', requests: 10 } }],
      ['requests not an array', { capacity: 2, requests: 'abc' }],
      ['requests containing null (algorithm TypeError)', { capacity: 2, requests: [1, null, 2] }],
      ['requests over 100000', { capacity: 2, requests: new Array(100001).fill(1) }],
      ['requests over 1000 with includeSteps true', { capacity: 2, includeSteps: true, requests: new Array(1001).fill(1) }],
      ['unsupported policies (algorithm RangeError)', { capacity: 2, requests: [1], policies: ['RANDOM'] }],
      ['workload not an object', { capacity: 2, workload: 'uniform' }],
      ['workload missing type', { capacity: 2, workload: { requests: 10 } }],
      ['workload unknown type', { capacity: 2, workload: { type: 'optimal', requests: 10 } }],
      ['workload prototype type', { capacity: 2, workload: { type: 'toString', requests: 10 } }],
      ['workload missing requests count', { capacity: 2, workload: { type: 'uniform' } }],
      ['workload non-positive requests count', { capacity: 2, workload: { type: 'uniform', requests: 0 } }],
      ['workload requests over 100000', { capacity: 2, workload: { type: 'uniform', requests: 100001 } }],
      ['workload requests over 1000 with includeSteps true', { capacity: 2, includeSteps: true, workload: { type: 'uniform', requests: 1001 } }],
      ['workload products over 10000', { capacity: 2, workload: { type: 'uniform', requests: 10, products: 10001 } }],
      ['workload invalid products (0)', { capacity: 2, workload: { type: 'uniform', requests: 10, products: 0 } }],
      ['zipfian negative skew (algorithm RangeError)', { capacity: 2, workload: { type: 'zipfian', requests: 10, skew: -0.5 } }],
      ['recencyBiased probability > 1 (algorithm RangeError)', { capacity: 2, workload: { type: 'recencyBiased', requests: 10, reuseProbability: 1.2 } }],
      ['recencyBiased windowSize <= 0 (algorithm RangeError)', { capacity: 2, workload: { type: 'recencyBiased', requests: 10, windowSize: 0 } }],
      ['invalid seed string (algorithm TypeError)', { capacity: 2, workload: { type: 'uniform', requests: 10, seed: 'abc' } }],
    ])('returns 400 for %s', async (_, payload) => {
      const res = await request(app).post('/api/simulate').send(payload);

      expect(res.status).toBe(400);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.error.length).toBeGreaterThan(0);
      expect(res.body.stack).toBeUndefined();
    });

    test('returns 400 when JSON body is an array instead of an object', async () => {
      const res = await request(app)
        .post('/api/simulate')
        .set('Content-Type', 'application/json')
        .send('[1, 2, 3]');

      expect(res.status).toBe(400);
      expect(typeof res.body.error).toBe('string');
      expect(res.body.stack).toBeUndefined();
    });
  });

  describe('HTTP 500 unexpected error handling', () => {
    test('returns 500 without exposing stack traces or internal messages', async () => {
      jest.spyOn(simulationService, 'executeSimulation').mockImplementation(() => {
        throw new Error('Sensitive internal failure at secret/path.js');
      });

      const res = await request(app)
        .post('/api/simulate')
        .send({ capacity: 3, requests: [1, 2, 3] });

      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: 'Internal server error' });
      expect(res.body.stack).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toContain('Sensitive internal failure');
      expect(JSON.stringify(res.body)).not.toContain('secret/path.js');
    });
  });
});