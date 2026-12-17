const investmentService = require('../services/investmentService');
const {
  validateTransactionInput,
  parsePositiveIntId,
} = require('../utils/validators');

async function listTransactions(req, res, next) {
  try {
    const clientId = req.query.clientId
      ? parsePositiveIntId(req.query.clientId, 'client ID')
      : null;
    const investmentId = req.query.investmentId
      ? parsePositiveIntId(req.query.investmentId, 'investment ID')
      : null;

    const transactions = await investmentService.listTransactions(req.advisor.id, {
      search: req.query.search || '',
      clientId,
      investmentId,
      transactionType: req.query.transactionType || '',
      category: req.query.category || '',
      sortBy: req.query.sortBy || 'date',
      sortOrder: req.query.sortOrder || 'desc',
    });

    res.status(200).json({
      status: 'ok',
      transactions,
    });
  } catch (error) {
    next(error);
  }
}

async function createTransaction(req, res, next) {
  try {
    const validated = validateTransactionInput(req.body, { requireInvestmentId: true });
    const result = await investmentService.recordTransaction(req.advisor.id, validated);
    res.status(201).json({
      status: 'ok',
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listTransactions,
  createTransaction,
};
