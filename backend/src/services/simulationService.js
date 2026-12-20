
const { runSimulation, compareToBaseline } = require("../../../algorithms");
const workloads = require("../../../algorithms/workloads");
const { createHttpError } = require("../utils/httpError");
const { LIMITS } = require("../utils/limits");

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

function assertWithinLimits({ capacity, requestCount, includeSteps }) {
  if (requestCount > LIMITS.MAX_REQUESTS) {
    throw createHttpError(
      400,
      `A simulation can contain at most ${LIMITS.MAX_REQUESTS} requests.`
    );
  }

  if (Number.isInteger(capacity) && capacity > LIMITS.MAX_CAPACITY) {
    throw createHttpError(
      400,
      `Cache capacity must be at most ${LIMITS.MAX_CAPACITY}.`
    );
  }

  // Each recorded step holds a snapshot of the cache, so cost grows with requests x cache size.
  if (includeSteps && Number.isInteger(capacity) && capacity > 0) {
    const cells = requestCount * Math.min(capacity, requestCount);
    if (cells > LIMITS.MAX_STEP_CELLS) {
      throw createHttpError(
        400,
        "Recording steps for this many requests and this cache size is too large. " +
          "Turn step recording off or reduce the requests or capacity."
      );
    }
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

    // Checked before any work is done.
    assertWithinLimits({ capacity, requestCount: requests.length, includeSteps });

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

    // Reject oversized requests before the generator allocates anything.
    const asked = workloadOptions && workloadOptions.requests;
    const expected = typeof asked === "number" ? asked : workloads.DEFAULTS.requests;
    assertWithinLimits({ capacity, requestCount: expected, includeSteps });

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

  const comparison = compareToBaseline(result.results);

  return {
    ...result,
    ...(comparison ? { comparison } : {}),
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
