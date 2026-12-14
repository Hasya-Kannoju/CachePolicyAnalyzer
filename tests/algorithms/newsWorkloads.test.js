const workloads = require('../../algorithms/workloads');
const normalNewsDirect = require('../../algorithms/workloads/normalNews');
const trendingNewsDirect = require('../../algorithms/workloads/trendingNews');
const breakingNewsExplosionDirect = require('../../algorithms/workloads/breakingNewsExplosion');
const multipleBreakingStoriesDirect = require('../../algorithms/workloads/multipleBreakingStories');

const {
  uniform,
  zipfian,
  recencyBiased,
  normalNews,
  trendingNews,
  breakingNewsExplosion,
  multipleBreakingStories,
  DEFAULTS,
} = workloads;

describe('news workload exports', () => {
  test('exports all news workloads while preserving all existing workload exports', () => {
    expect(typeof normalNews).toBe('function');
    expect(normalNews.name).toBe('normalNews');
    expect(normalNews).toBe(normalNewsDirect);

    expect(typeof trendingNews).toBe('function');
    expect(trendingNews.name).toBe('trendingNews');
    expect(trendingNews).toBe(trendingNewsDirect);

    expect(typeof breakingNewsExplosion).toBe('function');
    expect(breakingNewsExplosion.name).toBe('breakingNewsExplosion');
    expect(breakingNewsExplosion).toBe(breakingNewsExplosionDirect);

    expect(typeof multipleBreakingStories).toBe('function');
    expect(multipleBreakingStories.name).toBe('multipleBreakingStories');
    expect(multipleBreakingStories).toBe(multipleBreakingStoriesDirect);

    expect(typeof uniform).toBe('function');
    expect(typeof zipfian).toBe('function');
    expect(typeof recencyBiased).toBe('function');
    expect(DEFAULTS).toEqual({
      requests: 10000,
      products: 500,
      skew: 1.0,
      windowSize: 30,
      reuseProbability: 0.8,
      seed: 42,
    });
  });
});

describe('normalNews', () => {
  describe('defaults, request counts, and article key format', () => {
    test('uses defaults (10000 requests, 100 articles, seed 42) and formats keys as "article:<id>"', () => {
      const keys = normalNews();

      expect(keys).toHaveLength(10000);
      expect(keys.every((key) => /^article:\d+$/.test(key))).toBe(true);

      const ids = keys.map((key) => Number(key.split(':')[1]));
      expect(Math.min(...ids)).toBeGreaterThanOrEqual(1);
      expect(Math.max(...ids)).toBeLessThanOrEqual(100);
    });

    test('respects custom request counts and article ranges including articles = 1', () => {
      const singleArticle = normalNews({ requests: 5, articles: 1, seed: 7 });
      expect(singleArticle).toEqual([
        'article:1',
        'article:1',
        'article:1',
        'article:1',
        'article:1',
      ]);

      const custom = normalNews({ requests: 25, articles: 12, seed: 9 });
      expect(custom).toHaveLength(25);
      expect(custom.every((key) => /^article:\d+$/.test(key))).toBe(true);

      const ids = custom.map((key) => Number(key.split(':')[1]));
      expect(Math.min(...ids)).toBeGreaterThanOrEqual(1);
      expect(Math.max(...ids)).toBeLessThanOrEqual(12);
    });

    test('treats explicit undefined options as defaults and does not mutate supplied options', () => {
      const options = Object.freeze({
        requests: 20,
        articles: 5,
        seed: 123,
      });

      expect(normalNews(options)).toEqual(
        normalNews({ requests: 20, articles: 5, seed: 123 })
      );
      expect(options).toEqual({ requests: 20, articles: 5, seed: 123 });

      expect(
        normalNews({ requests: undefined, articles: undefined, seed: undefined })
      ).toEqual(normalNews());
    });
  });

  describe('determinism', () => {
    test('produces identical sequences for identical options and seed', () => {
      expect(normalNews()).toEqual(normalNews());
      expect(normalNews({ requests: 500, articles: 50, seed: 99 })).toEqual(
        normalNews({ requests: 500, articles: 50, seed: 99 })
      );
    });

    test('produces different sequences for different seeds and supports 0 or negative seeds', () => {
      expect(normalNews({ requests: 50, seed: 1 })).not.toEqual(
        normalNews({ requests: 50, seed: 2 })
      );
      expect(normalNews({ requests: 20, seed: 0 })).toEqual(
        normalNews({ requests: 20, seed: 0 })
      );
      expect(normalNews({ requests: 20, seed: -42 })).toEqual(
        normalNews({ requests: 20, seed: -42 })
      );
    });
  });

  describe('distribution properties', () => {
    test('distributes requests approximately uniformly across available articles', () => {
      const requests = 10000;
      const articles = 100;
      const keys = normalNews({ requests, articles, seed: 42 });

      const counts = new Map();
      for (const key of keys) {
        counts.set(key, (counts.get(key) || 0) + 1);
      }

      expect(counts.size).toBe(articles);
      const expected = requests / articles; // 100
      for (const count of counts.values()) {
        expect(count).toBeGreaterThan(expected * 0.6);
        expect(count).toBeLessThan(expected * 1.4);
      }
    });
  });

  describe('input validation', () => {
    test.each([null, 'bad', 123, true, []])(
      'rejects non-object options %p with TypeError',
      (invalidOptions) => {
        expect(() => normalNews(invalidOptions)).toThrow(TypeError);
      }
    );

    test.each([0, -1, 1.5, NaN, Infinity, -Infinity, '10', null, true])(
      'rejects invalid requests %p with RangeError',
      (invalidRequests) => {
        expect(() => normalNews({ requests: invalidRequests })).toThrow(RangeError);
      }
    );

    test.each([0, -1, 2.5, NaN, Infinity, -Infinity, '100', null, false])(
      'rejects invalid articles %p with RangeError',
      (invalidArticles) => {
        expect(() => normalNews({ articles: invalidArticles })).toThrow(RangeError);
      }
    );

    test.each([1.5, NaN, Infinity, -Infinity, '42', null, true])(
      'rejects invalid seed %p with TypeError',
      (invalidSeed) => {
        expect(() => normalNews({ seed: invalidSeed })).toThrow(TypeError);
      }
    );
  });
});

