
const { runSimulation } = require("../../../algorithms");
const workloads = require("../../../algorithms/workloads");

/**
 * Generate a workload and run the cache simulation.
 */
function createSimulation({
  capacity,
  policies,
  includeSteps = false,
  requests,
  workloadType,
  workloadOptions = {},
}) {
  let requestSequence;
  let selectedWorkload;

  // Option 1: Use a manually supplied request sequence.
  if (Array.isArray(requests)) {
    if (workloadType !== undefined) {
      throw new Error(
        "Provide either requests or workloadType, not both."
      );
    }

    requestSequence = requests;
    selectedWorkload = "custom";
  }

  // Option 2: Generate requests using an existing workload generator.
  else {
    if (requests !== undefined) {
      throw new TypeError("requests must be an array.");
    }

    const generator = workloads[workloadType];

    if (typeof generator !== "function") {
    throw new Error(
        "Invalid workloadType. Choose uniform, zipfian, recencyBiased, normalNews, trendingNews, breakingNewsExplosion, or multipleBreakingStories."
    );
}

    requestSequence = generator(workloadOptions);
    selectedWorkload = workloadType;
  }

  // Run the existing LRU, LFU and FIFO simulation engine.
  const result = runSimulation({
    capacity,
    requests: requestSequence,
    policies,
    includeSteps,
  });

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
