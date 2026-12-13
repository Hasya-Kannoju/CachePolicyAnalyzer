const { performance: nodePerformance } = require('perf_hooks');
const LRUCache = require('../src/policies/lru');
const LFUCache = require('../src/policies/lfu');
const FIFOCache = require('../src/policies/fifo');
const { validateCapacity } = require('../src/utils/cacheHelpers');

const POLICY_CLASSES = Object.freeze({
  LRU: LRUCache,
  LFU: LFUCache,
  FIFO: FIFOCache,
});

const DEFAULT_POLICIES = Object.freeze(['LRU', 'LFU', 'FIFO']);

/**
 * Validate simulation options and return normalized policy list without duplicates.
 * @param {*} options
 * @returns {{ capacity: number, requests: Array<*>, policies: Array<string>, includeSteps: boolean }}
 */
function validateSimulationOptions(options) {
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('Simulation options must be a plain object');
  }

  const {
    capacity,
    requests,
    policies = DEFAULT_POLICIES,
    includeSteps = false,
  } = options;

  validateCapacity(capacity);

  if (!Array.isArray(requests)) {
    throw new TypeError('requests must be an array');
  }

  if (!Array.isArray(policies)) {
    throw new TypeError('policies must be an array');
  }

  if (policies.length === 0) {
    throw new RangeError('policies must contain at least one policy name');
  }

  const uniquePolicies = [];
  const seen = new Set();

  for (const policyName of policies) {
    if (
      typeof policyName !== 'string' ||
      !Object.prototype.hasOwnProperty.call(POLICY_CLASSES, policyName)
    ) {
      throw new RangeError(`Unsupported cache policy: ${String(policyName)}`);
    }

    if (!seen.has(policyName)) {
      seen.add(policyName);
      uniquePolicies.push(policyName);
    }
  }

  return {
    capacity,
    requests,
    policies: uniquePolicies,
    includeSteps: Boolean(includeSteps),
  };
}

/**
 * Run a single policy instance across the request sequence.
 * @param {Function} PolicyClass
 * @param {number} capacity
 * @param {Array<*>} requests
 * @param {boolean} includeSteps
 * @returns {Object}
 */

function simulatePolicy(PolicyClass, capacity, requests, includeSteps) {
  const cache = new PolicyClass(capacity, { recordState: includeSteps });
  const perf = typeof performance !== 'undefined' ? performance : nodePerformance;

  const start = perf.now();

  if (includeSteps) {
    const steps = new Array(requests.length);

    for (let i = 0; i < requests.length; i += 1) {
      steps[i] = cache.access(requests[i]);
    }

    const executionTimeMs = Math.max(0, perf.now() - start);

    return {
      ...cache.getStats(),
      executionTimeMs,
      steps,
    };
  }

  for (let i = 0; i < requests.length; i += 1) {
    cache.access(requests[i]);
  }

  const executionTimeMs = Math.max(0, perf.now() - start);

  return {
    ...cache.getStats(),
    executionTimeMs,
  };
}


/**
 * Determine all policy names tied for the highest hitRate.
 * Returns [] when totalRequests === 0.
 * @param {Array<string>} policies
 * @param {Object} results
 * @param {number} totalRequests
 * @returns {Array<string>}
 */
function findBestPoliciesByHitRate(policies, results, totalRequests) {
  if (totalRequests === 0) {
    return [];
  }

  let maxHitRate = -Infinity;
  let best = [];

  for (const policyName of policies) {
    const { hitRate } = results[policyName];
    if (hitRate > maxHitRate) {
      maxHitRate = hitRate;
      best = [policyName];
    } else if (hitRate === maxHitRate) {
      best.push(policyName);
    }
  }

  return best;
}

/**
 * Simulate and compare cache replacement policies over an identical request sequence.
 * @param {Object} options
 * @param {number} options.capacity - Positive integer cache capacity.
 * @param {Array<*>} options.requests - Ordered array of cache keys (never mutated).
 * @param {Array<string>} [options.policies=['LRU','LFU','FIFO']] - Policies to simulate.
 * @param {boolean} [options.includeSteps=false] - Record step-by-step snapshots.
 * @returns {{ capacity: number, totalRequests: number, results: Object, bestByHitRate: Array<string> }}
 */
function runSimulation(options) {
  const {
    capacity,
    requests,
    policies,
    includeSteps,
  } = validateSimulationOptions(options);

  const results = {};

  for (const policyName of policies) {
    const PolicyClass = POLICY_CLASSES[policyName];
    results[policyName] = simulatePolicy(PolicyClass, capacity, requests, includeSteps);
  }

  const totalRequests = requests.length;
  const bestByHitRate = findBestPoliciesByHitRate(policies, results, totalRequests);

  return {
    capacity,
    totalRequests,
    results,
    bestByHitRate,
  };
}

module.exports = { runSimulation };
