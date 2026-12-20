export const POLICIES = ['LRU', 'LFU', 'FIFO'];

export const POLICY_COLOR = {
  LRU: '#2e6bf2',
  LFU: '#e59a0e',
  FIFO: '#8b5cf6',
};

export const POLICY_META = {
  LRU: {
    name: 'Least recently used',
    rule: 'Evicts the article that has gone the longest without a read.',
    strength: 'Follows shifting interest, so it adapts quickly when a new story breaks.',
    weakness: 'A burst of one-off reads can push out genuinely popular stories.',
  },
  LFU: {
    name: 'Least frequently used',
    rule: 'Evicts the article with the fewest reads so far.',
    strength: 'Keeps perennial favourites cached when demand is steady.',
    weakness: 'Old high-count stories linger, and a brand-new story struggles to stay.',
  },
  FIFO: {
    name: 'First in, first out',
    rule: 'Evicts the article that entered the cache first, however often it is read.',
    strength: 'Simplest and cheapest to run.',
    weakness: 'Ignores both recency and popularity.',
  },
};

export const orderPolicies = (names) =>
  [...names].sort((a, b) => POLICIES.indexOf(a) - POLICIES.indexOf(b));

export const shortKey = (key) => {
  const text = String(key);
  const tail = text.includes(':') ? text.slice(text.lastIndexOf(':') + 1) : text;
  return tail.length > 7 ? `${tail.slice(0, 6)}…` : tail;
};
