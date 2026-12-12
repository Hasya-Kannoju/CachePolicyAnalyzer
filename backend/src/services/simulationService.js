const { runSimulation } = require('../../../algorithms/src');
const { uniform, zipfian, recencyBiased } = require('../../../algorithms/workloads');
const { SIMULATION_LIMITS } = require('../config/constants');
const { ValidationError } = require('../middleware/errorHandler');

const WORKLOAD_GENERATORS = Object.freeze({
  uniform,
  zipfian,
  recencyBiased,
});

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
  if (
    typeof type !== 'string' ||
    !Object.prototype.hasOwnProperty.call(WORKLOAD_GENERATORS, type)
  ) {
    throw new ValidationError('workload.type must be one of: uniform, zipfian, recencyBiased');
  }

  if (workload.requests === undefined) {
    throw new ValidationError('workload.requests is required');
  }
  if (!Number.isInteger(workload.requests) || workload.requests <= 0) {
    throw new ValidationError('workload.requests must be a positive integer');
  }
  validateRequestCountBounds(workload.requests, includeSteps);

  if (workload.products !== undefined) {
    if (!Number.isInteger(workload.products) || workload.products <= 0) {
      throw new ValidationError('workload.products must be a positive integer');
    }
    if (workload.products > SIMULATION_LIMITS.MAX_PRODUCTS) {
      throw new ValidationError(
        `workload.products must not exceed ${SIMULATION_LIMITS.MAX_PRODUCTS}`
      );
    }
  }

  return WORKLOAD_GENERATORS[type](generatorOptions);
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

  if (capacity === undefined) {
    throw new ValidationError('capacity is required');
  }
  if (!Number.isInteger(capacity) || capacity <= 0) {
    throw new ValidationError('capacity must be a positive integer');
  }
  if (capacity > SIMULATION_LIMITS.MAX_CAPACITY) {
    throw new ValidationError(`capacity must not exceed ${SIMULATION_LIMITS.MAX_CAPACITY}`);
  }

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

  return runSimulation(simulationOptions);
}

module.exports = { executeSimulation };