describe('trendingNews', () => {
  describe('defaults, request counts, and article key format', () => {
    test('uses defaults (10000 requests, 100 articles, 10 trending, 0.8 probability, seed 42) and formats keys as "article:<id>"', () => {
      const keys = trendingNews();

      expect(keys).toHaveLength(10000);
      expect(keys.every((key) => /^article:\d+$/.test(key))).toBe(true);

      const ids = keys.map((key) => Number(key.split(':')[1]));
      expect(Math.min(...ids)).toBeGreaterThanOrEqual(1);
      expect(Math.max(...ids)).toBeLessThanOrEqual(100);
    });

    test('respects custom request counts and article ranges', () => {
      const custom = trendingNews({
        requests: 40,
        articles: 20,
        trendingArticles: 4,
        trendingProbability: 0.75,
        seed: 9,
      });

      expect(custom).toHaveLength(40);
      expect(custom.every((key) => /^article:\d+$/.test(key))).toBe(true);

      const ids = custom.map((key) => Number(key.split(':')[1]));
      expect(Math.min(...ids)).toBeGreaterThanOrEqual(1);
      expect(Math.max(...ids)).toBeLessThanOrEqual(20);
    });

    test('treats explicit undefined options as defaults and does not mutate supplied options', () => {
      const options = Object.freeze({
        requests: 25,
        articles: 15,
        trendingArticles: 3,
        trendingProbability: 0.7,
        seed: 123,
      });

      expect(trendingNews(options)).toEqual(
        trendingNews({
          requests: 25,
          articles: 15,
          trendingArticles: 3,
          trendingProbability: 0.7,
          seed: 123,
        })
      );
      expect(options).toEqual({
        requests: 25,
        articles: 15,
        trendingArticles: 3,
        trendingProbability: 0.7,
        seed: 123,
      });

      expect(
        trendingNews({
          requests: undefined,
          articles: undefined,
          trendingArticles: undefined,
          trendingProbability: undefined,
          seed: undefined,
        })
      ).toEqual(trendingNews());
    });
  });

  describe('determinism', () => {
    test('produces identical sequences for identical options and seed', () => {
      expect(trendingNews()).toEqual(trendingNews());
      expect(
        trendingNews({
          requests: 500,
          articles: 50,
          trendingArticles: 5,
          trendingProbability: 0.85,
          seed: 99,
        })
      ).toEqual(
        trendingNews({
          requests: 500,
          articles: 50,
          trendingArticles: 5,
          trendingProbability: 0.85,
          seed: 99,
        })
      );
    });

    test('produces different sequences for different seeds and supports 0 or negative seeds', () => {
      expect(trendingNews({ requests: 50, seed: 1 })).not.toEqual(
        trendingNews({ requests: 50, seed: 2 })
      );
      expect(trendingNews({ requests: 20, seed: 0 })).toEqual(
        trendingNews({ requests: 20, seed: 0 })
      );
      expect(trendingNews({ requests: 20, seed: -42 })).toEqual(
        trendingNews({ requests: 20, seed: -42 })
      );
    });
  });

  describe('distribution properties and edge cases', () => {
    test('gives trending articles substantially more requests than non-trending articles under defaults', () => {
      const requests = 10000;
      const articles = 100;
      const trendingArticles = 10;
      const keys = trendingNews({ requests, articles, trendingArticles, seed: 42 });

      let trendingCount = 0;
      let nonTrendingCount = 0;

      for (const key of keys) {
        const id = Number(key.split(':')[1]);
        if (id <= trendingArticles) {
          trendingCount += 1;
        } else {
          nonTrendingCount += 1;
        }
      }

      const trendingShare = trendingCount / requests;
      const nonTrendingShare = nonTrendingCount / requests;
      const avgPerTrendingArticle = trendingCount / trendingArticles;
      const avgPerNonTrendingArticle =
        nonTrendingCount / (articles - trendingArticles);

      expect(trendingShare).toBeGreaterThan(0.75);
      expect(trendingShare).toBeLessThan(0.85);
      expect(nonTrendingShare).toBeGreaterThan(0.15);
      expect(nonTrendingShare).toBeLessThan(0.25);
      expect(avgPerTrendingArticle).toBeGreaterThan(avgPerNonTrendingArticle * 20);
    });

    test('supports trendingProbability = 1 by selecting exclusively from trending articles', () => {
      const keys = trendingNews({
        requests: 500,
        articles: 50,
        trendingArticles: 5,
        trendingProbability: 1,
        seed: 7,
      });

      const ids = keys.map((key) => Number(key.split(':')[1]));
      expect(ids.every((id) => id >= 1 && id <= 5)).toBe(true);
      expect(new Set(ids).size).toBe(5);
    });

    test('supports trendingProbability = 0 by selecting exclusively from non-trending articles', () => {
      const keys = trendingNews({
        requests: 500,
        articles: 50,
        trendingArticles: 5,
        trendingProbability: 0,
        seed: 7,
      });

      const ids = keys.map((key) => Number(key.split(':')[1]));
      expect(ids.every((id) => id >= 6 && id <= 50)).toBe(true);
      expect(ids.some((id) => id <= 5)).toBe(false);
    });

    test('handles trendingArticles === articles safely across probabilities', () => {
      for (const trendingProbability of [0, 0.8, 1]) {
        const keys = trendingNews({
          requests: 100,
          articles: 10,
          trendingArticles: 10,
          trendingProbability,
          seed: 11,
        });

        expect(keys).toHaveLength(100);
        const ids = keys.map((key) => Number(key.split(':')[1]));
        expect(ids.every((id) => id >= 1 && id <= 10)).toBe(true);
      }

      const singleArticle = trendingNews({
        requests: 5,
        articles: 1,
        trendingArticles: 1,
        trendingProbability: 0,
        seed: 42,
      });
      expect(singleArticle).toEqual([
        'article:1',
        'article:1',
        'article:1',
        'article:1',
        'article:1',
      ]);
    });
  });

  describe('input validation', () => {
    test.each([null, 'bad', 123, true, []])(
      'rejects non-object options %p with TypeError',
      (invalidOptions) => {
        expect(() => trendingNews(invalidOptions)).toThrow(TypeError);
      }
    );

    test.each([0, -1, 1.5, NaN, Infinity, -Infinity, '10', null, true])(
      'rejects invalid requests %p with RangeError',
      (invalidRequests) => {
        expect(() => trendingNews({ requests: invalidRequests })).toThrow(RangeError);
      }
    );

    test.each([0, -1, 2.5, NaN, Infinity, -Infinity, '100', null, false])(
      'rejects invalid articles %p with RangeError',
      (invalidArticles) => {
        expect(() => trendingNews({ articles: invalidArticles })).toThrow(RangeError);
      }
    );

    test.each([0, -1, 2.5, NaN, Infinity, -Infinity, '10', null, false])(
      'rejects invalid trendingArticles %p with RangeError',
      (invalidTrending) => {
        expect(() => trendingNews({ trendingArticles: invalidTrending })).toThrow(
          RangeError
        );
      }
    );

    test('rejects trendingArticles exceeding articles with RangeError', () => {
      expect(() =>
        trendingNews({ articles: 10, trendingArticles: 11 })
      ).toThrow(RangeError);
      expect(() => trendingNews({ articles: 5 })).toThrow(RangeError);
    });

    test.each([-0.01, 1.01, NaN, Infinity, -Infinity, '0.8', null, true])(
      'rejects invalid trendingProbability %p with RangeError',
      (invalidProbability) => {
        expect(() =>
          trendingNews({ trendingProbability: invalidProbability })
        ).toThrow(RangeError);
      }
    );

    test.each([1.5, NaN, Infinity, -Infinity, '42', null, true])(
      'rejects invalid seed %p with TypeError',
      (invalidSeed) => {
        expect(() => trendingNews({ seed: invalidSeed })).toThrow(TypeError);
      }
    );
  });
});

