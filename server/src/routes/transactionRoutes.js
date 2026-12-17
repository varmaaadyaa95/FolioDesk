const express = require('express');
const transactionController = require('../controllers/transactionController');
const requireAuth = require('../middleware/authMiddleware');

const router = express.Router();

router.use(requireAuth);

router.get('/', transactionController.listTransactions);
router.post('/', transactionController.createTransaction);

module.exports = router;
