const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const requireAuth = require('../middleware/authMiddleware');

const router = express.Router();

router.use(requireAuth);
router.get('/', dashboardController.getOverview);

module.exports = router;
