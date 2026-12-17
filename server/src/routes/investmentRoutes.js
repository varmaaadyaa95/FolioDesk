const express = require('express');
const investmentController = require('../controllers/investmentController');
const requireAuth = require('../middleware/authMiddleware');

const router = express.Router();

router.use(requireAuth);

router.get('/', investmentController.listInvestments);
router.post('/', investmentController.createInvestment);
router.get('/:id', investmentController.getInvestmentById);
router.put('/:id', investmentController.updateInvestment);
router.delete('/:id', investmentController.deleteInvestment);
router.get('/:id/transactions', investmentController.getInvestmentTransactions);
router.post('/:id/transactions', investmentController.addInvestmentTransaction);

module.exports = router;
