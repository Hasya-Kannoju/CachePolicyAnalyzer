export const resultRows = (data) =>
  Object.entries(data?.results || {}).map(([policy, result]) => ({ policy, ...result }));
export const bestPolicies = (data) => (Array.isArray(data?.bestByHitRate) ? data.bestByHitRate : []);
export const percent = (value) => `${Number(value || 0).toFixed(2)}%`;
export const number = (value) => Number(value || 0).toLocaleString();
export const averageHitRate = (rows) =>
  rows.length ? rows.reduce((s, r) => s + Number(r.hitRate || 0), 0) / rows.length : 0;