describe('breakingNewsExplosion', () => {
  describe('defaults, key format, and burst phases', () => {
    test('uses defaults (10000 requests, 100 articles, breakingArticleId 1, burst [4000, 6000), seed 42)', () => {
      const keys = breakingNewsExplosion();

      expect(keys).toHaveLength(10000);
      expect(keys.every((key) => /^article:\d+$/.test(key))).toBe(true);

      const ids = keys.map((key) => Number(key.split(':')[1]));
      expect(Math.min(...ids)).toBeGreaterThanOrEqual(1);
      expect(Math.max(...ids)).toBeLessThanOrEqual(100);

      const beforeBurst = keys.slice(0, 4000);
      const duringBurst = keys.slice(4000, 6000);
      const afterBurst = keys.slice(6000);

      expect(beforeBurst).toHaveLength(4000);
      expect(duringBurst).toHaveLength(2000);
      expect(afterBurst).toHaveLength(4000);

      expect(duringBurst.every((key) => key === 'article:1')).toBe(true);
      expect(new Set(beforeBurst).size).toBeGreaterThan(1);
      expect(new Set(afterBurst).size).toBeGreaterThan(1);
      expect(beforeBurst.some((key) => key !== 'article:1')).toBe(true);
      expect(afterBurst.some((key) => key !== 'article:1')).toBe(true);
    });

    test('supports custom article counts, breakingArticleId, and burst boundaries', () => {
      const keys = breakingNewsExplosion({
        requests: 200,
        articles: 35,
        breakingArticleId: 17,
        burstStart: 50,
        burstLength: 40,
        seed: 19,
      });

      expect(keys).toHaveLength(200);
      expect(keys.every((key) => /^article:\d+$/.test(key))).toBe(true);

      const ids = keys.map((key) => Number(key.split(':')[1]));
      expect(Math.min(...ids)).toBeGreaterThanOrEqual(1);
      expect(Math.max(...ids)).toBeLessThanOrEqual(35);

      const beforeBurst = keys.slice(0, 50);
      const duringBurst = keys.slice(50, 90);
      const afterBurst = keys.slice(90);

      expect(duringBurst).toHaveLength(40);
      expect(duringBurst.every((key) => key === 'article:17')).toBe(true);
      expect(beforeBurst.some((key) => key !== 'article:17')).toBe(true);
      expect(afterBurst.some((key) => key !== 'article:17')).toBe(true);
    });

    test('supports a burst starting at index 0', () => {
      const keys = breakingNewsExplosion({
        requests: 120,
        articles: 25,
        breakingArticleId: 9,
        burstStart: 0,
        burstLength: 30,
        seed: 7,
      });

      expect(keys).toHaveLength(120);
      expect(keys.slice(0, 30).every((key) => key === 'article:9')).toBe(true);
      const afterBurst = keys.slice(30);
      expect(afterBurst).toHaveLength(90);
      expect(afterBurst.every((key) => /^article:\d+$/.test(key))).toBe(true);
      expect(afterBurst.some((key) => key !== 'article:9')).toBe(true);
    });

    test('supports a burst ending exactly at the final request', () => {
      const keys = breakingNewsExplosion({
        requests: 100,
        articles: 20,
        breakingArticleId: 12,
        burstStart: 70,
        burstLength: 30,
        seed: 7,
      });

      expect(keys).toHaveLength(100);
      const beforeBurst = keys.slice(0, 70);
      const duringBurst = keys.slice(70, 100);

      expect(beforeBurst.every((key) => /^article:\d+$/.test(key))).toBe(true);
      expect(beforeBurst.some((key) => key !== 'article:12')).toBe(true);
      expect(duringBurst).toHaveLength(30);
      expect(duringBurst.every((key) => key === 'article:12')).toBe(true);

      const fullBurst = breakingNewsExplosion({
        requests: 5,
        articles: 10,
        breakingArticleId: 4,
        burstStart: 0,
        burstLength: 5,
        seed: 1,
      });
      expect(fullBurst).toEqual([
        'article:4',
        'article:4',
        'article:4',
        'article:4',
        'article:4',
      ]);
    });

    test('treats explicit undefined options as defaults and does not mutate supplied options', () => {
      const options = Object.freeze({
        requests: 30,
        articles: 10,
        breakingArticleId: 3,
        burstStart: 10,
        burstLength: 5,
        seed: 123,
      });

      expect(breakingNewsExplosion(options)).toEqual(
        breakingNewsExplosion({
          requests: 30,
          articles: 10,
          breakingArticleId: 3,
          burstStart: 10,
          burstLength: 5,
          seed: 123,
        })
      );
      expect(options).toEqual({
        requests: 30,
        articles: 10,
        breakingArticleId: 3,
        burstStart: 10,
        burstLength: 5,
        seed: 123,
      });

      expect(
        breakingNewsExplosion({
          requests: undefined,
          articles: undefined,
          breakingArticleId: undefined,
          burstStart: undefined,
          burstLength: undefined,
          seed: undefined,
        })
      ).toEqual(breakingNewsExplosion());
    });
  });

  describe('determinism', () => {
    test('produces identical sequences for identical options and seed', () => {
      expect(breakingNewsExplosion()).toEqual(breakingNewsExplosion());
      expect(
        breakingNewsExplosion({
          requests: 300,
          articles: 40,
          breakingArticleId: 8,
          burstStart: 100,
          burstLength: 50,
          seed: 99,
        })
      ).toEqual(
        breakingNewsExplosion({
          requests: 300,
          articles: 40,
          breakingArticleId: 8,
          burstStart: 100,
          burstLength: 50,
          seed: 99,
        })
      );
    });

    test('produces different background sequences for different seeds and supports 0 or negative seeds', () => {
      const seq1 = breakingNewsExplosion({
        requests: 100,
        articles: 20,
        breakingArticleId: 2,
        burstStart: 40,
        burstLength: 20,
        seed: 1,
      });
      const seq2 = breakingNewsExplosion({
        requests: 100,
        articles: 20,
        breakingArticleId: 2,
        burstStart: 40,
        burstLength: 20,
        seed: 2,
      });

      expect(seq1).not.toEqual(seq2);
      expect(seq1.slice(0, 40)).not.toEqual(seq2.slice(0, 40));
      expect(seq1.slice(60)).not.toEqual(seq2.slice(60));
      expect(seq1.slice(40, 60)).toEqual(seq2.slice(40, 60));

      expect(
        breakingNewsExplosion({
          requests: 30,
          burstStart: 10,
          burstLength: 5,
          seed: 0,
        })
      ).toEqual(
        breakingNewsExplosion({
          requests: 30,
          burstStart: 10,
          burstLength: 5,
          seed: 0,
        })
      );
      expect(
        breakingNewsExplosion({
          requests: 30,
          burstStart: 10,
          burstLength: 5,
          seed: -42,
        })
      ).toEqual(
        breakingNewsExplosion({
          requests: 30,
          burstStart: 10,
          burstLength: 5,
          seed: -42,
        })
      );
    });
  });

  describe('input validation', () => {
    test.each([null, 'bad', 123, true, []])(
      'rejects non-object options %p with TypeError',
      (invalidOptions) => {
        expect(() => breakingNewsExplosion(invalidOptions)).toThrow(TypeError);
      }
    );

    test.each([0, -1, 1.5, NaN, Infinity, -Infinity, '10', null, true])(
      'rejects invalid requests %p with RangeError',
      (invalidRequests) => {
        expect(() =>
          breakingNewsExplosion({
            requests: invalidRequests,
            burstStart: 0,
            burstLength: 1,
          })
        ).toThrow(RangeError);
      }
    );

    test.each([0, -1, 2.5, NaN, Infinity, -Infinity, '100', null, false])(
      'rejects invalid articles %p with RangeError',
      (invalidArticles) => {
        expect(() =>
          breakingNewsExplosion({ articles: invalidArticles })
        ).toThrow(RangeError);
      }
    );

    test.each([0, -1, 1.5, NaN, Infinity, -Infinity, '1', null, true])(
      'rejects invalid breakingArticleId %p with RangeError',
      (invalidBreakingId) => {
        expect(() =>
          breakingNewsExplosion({ breakingArticleId: invalidBreakingId })
        ).toThrow(RangeError);
      }
    );

    test('rejects breakingArticleId exceeding articles with RangeError', () => {
      expect(() =>
        breakingNewsExplosion({ articles: 10, breakingArticleId: 11 })
      ).toThrow(RangeError);
    });

    test.each([-1, -10, 1.5, NaN, Infinity, -Infinity, '0', null, false])(
      'rejects invalid burstStart %p with RangeError',
      (invalidBurstStart) => {
        expect(() =>
          breakingNewsExplosion({ burstStart: invalidBurstStart })
        ).toThrow(RangeError);
      }
    );

    test.each([0, -1, 2.5, NaN, Infinity, -Infinity, '2000', null, true])(
      'rejects invalid burstLength %p with RangeError',
      (invalidBurstLength) => {
        expect(() =>
          breakingNewsExplosion({ burstLength: invalidBurstLength })
        ).toThrow(RangeError);
      }
    );

    test('rejects burst intervals exceeding requests with RangeError', () => {
      expect(() =>
        breakingNewsExplosion({
          requests: 100,
          burstStart: 80,
          burstLength: 21,
        })
      ).toThrow(RangeError);
      expect(() =>
        breakingNewsExplosion({
          requests: 100,
          burstStart: 100,
          burstLength: 1,
        })
      ).toThrow(RangeError);
      expect(() => breakingNewsExplosion({ requests: 5000 })).toThrow(RangeError);
    });

    test.each([1.5, NaN, Infinity, -Infinity, '42', null, true])(
      'rejects invalid seed %p with TypeError',
      (invalidSeed) => {
        expect(() => breakingNewsExplosion({ seed: invalidSeed })).toThrow(TypeError);
      }
    );
  });
});

