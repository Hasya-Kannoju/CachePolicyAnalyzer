
const express = require("express");

const router = express.Router();

const {
  runCacheSimulation,
} = require("../controllers/simulationController");

// POST /api/simulations
router.post("/", runCacheSimulation);

module.exports = router;
