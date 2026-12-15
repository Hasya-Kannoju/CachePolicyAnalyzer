const { runSimulation } = require('./simulator/cacheSimulator');
const recencyBiased = require('./workloads/recencyBiased');
const zipfian = require('./workloads/zipfian');
const config = { requests: 10000, products: 500, seed: 42 };
const policies = ['FIFO', 'LRU', 'LFU'];
const rows = [];
for (const [workload, requests] of Object.entries({
  'Recency-biased': recencyBiased({...config, windowSize: 30, reuseProbability: 0.8}),
  'Zipfian': zipfian({...config, skew: 1})
})) {
  const run = () => runSimulation({capacity: 50, requests, policies, includeSteps: false});
  run(); // warm-up
  const trials = Array.from({length: 5}, run);
  for (const policy of policies) {
    const {executionTimeMs, ...stats} = trials[0].results[policy];
    const times = trials.map(t => t.results[policy].executionTimeMs).sort((a,b)=>a-b);
    rows.push({workload, policy, ...stats, medianMs: Number(times[2].toFixed(3))});
  }
}
console.table(rows);
