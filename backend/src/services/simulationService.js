const simulator = require('../../../algorithms/src');
const workloads = require('../../../algorithms/workloads');
const {
  SIMULATION_LIMITS,
  BENCHMARK_DEFAULTS,
  BENCHMARK_WORKLOADS,
  BENCHMARK_POLICIES,
} = require('../config/constants');
const { ValidationError } = require('../middleware/errorHandler');

const SUPPORTED_WORKLOADS = new Set(['uniform', 'zipfian', 'recencyBiased']);

/**
 * Validate a positive integer field with an optional inclusive upper bound.
 * @param {*} value
 * @param {string} fieldName
 * @param {number} [maxValue]
 * @returns {number}
 */
function validatePositiveIntegerField(value, fieldName, maxValue) {
  if (value === undefined) {
    throw new ValidationError(`${fieldName} is required`);
  }
  if (!Number.isInteger(value) || value <= 0) {
    throw new ValidationError(`${fieldName} must be a positive integer`);
  }
  if (maxValue !== undefined && value > maxValue) {
    throw new ValidationError(`${fieldName} must not exceed ${maxValue}`);
  }
  return value;
}

/**
 * Ensure request count stays within global and step-recording safety limits.
 * @param {number} count
 * @param {boolean} includeSteps
 */
function validateRequestCountBounds(count, includeSteps) {
  if (count > SIMULATION_LIMITS.MAX_REQUESTS) {
    throw new ValidationError(`requests must not exceed ${SIMULATION_LIMITS.MAX_REQUESTS}`);
  }
  if (includeSteps && count > SIMULATION_LIMITS.MAX_STEPS_REQUESTS) {
    throw new ValidationError(
      `requests must not exceed ${SIMULATION_LIMITS.MAX_STEPS_REQUESTS} when includeSteps is true`
    );
  }
}

/**
 * Validate direct requests array or generate keys from workload config.
 * @param {Object} body
 * @param {boolean} includeSteps
 * @returns {Array<*>}
 */
function resolveRequests(body, includeSteps) {
  const hasRequests = body.requests !== undefined;
  const hasWorkload = body.workload !== undefined;

  if (hasRequests && hasWorkload) {
    throw new ValidationError('Provide either requests or workload, not both');
  }
  if (!hasRequests && !hasWorkload) {
    throw new ValidationError('Provide either requests or workload');
  }

  if (hasRequests) {
    if (!Array.isArray(body.requests)) {
      throw new ValidationError('requests must be an array');
    }
    validateRequestCountBounds(body.requests.length, includeSteps);
    return body.requests;
  }

  const { workload } = body;
  if (!workload || typeof workload !== 'object' || Array.isArray(workload)) {
    throw new ValidationError('workload must be an object');
  }

  const { type, ...generatorOptions } = workload;
  if (typeof type !== 'string' || !SUPPORTED_WORKLOADS.has(type)) {
    throw new ValidationError('workload.type must be one of: uniform, zipfian, recencyBiased');
  }

  validatePositiveIntegerField(workload.requests, 'workload.requests');
  validateRequestCountBounds(workload.requests, includeSteps);

  if (workload.products !== undefined) {
    validatePositiveIntegerField(
      workload.products,
      'workload.products',
      SIMULATION_LIMITS.MAX_PRODUCTS
    );
  }

  return workloads[type](generatorOptions);
}

/**
 * Validate simulation payload, generate workload if requested, and execute simulation.
 * @param {Object} body
 * @returns {Object} Unmodified runSimulation result.
 */
function executeSimulation(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ValidationError('Request body must be a JSON object');
  }

  const { capacity, includeSteps = false, policies } = body;

  validatePositiveIntegerField(capacity, 'capacity', SIMULATION_LIMITS.MAX_CAPACITY);

  if (typeof includeSteps !== 'boolean') {
    throw new ValidationError('includeSteps must be a boolean');
  }

  const requests = resolveRequests(body, includeSteps);

  const simulationOptions = {
    capacity,
    requests,
    includeSteps,
  };

  if (policies !== undefined) {
    simulationOptions.policies = policies;
  }

  return simulator.runSimulation(simulationOptions);
}

/**
 * Validate and normalize benchmark payload with defaults.
 * @param {*} rawBody
 * @returns {{ capacities: Array<number>, requests: number, products: number, seed: number }}
 */
function validateBenchmarkOptions(rawBody) {
  const body = rawBody === undefined ? {} : rawBody;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ValidationError('Request body must be a JSON object');
  }

  const {
    capacities = BENCHMARK_DEFAULTS.CAPACITIES,
    requests = BENCHMARK_DEFAULTS.REQUESTS,
    products = BENCHMARK_DEFAULTS.PRODUCTS,
    seed = BENCHMARK_DEFAULTS.SEED,
  } = body;

  if (!Array.isArray(capacities)) {
    throw new ValidationError('capacities must be an array');
  }
  if (capacities.length === 0) {
    throw new ValidationError('capacities must contain at least one capacity');
  }
  if (capacities.length > SIMULATION_LIMITS.MAX_BENCHMARK_CAPACITIES) {
    throw new ValidationError(
      `capacities must not exceed ${SIMULATION_LIMITS.MAX_BENCHMARK_CAPACITIES} items`
    );
  }

  for (const capacity of capacities) {
    validatePositiveIntegerField(capacity, 'capacity', SIMULATION_LIMITS.MAX_CAPACITY);
  }

  validatePositiveIntegerField(requests, 'requests', SIMULATION_LIMITS.MAX_REQUESTS);
  validatePositiveIntegerField(products, 'products', SIMULATION_LIMITS.MAX_PRODUCTS);

  if (!Number.isInteger(seed)) {
    throw new ValidationError('seed must be an integer');
  }

  return {
    capacities,
    requests,
    products,
    seed,
  };
}

/**
 * Benchmark zipfian and recencyBiased workloads across multiple capacities using
 * one identical deterministic request sequence per workload and all three policies.
 * @param {Object} [rawBody]
 * @returns {{ benchmarks: Array<{ workload: string, capacity: number, results: Object, bestByHitRate: Array<string> }> }}
 */
function executeBenchmark(rawBody) {
  const { capacities, requests, products, seed } = validateBenchmarkOptions(rawBody);
  const benchmarks = [];

  for (const workloadType of BENCHMARK_WORKLOADS) {
    const sequence = workloads[workloadType]({ requests, products, seed });

    for (const capacity of capacities) {
      const simulation = executeSimulation({
        capacity,
        requests: sequence,
        policies: BENCHMARK_POLICIES,
        includeSteps: false,
      });

      benchmarks.push({
        workload: workloadType,
        capacity: simulation.capacity,
        results: simulation.results,
        bestByHitRate: simulation.bestByHitRate,
      });
    }
  }

  return { benchmarks };
}

module.exports = {
  executeSimulation,
  executeBenchmark,
};