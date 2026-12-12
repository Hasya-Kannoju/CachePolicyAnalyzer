const {
  uniform,
  zipfian,
  recencyBiased,
  DEFAULTS,
} = require('../../algorithms/workloads');
const uniformDirect = require('../../algorithms/workloads/uniform');
const zipfianDirect = require('../../algorithms/workloads/zipfian');
const recencyDirect = require('../../algorithms/workloads/recencyBiased');

/**
 * Compute fraction of requests (i >= 1) that reuse a key from the trailing
 * windowSize distinct keys seen so far.
 * @param {Array<string>} keys
 * @param {number} windowSize
 * @returns {number}
 */
function measureWindowReuseRate(keys, windowSize) {
  const recent = [];
  let reuses = 0;

  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];
    const idx = recent.indexOf(key);
    if (i > 0 && idx !== -1) {
      reuses += 1;
    }

    if (idx !== -1) {
      recent.splice(idx, 1);
    } else if (recent.length >= windowSize) {
      recent.shift();
    }
    recent.push(key);
  }

  return reuses / (keys.length - 1);
}

describe('workloads exports and defaults', () => {
  test('exports uniform, zipfian, recencyBiased, and expected defaults', () => {
    expect(uniform).toBe(uniformDirect);
    expect(zipfian).toBe(zipfianDirect);
    expect(recencyBiased).toBe(recencyDirect);
    expect(DEFAULTS).toEqual({
      requests: 10000,
      products: 500,
      skew: 1.0,
      windowSize: 30,
      reuseProbability: 0.8,
      seed: 42,
    });
  });

  test.each([
    ['uniform', uniform],
    ['zipfian', zipfian],
    ['recencyBiased', recencyBiased],
  ])('%s uses default length 10000 and formats keys as "product:<id>" within 1..products', (_, fn) => {
    const keys = fn();
    expect(keys).toHaveLength(10000);
    expect(keys.every((key) => /^product:\d+$/.test(key))).toBe(true);

    const ids = keys.map((key) => Number(key.split(':')[1]));
    expect(Math.min(...ids)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...ids)).toBeLessThanOrEqual(500);
    expect(keys).toContain('product:101');
  });

  test.each([
    ['uniform', uniform],
    ['zipfian', zipfian],
    ['recencyBiased', recencyBiased],
  ])('%s respects custom request lengths and products = 1', (_, fn) => {
    const single = fn({ requests: 5, products: 1, seed: 7 });
    expect(single).toEqual(['product:1', 'product:1', 'product:1', 'product:1', 'product:1']);
    expect(fn({ requests: 25, products: 10 })).toHaveLength(25);
  });
});

describe('determinism', () => {
  test('produces identical sequences for identical options and seed across all generators', () => {
    expect(uniform({ requests: 500, products: 100, seed: 99 })).toEqual(
      uniform({ requests: 500, products: 100, seed: 99 })
    );
    expect(zipfian({ requests: 500, products: 100, skew: 1.2, seed: 99 })).toEqual(
      zipfian({ requests: 500, products: 100, skew: 1.2, seed: 99 })
    );
    expect(
      recencyBiased({ requests: 500, products: 100, windowSize: 15, reuseProbability: 0.75, seed: 99 })
    ).toEqual(
      recencyBiased({ requests: 500, products: 100, windowSize: 15, reuseProbability: 0.75, seed: 99 })
    );
  });

  test('produces different sequences for different seeds and supports 0 or negative seeds', () => {
    expect(uniform({ requests: 50, seed: 1 })).not.toEqual(uniform({ requests: 50, seed: 2 }));
    expect(zipfian({ requests: 50, seed: 1 })).not.toEqual(zipfian({ requests: 50, seed: 2 }));
    expect(recencyBiased({ requests: 50, seed: 1 })).not.toEqual(
      recencyBiased({ requests: 50, seed: 2 })
    );

    expect(uniform({ requests: 20, seed: 0 })).toEqual(uniform({ requests: 20, seed: 0 }));
    expect(zipfian({ requests: 20, seed: -42 })).toEqual(zipfian({ requests: 20, seed: -42 }));
  });
});

describe('input validation', () => {
  test.each([null, 'bad', 123, true, []])(
    'rejects non-object options %p for all generators',
    (invalidOptions) => {
      expect(() => uniform(invalidOptions)).toThrow(TypeError);
      expect(() => zipfian(invalidOptions)).toThrow(TypeError);
      expect(() => recencyBiased(invalidOptions)).toThrow(TypeError);
    }
  );

  test.each([0, -1, 1.5, NaN, Infinity, '10', null])(
    'rejects invalid requests %p',
    (invalidRequests) => {
      expect(() => uniform({ requests: invalidRequests })).toThrow();
      expect(() => zipfian({ requests: invalidRequests })).toThrow();
      expect(() => recencyBiased({ requests: invalidRequests })).toThrow();
    }
  );

  test.each([0, -1, 2.5, NaN, Infinity, '500', null])(
    'rejects invalid products %p',
    (invalidProducts) => {
      expect(() => uniform({ products: invalidProducts })).toThrow();
      expect(() => zipfian({ products: invalidProducts })).toThrow();
      expect(() => recencyBiased({ products: invalidProducts })).toThrow();
    }
  );

  test.each([1.5, NaN, Infinity, -Infinity, '42', null, true])(
    'rejects invalid seed %p',
    (invalidSeed) => {
      expect(() => uniform({ seed: invalidSeed })).toThrow(TypeError);
      expect(() => zipfian({ seed: invalidSeed })).toThrow(TypeError);
      expect(() => recencyBiased({ seed: invalidSeed })).toThrow(TypeError);
    }
  );

  test.each([-0.1, -1, NaN, Infinity, -Infinity, '1.0', null])(
    'rejects invalid zipfian skew %p',
    (invalidSkew) => {
      expect(() => zipfian({ skew: invalidSkew })).toThrow(RangeError);
    }
  );

  test.each([0, -5, 1.5, NaN, Infinity, '30', null])(
    'rejects invalid recencyBiased windowSize %p',
    (invalidWindow) => {
      expect(() => recencyBiased({ windowSize: invalidWindow })).toThrow(RangeError);
    }
  );

  test.each([-0.01, 1.01, NaN, Infinity, -Infinity, '0.8', null])(
    'rejects invalid recencyBiased reuseProbability %p',
    (invalidProb) => {
      expect(() => recencyBiased({ reuseProbability: invalidProb })).toThrow(RangeError);
    }
  );
});

