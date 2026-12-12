const express = require('express');
const { getHealth } = require('../controllers/healthController');
const { postSimulate } = require('../controllers/simulateController');

const router = express.Router();

router.get('/health', getHealth);
router.post('/simulate', postSimulate);

module.exports = router;