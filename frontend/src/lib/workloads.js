// These mirror the backend limits so problems show up before a request is sent.
export const MAX_REQUESTS = 20000;
export const MAX_CAPACITY = 100000;
export const MAX_STEP_CELLS = 1000000;

export const WORKLOADS = [
  {
    id: 'normalNews',
    name: 'Normal traffic',
    blurb: 'Readers spread evenly across every article.',
  },
  {
    id: 'trendingNews',
    name: 'Trending stories',
    blurb: 'A handful of popular stories take most of the reads.',
  },
  {
    id: 'breakingNewsExplosion',
    name: 'One breaking story',
    blurb: 'A single story floods the site for a while, then settles.',
  },
  {
    id: 'multipleBreakingStories',
    name: 'Several breaking stories',
    blurb: 'Multiple stories surge together in one news cycle.',
  },
  {
    id: 'custom',
    name: 'Your own sequence',
    blurb: 'Type the exact article keys to request, in order.',
  },
];

export const workloadById = (id) => WORKLOADS.find((w) => w.id === id);

export const DEFAULT_PARAMS = {
  capacity: 10,
  requests: 1000,
  articles: 100,
  seed: 42,
  trendingArticles: 10,
  trendingProbability: 0.8,
  breakingArticleId: 1,
  burstStart: 400,
  burstLength: 200,
  breakingArticles: 5,
  custom: 'article:1, article:2, article:3, article:1, article:4, article:2',
  includeSteps: true,
};

export const isBurst = (id) => id === 'breakingNewsExplosion' || id === 'multipleBreakingStories';

export function parseSequence(text) {
  return String(text || '')
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const isInt = (v) => Number.isInteger(Number(v));

const STEPS_TOO_LARGE =
  'Recording every step is too large for this many requests and this cache size. Turn it off, or reduce the requests or capacity.';

const stepCells = (requests, capacity) => requests * Math.min(capacity, requests);

export function validate(workload, p) {
  if (!isInt(p.capacity) || Number(p.capacity) < 1) return 'Cache capacity must be a whole number of at least 1.';
  if (Number(p.capacity) > MAX_CAPACITY) return `Cache capacity can be at most ${MAX_CAPACITY.toLocaleString()}.`;

  if (workload === 'custom') {
    const list = parseSequence(p.custom);
    if (!list.length) return 'Enter at least one article key, for example article:1, article:2.';
    if (list.length > MAX_REQUESTS) return `Use at most ${MAX_REQUESTS.toLocaleString()} requests.`;
    if (p.includeSteps && stepCells(list.length, Number(p.capacity)) > MAX_STEP_CELLS) return STEPS_TOO_LARGE;
    return '';
  }

  if (!isInt(p.requests) || Number(p.requests) < 1) return 'Total requests must be a whole number of at least 1.';
  if (Number(p.requests) > MAX_REQUESTS) return `Use at most ${MAX_REQUESTS.toLocaleString()} requests.`;
  if (p.includeSteps && stepCells(Number(p.requests), Number(p.capacity)) > MAX_STEP_CELLS) return STEPS_TOO_LARGE;
  if (!isInt(p.articles) || Number(p.articles) < 1) return 'Distinct articles must be a whole number of at least 1.';
  if (p.seed === '' || !isInt(p.seed)) return 'Random seed must be a whole number.';

  if (isBurst(workload)) {
    if (!isInt(p.burstStart) || Number(p.burstStart) < 0) return 'Burst start must be 0 or more.';
    if (!isInt(p.burstLength) || Number(p.burstLength) < 1) return 'Burst length must be at least 1.';
    if (Number(p.burstStart) + Number(p.burstLength) > Number(p.requests)) {
      return 'Burst start plus burst length must fit inside the total request count.';
    }
  }
  if (workload === 'breakingNewsExplosion') {
    if (!isInt(p.breakingArticleId) || Number(p.breakingArticleId) < 1) return 'Breaking article number must be at least 1.';
    if (Number(p.breakingArticleId) > Number(p.articles)) return 'Breaking article number cannot exceed the number of articles.';
  }
  if (workload === 'multipleBreakingStories') {
    if (!isInt(p.breakingArticles) || Number(p.breakingArticles) < 1) return 'Breaking stories must be at least 1.';
    if (Number(p.breakingArticles) > Number(p.articles)) return 'Breaking stories cannot exceed the number of articles.';
  }
  if (workload === 'trendingNews') {
    if (!isInt(p.trendingArticles) || Number(p.trendingArticles) < 1) return 'Trending stories must be at least 1.';
    if (Number(p.trendingArticles) > Number(p.articles)) return 'Trending stories cannot exceed the number of articles.';
    const prob = Number(p.trendingProbability);
    if (p.trendingProbability === '' || Number.isNaN(prob) || prob < 0 || prob > 1) {
      return 'Trending share must be between 0 and 1.';
    }
  }
  return '';
}

export function buildPayload(workload, p) {
  const payload = {
    capacity: Number(p.capacity),
    policies: ['LRU', 'LFU', 'FIFO'],
    includeSteps: Boolean(p.includeSteps),
  };

  if (workload === 'custom') {
    payload.requests = parseSequence(p.custom);
    return payload;
  }

  payload.workloadType = workload;
  payload.workloadOptions = {
    requests: Number(p.requests),
    articles: Number(p.articles),
    seed: Number(p.seed),
  };
  if (workload === 'trendingNews') {
    Object.assign(payload.workloadOptions, {
      trendingArticles: Number(p.trendingArticles),
      trendingProbability: Number(p.trendingProbability),
    });
  }
  if (workload === 'breakingNewsExplosion') {
    Object.assign(payload.workloadOptions, {
      breakingArticleId: Number(p.breakingArticleId),
      burstStart: Number(p.burstStart),
      burstLength: Number(p.burstLength),
    });
  }
  if (workload === 'multipleBreakingStories') {
    Object.assign(payload.workloadOptions, {
      breakingArticles: Number(p.breakingArticles),
      burstStart: Number(p.burstStart),
      burstLength: Number(p.burstLength),
    });
  }
  return payload;
}

/** Settings for a short run that is quick to replay. */
export function quickParams(workload, capacity) {
  const requests = 400;
  return {
    ...DEFAULT_PARAMS,
    capacity,
    requests,
    burstStart: Math.round(requests * 0.4),
    burstLength: Math.round(requests * 0.25),
    includeSteps: true,
  };
}

export function describeError(err) {
  return (
    err?.response?.data?.message ||
    (err?.code === 'ERR_NETWORK' || err?.message === 'Network Error'
      ? 'Could not reach the simulation API. Check that the backend is running.'
      : err?.message) ||
    'Something went wrong while running the simulation.'
  );
}

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/**
 * A repeatable request sequence built from the news desk's own article keys
 * (the same `news:<id>` keys the backend's scenario endpoint uses).
 * High-priority stories appear most often, low-priority least.
 */
export function newsDeskSequence(articles, length = 60) {
  const weighted = [];
  for (const a of articles || []) {
    const weight = a.priority === 'high' ? 3 : a.priority === 'medium' ? 2 : 1;
    for (let i = 0; i < weight; i += 1) weighted.push(`news:${a.id}`);
  }
  if (!weighted.length) return '';
  let stride = 7;
  while (gcd(stride, weighted.length) !== 1) stride += 2;
  return Array.from({ length }, (_, k) => weighted[(k * stride) % weighted.length]).join(', ');
}
