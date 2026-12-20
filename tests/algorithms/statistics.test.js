const { compareToBaseline, rankByHitRate } = require('../../algorithms');

describe('compareToBaseline', () => {
  const results = { LRU: { hitRate: 56.1 }, LFU: { hitRate: 72.9 }, FIFO: { hitRate: 49.7 } };

  it('reports percentage-point and relative gains over FIFO', () => {
    const { baseline, policies } = compareToBaseline(results);
    expect(baseline).toBe('FIFO');
    expect(policies.LFU).toEqual({ pointsGained: 23.2, relativeImprovement: 46.68 });
    expect(policies.LRU.pointsGained).toBe(6.4);
    expect(policies.FIFO).toBeUndefined();
  });

  it('returns null when the baseline was not simulated', () => {
    expect(compareToBaseline({ LRU: { hitRate: 10 } })).toBeNull();
    expect(compareToBaseline(undefined)).toBeNull();
  });

  it('leaves relative improvement undefined when the baseline never hits', () => {
    const { policies } = compareToBaseline({ FIFO: { hitRate: 0 }, LRU: { hitRate: 10 } });
    expect(policies.LRU).toEqual({ pointsGained: 10, relativeImprovement: null });
  });

  it('supports a different baseline', () => {
    const { policies } = compareToBaseline(results, 'LRU');
    expect(policies.FIFO.pointsGained).toBe(-6.4);
  });
});

describe('rankByHitRate', () => {
  it('orders policies by hit rate and shares rank on ties', () => {
    const ranked = rankByHitRate({ LRU: { hitRate: 20 }, LFU: { hitRate: 40 }, FIFO: { hitRate: 20 } });
    expect(ranked).toEqual([
      { policy: 'LFU', hitRate: 40, rank: 1 },
      { policy: 'LRU', hitRate: 20, rank: 2 },
      { policy: 'FIFO', hitRate: 20, rank: 2 },
    ]);
  });

  it('handles empty input', () => {
    expect(rankByHitRate(undefined)).toEqual([]);
  });
});
