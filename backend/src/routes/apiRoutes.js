const express = require('express');
const { getHealth } = require('../controllers/healthController');
const { postSimulate } = require('../controllers/simulateController');
const { postBenchmark } = require('../controllers/benchmarkController');

const router = express.Router();

router.get('/health', getHealth);
router.post('/simulate', postSimulate);
router.post('/benchmark', postBenchmark);

module.exports = router;