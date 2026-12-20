
const express = require("express");

const router = express.Router();

const {
  runCacheSimulation,
  fetchSimulationRun,
} = require("../controllers/simulationController");

// POST /api/simulations
router.post("/", runCacheSimulation);

// GET /api/simulations/:id  (recent runs recorded with steps)
router.get("/:id", fetchSimulationRun);

module.exports = router;
