const simulationService = require('../services/simulationService');

/**
 * Handle POST /api/simulate requests.
 */
function postSimulate(req, res, next) {
  try {
    const result = simulationService.executeSimulation(req.body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

module.exports = { postSimulate };