describe('statistical distribution properties', () => {
  test('uniform distributes requests broadly across products', () => {
    const requests = 10000;
    const products = 50;
    const keys = uniform({ requests, products, seed: 42 });

    const counts = new Map();
    for (const key of keys) {
      counts.set(key, (counts.get(key) || 0) + 1);
    }

    expect(counts.size).toBe(products);
    const expected = requests / products; // 200
    for (const count of counts.values()) {
      expect(count).toBeGreaterThan(expected * 0.65);
      expect(count).toBeLessThan(expected * 1.35);
    }
  });

  test('zipfian concentrates over 60% of requests in the top 20% of products', () => {
    const requests = 10000;
    const products = 500;
    const keys = zipfian({ requests, products, skew: 1.0, seed: 42 });

    const counts = new Map();
    for (const key of keys) {
      counts.set(key, (counts.get(key) || 0) + 1);
    }

    const topCount = Math.floor(products * 0.2); // 100
    const sortedCounts = [...counts.values()].sort((a, b) => b - a);
    const topObservedRequests = sortedCounts.slice(0, topCount).reduce((sum, c) => sum + c, 0);

    let topRankRequests = 0;
    for (let rank = 1; rank <= topCount; rank += 1) {
      topRankRequests += counts.get(`product:${rank}`) || 0;
    }

    expect(topObservedRequests / requests).toBeGreaterThan(0.6);
    expect(topRankRequests / requests).toBeGreaterThan(0.6);
  });

  test('zipfian skew = 0 spreads requests uniformly while higher skew concentrates more', () => {
    const flatKeys = zipfian({ requests: 5000, products: 50, skew: 0, seed: 42 });
    const skewedKeys = zipfian({ requests: 5000, products: 50, skew: 1.5, seed: 42 });

    const countTop = (keys, topN) => {
      const counts = new Map();
      for (const key of keys) {
        counts.set(key, (counts.get(key) || 0) + 1);
      }
      return [...counts.values()]
        .sort((a, b) => b - a)
        .slice(0, topN)
        .reduce((sum, c) => sum + c, 0);
    };

    const flatTop10Share = countTop(flatKeys, 10) / flatKeys.length;
    const skewedTop10Share = countTop(skewedKeys, 10) / skewedKeys.length;

    expect(flatTop10Share).toBeLessThan(0.3);
    expect(skewedTop10Share).toBeGreaterThan(0.8);
  });

  test('recencyBiased exhibits clearly higher recency reuse than uniform', () => {
    const windowSize = 30;
    const uniformKeys = uniform({ requests: 10000, products: 500, seed: 42 });
    const recencyKeys = recencyBiased({
      requests: 10000,
      products: 500,
      windowSize,
      reuseProbability: 0.8,
      seed: 42,
    });

    const uniformReuseRate = measureWindowReuseRate(uniformKeys, windowSize);
    const recencyReuseRate = measureWindowReuseRate(recencyKeys, windowSize);

    expect(uniformReuseRate).toBeLessThan(0.15);
    expect(recencyReuseRate).toBeGreaterThan(0.75);
    expect(recencyReuseRate).toBeGreaterThan(uniformReuseRate * 5);
  });

  test('recencyBiased popular working set shifts over time and handles boundary options', () => {
    const keys = recencyBiased({
      requests: 5000,
      products: 500,
      windowSize: 20,
      reuseProbability: 0.8,
      seed: 42,
    });

    const firstSlice = new Set(keys.slice(0, 500));
    const lastSlice = new Set(keys.slice(4500, 5000));
    let overlap = 0;
    for (const key of lastSlice) {
      if (firstSlice.has(key)) {
        overlap += 1;
      }
    }

    // With 500 products and shifting window of 20, early and late popular sets diverge substantially
    expect(overlap).toBeLessThan(lastSlice.size * 0.5);

    // reuseProbability = 1 always reuses from the first key onward
    const sticky = recencyBiased({ requests: 50, products: 100, windowSize: 5, reuseProbability: 1 });
    expect(new Set(sticky).size).toBe(1);

    // windowSize > products works cleanly
    const smallCatalog = recencyBiased({ requests: 100, products: 10, windowSize: 30 });
    expect(smallCatalog).toHaveLength(100);
  });
});
