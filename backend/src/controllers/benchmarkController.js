const simulationService = require('../services/simulationService');

/**
 * Handle POST /api/benchmark requests.
 */
function postBenchmark(req, res, next) {
  try {
    const result = simulationService.executeBenchmark(req.body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { postBenchmark };