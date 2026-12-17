const express = require('express');
const allocationController = require('../controllers/allocationController');
const requireAuth = require('../middleware/authMiddleware');

const router = express.Router();

router.use(requireAuth);
router.get('/', allocationController.getAllocation);

module.exports = router;