describe('multipleBreakingStories', () => {
  describe('defaults, key format, and burst phases', () => {
    test('uses defaults (10000 requests, 100 articles, 5 breaking, burst [4000, 7000), seed 42)', () => {
      const keys = multipleBreakingStories();

      expect(keys).toHaveLength(10000);
      expect(keys.every((key) => /^article:\d+$/.test(key))).toBe(true);

      const ids = keys.map((key) => Number(key.split(':')[1]));
      expect(Math.min(...ids)).toBeGreaterThanOrEqual(1);
      expect(Math.max(...ids)).toBeLessThanOrEqual(100);

      const beforeBurst = keys.slice(0, 4000);
      const duringBurst = keys.slice(4000, 7000);
      const afterBurst = keys.slice(7000);

      expect(beforeBurst).toHaveLength(4000);
      expect(duringBurst).toHaveLength(3000);
      expect(afterBurst).toHaveLength(3000);

      const beforeIds = beforeBurst.map((key) => Number(key.split(':')[1]));
      const burstIds = duringBurst.map((key) => Number(key.split(':')[1]));
      const afterIds = afterBurst.map((key) => Number(key.split(':')[1]));

      expect(beforeIds.some((id) => id > 5)).toBe(true);
      expect(afterIds.some((id) => id > 5)).toBe(true);
      expect(burstIds.every((id) => id >= 1 && id <= 5)).toBe(true);

      const burstCounts = new Map();
      for (const id of burstIds) {
        burstCounts.set(id, (burstCounts.get(id) || 0) + 1);
      }
      expect(burstCounts.size).toBe(5);
      const expectedPerBreaking = 3000 / 5; // 600
      for (const count of burstCounts.values()) {
        expect(count).toBeGreaterThan(expectedPerBreaking * 0.75);
        expect(count).toBeLessThan(expectedPerBreaking * 1.25);
      }
    });

    test('supports custom article counts, breakingArticles, and burst distribution', () => {
      const keys = multipleBreakingStories({
        requests: 1500,
        articles: 40,
        breakingArticles: 4,
        burstStart: 300,
        burstLength: 800,
        seed: 19,
      });

      expect(keys).toHaveLength(1500);
      expect(keys.every((key) => /^article:\d+$/.test(key))).toBe(true);

      const beforeIds = keys.slice(0, 300).map((key) => Number(key.split(':')[1]));
      const burstIds = keys.slice(300, 1100).map((key) => Number(key.split(':')[1]));
      const afterIds = keys.slice(1100).map((key) => Number(key.split(':')[1]));

      expect(beforeIds.every((id) => id >= 1 && id <= 40)).toBe(true);
      expect(afterIds.every((id) => id >= 1 && id <= 40)).toBe(true);
      expect(beforeIds.some((id) => id > 4)).toBe(true);
      expect(afterIds.some((id) => id > 4)).toBe(true);
      expect(burstIds.every((id) => id >= 1 && id <= 4)).toBe(true);

      const burstCounts = new Map();
      for (const id of burstIds) {
        burstCounts.set(id, (burstCounts.get(id) || 0) + 1);
      }
      expect(burstCounts.size).toBe(4);
      const expected = 800 / 4; // 200
      for (const count of burstCounts.values()) {
        expect(count).toBeGreaterThan(expected * 0.7);
        expect(count).toBeLessThan(expected * 1.3);
      }
    });

    test('supports a burst starting at index 0', () => {
      const keys = multipleBreakingStories({
        requests: 500,
        articles: 30,
        breakingArticles: 3,
        burstStart: 0,
        burstLength: 300,
        seed: 7,
      });

      expect(keys).toHaveLength(500);
      const burstIds = keys.slice(0, 300).map((key) => Number(key.split(':')[1]));
      const afterIds = keys.slice(300).map((key) => Number(key.split(':')[1]));

      expect(burstIds.every((id) => id >= 1 && id <= 3)).toBe(true);
      expect(new Set(burstIds).size).toBe(3);
      expect(afterIds.every((id) => id >= 1 && id <= 30)).toBe(true);
      expect(afterIds.some((id) => id > 3)).toBe(true);
    });

    test('supports a burst ending exactly at the final request', () => {
      const keys = multipleBreakingStories({
        requests: 400,
        articles: 25,
        breakingArticles: 4,
        burstStart: 150,
        burstLength: 250,
        seed: 13,
      });

      expect(keys).toHaveLength(400);
      const beforeIds = keys.slice(0, 150).map((key) => Number(key.split(':')[1]));
      const burstIds = keys.slice(150, 400).map((key) => Number(key.split(':')[1]));

      expect(beforeIds.every((id) => id >= 1 && id <= 25)).toBe(true);
      expect(beforeIds.some((id) => id > 4)).toBe(true);
      expect(burstIds).toHaveLength(250);
      expect(burstIds.every((id) => id >= 1 && id <= 4)).toBe(true);
      expect(new Set(burstIds).size).toBe(4);

      const fullBurst = multipleBreakingStories({
        requests: 300,
        articles: 20,
        breakingArticles: 3,
        burstStart: 0,
        burstLength: 300,
        seed: 5,
      });
      const fullBurstIds = fullBurst.map((key) => Number(key.split(':')[1]));
      expect(fullBurstIds.every((id) => id >= 1 && id <= 3)).toBe(true);
      expect(new Set(fullBurstIds).size).toBe(3);
    });

    test('handles breakingArticles === articles safely', () => {
      const keys = multipleBreakingStories({
        requests: 400,
        articles: 6,
        breakingArticles: 6,
        burstStart: 100,
        burstLength: 200,
        seed: 21,
      });

      expect(keys).toHaveLength(400);
      const ids = keys.map((key) => Number(key.split(':')[1]));
      expect(ids.every((id) => id >= 1 && id <= 6)).toBe(true);
      expect(new Set(ids.slice(100, 300)).size).toBe(6);
    });

    test('handles breakingArticles === 1 cleanly', () => {
      const keys = multipleBreakingStories({
        requests: 120,
        articles: 25,
        breakingArticles: 1,
        burstStart: 30,
        burstLength: 50,
        seed: 11,
      });

      expect(keys).toHaveLength(120);
      const beforeIds = keys.slice(0, 30).map((key) => Number(key.split(':')[1]));
      const duringBurst = keys.slice(30, 80);
      const afterIds = keys.slice(80).map((key) => Number(key.split(':')[1]));

      expect(duringBurst.every((key) => key === 'article:1')).toBe(true);
      expect(beforeIds.some((id) => id > 1)).toBe(true);
      expect(afterIds.some((id) => id > 1)).toBe(true);
    });

    test('treats explicit undefined options as defaults and does not mutate supplied options', () => {
      const options = Object.freeze({
        requests: 30,
        articles: 10,
        breakingArticles: 3,
        burstStart: 10,
        burstLength: 10,
        seed: 123,
      });

      expect(multipleBreakingStories(options)).toEqual(
        multipleBreakingStories({
          requests: 30,
          articles: 10,
          breakingArticles: 3,
          burstStart: 10,
          burstLength: 10,
          seed: 123,
        })
      );
      expect(options).toEqual({
        requests: 30,
        articles: 10,
        breakingArticles: 3,
        burstStart: 10,
        burstLength: 10,
        seed: 123,
      });

      expect(
        multipleBreakingStories({
          requests: undefined,
          articles: undefined,
          breakingArticles: undefined,
          burstStart: undefined,
          burstLength: undefined,
          seed: undefined,
        })
      ).toEqual(multipleBreakingStories());
    });
  });

  describe('determinism', () => {
    test('produces identical sequences for identical options and seed', () => {
      expect(multipleBreakingStories()).toEqual(multipleBreakingStories());
      expect(
        multipleBreakingStories({
          requests: 300,
          articles: 40,
          breakingArticles: 4,
          burstStart: 100,
          burstLength: 80,
          seed: 99,
        })
      ).toEqual(
        multipleBreakingStories({
          requests: 300,
          articles: 40,
          breakingArticles: 4,
          burstStart: 100,
          burstLength: 80,
          seed: 99,
        })
      );
    });

    test('produces different background and burst sequences for different seeds and supports 0 or negative seeds', () => {
      const seq1 = multipleBreakingStories({
        requests: 120,
        articles: 20,
        breakingArticles: 5,
        burstStart: 40,
        burstLength: 40,
        seed: 1,
      });
      const seq2 = multipleBreakingStories({
        requests: 120,
        articles: 20,
        breakingArticles: 5,
        burstStart: 40,
        burstLength: 40,
        seed: 2,
      });

      expect(seq1).not.toEqual(seq2);
      expect(seq1.slice(0, 40)).not.toEqual(seq2.slice(0, 40));
      expect(seq1.slice(40, 80)).not.toEqual(seq2.slice(40, 80));
      expect(seq1.slice(80)).not.toEqual(seq2.slice(80));

      expect(
        multipleBreakingStories({
          requests: 30,
          burstStart: 10,
          burstLength: 10,
          seed: 0,
        })
      ).toEqual(
        multipleBreakingStories({
          requests: 30,
          burstStart: 10,
          burstLength: 10,
          seed: 0,
        })
      );
      expect(
        multipleBreakingStories({
          requests: 30,
          burstStart: 10,
          burstLength: 10,
          seed: -42,
        })
      ).toEqual(
        multipleBreakingStories({
          requests: 30,
          burstStart: 10,
          burstLength: 10,
          seed: -42,
        })
      );
    });
  });

  describe('input validation', () => {
    test.each([null, 'bad', 123, true, []])(
      'rejects non-object options %p with TypeError',
      (invalidOptions) => {
        expect(() => multipleBreakingStories(invalidOptions)).toThrow(TypeError);
      }
    );

    test.each([0, -1, 1.5, NaN, Infinity, -Infinity, '10', null, true])(
      'rejects invalid requests %p with RangeError',
      (invalidRequests) => {
        expect(() =>
          multipleBreakingStories({
            requests: invalidRequests,
            burstStart: 0,
            burstLength: 1,
          })
        ).toThrow(RangeError);
      }
    );

    test.each([0, -1, 2.5, NaN, Infinity, -Infinity, '100', null, false])(
      'rejects invalid articles %p with RangeError',
      (invalidArticles) => {
        expect(() =>
          multipleBreakingStories({ articles: invalidArticles })
        ).toThrow(RangeError);
      }
    );

    test.each([0, -1, 1.5, NaN, Infinity, -Infinity, '5', null, true])(
      'rejects invalid breakingArticles %p with RangeError',
      (invalidBreaking) => {
        expect(() =>
          multipleBreakingStories({ breakingArticles: invalidBreaking })
        ).toThrow(RangeError);
      }
    );

    test('rejects breakingArticles exceeding articles with RangeError', () => {
      expect(() =>
        multipleBreakingStories({ articles: 10, breakingArticles: 11 })
      ).toThrow(RangeError);
      expect(() => multipleBreakingStories({ articles: 4 })).toThrow(RangeError);
    });

    test.each([-1, -10, 1.5, NaN, Infinity, -Infinity, '0', null, false])(
      'rejects invalid burstStart %p with RangeError',
      (invalidBurstStart) => {
        expect(() =>
          multipleBreakingStories({ burstStart: invalidBurstStart })
        ).toThrow(RangeError);
      }
    );

    test.each([0, -1, 2.5, NaN, Infinity, -Infinity, '3000', null, true])(
      'rejects invalid burstLength %p with RangeError',
      (invalidBurstLength) => {
        expect(() =>
          multipleBreakingStories({ burstLength: invalidBurstLength })
        ).toThrow(RangeError);
      }
    );

    test('rejects burst intervals exceeding requests with RangeError', () => {
      expect(() =>
        multipleBreakingStories({
          requests: 100,
          burstStart: 80,
          burstLength: 21,
        })
      ).toThrow(RangeError);
      expect(() =>
        multipleBreakingStories({
          requests: 100,
          burstStart: 100,
          burstLength: 1,
        })
      ).toThrow(RangeError);
      expect(() => multipleBreakingStories({ requests: 6000 })).toThrow(RangeError);
    });

    test.each([1.5, NaN, Infinity, -Infinity, '42', null, true])(
      'rejects invalid seed %p with TypeError',
      (invalidSeed) => {
        expect(() => multipleBreakingStories({ seed: invalidSeed })).toThrow(TypeError);
      }
    );
  });
});
