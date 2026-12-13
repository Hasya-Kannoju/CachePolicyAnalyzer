
const { createSimulation } = require("../services/simulationService");

/**
 * Handle cache simulation requests.
 */
const runCacheSimulation = (req, res, next) => {
  try {
    const {
      capacity,
      policies,
      includeSteps,
      requests,
      workloadType,
      workloadOptions,
    } = req.body;

    const result = createSimulation({
      capacity,
      policies,
      includeSteps,
      requests,
      workloadType,
      workloadOptions,
    });

    res.status(200).json({
      success: true,
      message: "Cache simulation completed successfully!",
      data: result,
    });

  } catch (error) {
    next(error);
  }
};

module.exports = { runCacheSimulation };
