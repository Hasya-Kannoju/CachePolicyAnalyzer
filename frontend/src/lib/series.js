/** Cumulative hit counts: prefix[i] is the number of hits in steps 0..i. */
export function prefixHits(steps = []) {
  const out = new Array(steps.length);
  let hits = 0;
  for (let i = 0; i < steps.length; i += 1) {
    if (steps[i].status === 'HIT') hits += 1;
    out[i] = hits;
  }
  return out;
}

export const rateAt = (prefix, index) =>
  prefix.length && index >= 0 ? (prefix[Math.min(index, prefix.length - 1)] / (index + 1)) * 100 : 0;

/** Evenly spaced indexes, always including the first and last. */
export function sampleIndexes(length, max = 160) {
  if (length <= max) return Array.from({ length }, (_, i) => i);
  const out = [];
  for (let i = 0; i < max; i += 1) out.push(Math.round((i * (length - 1)) / (max - 1)));
  return out;
}

export const hasSteps = (data) =>
  Object.values(data?.results || {}).some((r) => Array.isArray(r.steps) && r.steps.length > 0);
