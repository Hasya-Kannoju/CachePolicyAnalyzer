
const { runSimulation } = require("../../../algorithms");
const workloads = require("../../../algorithms/workloads");
const { createHttpError } = require("../utils/httpError");

/**
 * Execute a synchronous workload/simulator call and map TypeError/RangeError validation failures to HTTP 400.
 * @param {Function} fn
 * @returns {*}
 */
function runWithValidationErrors(fn) {
  try {
    return fn();
  } catch (error) {
    if (error instanceof RangeError || error instanceof TypeError) {
      error.statusCode = 400;
    }
    throw error;
  }
}

/**
 * Generate a workload and run the cache simulation.
 */
function createSimulation(options) {
  if (!options || typeof options !== "object" || Array.isArray(options)) {
    throw createHttpError(400, "Simulation options must be a plain object.");
  }

  const {
    capacity,
    policies,
    includeSteps = false,
    requests,
    workloadType,
    workloadOptions = {},
  } = options;

  let requestSequence;
  let selectedWorkload;

  // Option 1: Use a manually supplied request sequence.
  if (Array.isArray(requests)) {
    if (workloadType !== undefined) {
      throw createHttpError(
        400,
        "Provide either requests or workloadType, not both."
      );
    }

    requestSequence = requests;
    selectedWorkload = "custom";
  }

  // Option 2: Generate requests using an existing workload generator.
  else {
    if (requests !== undefined) {
      throw createHttpError(400, "requests must be an array.");
    }

    const generator = workloads[workloadType];

    if (typeof generator !== "function") {
      throw createHttpError(
        400,
        "Invalid workloadType. Choose uniform, zipfian, recencyBiased, normalNews, trendingNews, breakingNewsExplosion, or multipleBreakingStories."
      );
    }

    requestSequence = runWithValidationErrors(() => generator(workloadOptions));
    selectedWorkload = workloadType;
  }

  // Run the existing LRU, LFU and FIFO simulation engine.
  const result = runWithValidationErrors(() =>
    runSimulation({
      capacity,
      requests: requestSequence,
      policies,
      includeSteps,
    })
  );

  return {
    ...result,
    workload: {
      type: selectedWorkload,
      requestCount: requestSequence.length,
      options: selectedWorkload === "custom"
        ? null
        : workloadOptions,
    },
  };
}

module.exports = { createSimulation };
