const express = require('express');
const performanceController = require('../controllers/performanceController');
const requireAuth = require('../middleware/authMiddleware');

const router = express.Router();

router.use(requireAuth);
router.get('/', performanceController.getPerformanceAnalytics);

module.exports = router;
