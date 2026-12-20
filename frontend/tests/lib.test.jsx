import { describe, it, expect } from 'vitest';
import { buildPayload, newsDeskSequence, parseSequence, validate, DEFAULT_PARAMS } from '../src/lib/workloads';
import { prefixHits, rateAt, sampleIndexes } from '../src/lib/series';
import { stripSteps } from '../src/context/SimulationContext';
import { shortKey } from '../src/lib/policies';

describe('workloads', () => {
  it('accepts the default settings for every pattern', () => {
    for (const w of ['normalNews', 'trendingNews', 'breakingNewsExplosion', 'multipleBreakingStories', 'custom']) {
      expect(validate(w, DEFAULT_PARAMS)).toBe('');
    }
  });

  it('rejects surges that overrun the request count', () => {
    expect(validate('breakingNewsExplosion', { ...DEFAULT_PARAMS, burstStart: '900', burstLength: '200' })).toMatch(/fit inside/);
  });

  it('rejects out-of-range trending share and oversized request counts', () => {
    expect(validate('trendingNews', { ...DEFAULT_PARAMS, trendingProbability: '1.5' })).toMatch(/between 0 and 1/);
    expect(validate('normalNews', { ...DEFAULT_PARAMS, requests: '999999' })).toMatch(/at most/);
  });

  it('builds the payload shape the backend expects', () => {
    expect(buildPayload('trendingNews', DEFAULT_PARAMS)).toEqual({
      capacity: 10,
      policies: ['LRU', 'LFU', 'FIFO'],
      includeSteps: true,
      workloadType: 'trendingNews',
      workloadOptions: { requests: 1000, articles: 100, seed: 42, trendingArticles: 10, trendingProbability: 0.8 },
    });
    expect(buildPayload('custom', { ...DEFAULT_PARAMS, custom: 'a, b  c' }).requests).toEqual(['a', 'b', 'c']);
  });

  it('rejects step recording that the backend would refuse as too large', () => {
    const big = { ...DEFAULT_PARAMS, requests: '20000', capacity: '500', includeSteps: true };
    expect(validate('normalNews', big)).toMatch(/too large/);
    expect(validate('normalNews', { ...big, includeSteps: false })).toBe('');
    expect(validate('normalNews', { ...DEFAULT_PARAMS, capacity: '1000000' })).toMatch(/at most/);
  });

  it('builds a repeatable sequence from news desk keys, weighting breaking stories', () => {
    const articles = [
      { id: 'N1', priority: 'high' },
      { id: 'N2', priority: 'low' },
    ];
    const text = newsDeskSequence(articles, 40);
    expect(text).toBe(newsDeskSequence(articles, 40));
    const keys = text.split(', ');
    expect(keys).toHaveLength(40);
    expect(keys.filter((k) => k === 'news:N1').length).toBeGreaterThan(keys.filter((k) => k === 'news:N2').length);
    expect(newsDeskSequence([])).toBe('');
  });

  it('parses sequences split on commas and whitespace', () => {
    expect(parseSequence(' article:1,article:2  article:3 ')).toEqual(['article:1', 'article:2', 'article:3']);
  });
});

describe('series helpers', () => {
  const steps = [{ status: 'MISS' }, { status: 'HIT' }, { status: 'HIT' }, { status: 'MISS' }];

  it('counts cumulative hits and derives running rates', () => {
    const prefix = prefixHits(steps);
    expect(prefix).toEqual([0, 1, 2, 2]);
    expect(rateAt(prefix, 3)).toBe(50);
    expect(rateAt(prefix, 0)).toBe(0);
  });

  it('samples long runs down while keeping both ends', () => {
    const idx = sampleIndexes(1000, 100);
    expect(idx).toHaveLength(100);
    expect(idx[0]).toBe(0);
    expect(idx.at(-1)).toBe(999);
    expect(sampleIndexes(5, 100)).toEqual([0, 1, 2, 3, 4]);
  });
});

describe('storage helpers', () => {
  it('drops step arrays from saved copies', () => {
    const slim = stripSteps({ results: { LRU: { hits: 1, steps: [{}, {}] }, LFU: { hits: 2 } } });
    expect(slim.results.LRU.steps).toBeUndefined();
    expect(slim.results.LRU.hasSteps).toBe(true);
    expect(slim.results.LFU.hasSteps).toBe(false);
  });

  it('shortens long article keys for tiles', () => {
    expect(shortKey('article:12')).toBe('12');
    expect(shortKey('news:N101')).toBe('N101');
    expect(shortKey('averyverylongkey')).toBe('averyv…');
  });
});
