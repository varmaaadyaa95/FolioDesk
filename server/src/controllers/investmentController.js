const investmentService = require('../services/investmentService');
const {
  validateInvestmentInput,
  validateTransactionInput,
  parsePositiveIntId,
} = require('../utils/validators');

async function listInvestments(req, res, next) {
  try {
    const clientId = req.query.clientId
      ? parsePositiveIntId(req.query.clientId, 'client ID')
      : null;

    const investments = await investmentService.listInvestments(req.advisor.id, {
      search: req.query.search || '',
      clientId,
      category: req.query.category || '',
      sortBy: req.query.sortBy || 'createdAt',
      sortOrder: req.query.sortOrder || 'desc',
    });

    res.status(200).json({
      status: 'ok',
      investments,
    });
  } catch (error) {
    next(error);
  }
}

async function createInvestment(req, res, next) {
  try {
    const validated = validateInvestmentInput(req.body, { requireClientId: true });
    const investment = await investmentService.createInvestment(req.advisor.id, validated);
    res.status(201).json({
      status: 'ok',
      investment,
    });
  } catch (error) {
    next(error);
  }
}

async function getInvestmentById(req, res, next) {
  try {
    const investmentId = parsePositiveIntId(req.params.id, 'investment ID');
    const result = await investmentService.getInvestmentById(req.advisor.id, investmentId);
    res.status(200).json({
      status: 'ok',
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

async function updateInvestment(req, res, next) {
  try {
    const investmentId = parsePositiveIntId(req.params.id, 'investment ID');
    const validated = validateInvestmentInput(req.body, { requireClientId: false });
    const investment = await investmentService.updateInvestment(
      req.advisor.id,
      investmentId,
      validated
    );
    res.status(200).json({
      status: 'ok',
      investment,
    });
  } catch (error) {
    next(error);
  }
}

async function deleteInvestment(req, res, next) {
  try {
    const investmentId = parsePositiveIntId(req.params.id, 'investment ID');
    const deleted = await investmentService.deleteInvestment(req.advisor.id, investmentId);
    res.status(200).json({
      status: 'ok',
      message: `Investment "${deleted.investmentName}" deleted successfully.`,
      deletedId: deleted.deletedId,
    });
  } catch (error) {
    next(error);
  }
}

async function getInvestmentTransactions(req, res, next) {
  try {
    const investmentId = parsePositiveIntId(req.params.id, 'investment ID');
    const result = await investmentService.getInvestmentById(req.advisor.id, investmentId);
    res.status(200).json({
      status: 'ok',
      transactions: result.transactions,
    });
  } catch (error) {
    next(error);
  }
}

async function addInvestmentTransaction(req, res, next) {
  try {
    const investmentId = parsePositiveIntId(req.params.id, 'investment ID');
    const validated = validateTransactionInput(req.body, { requireInvestmentId: false });
    const result = await investmentService.recordTransaction(req.advisor.id, {
      ...validated,
      investmentId,
    });
    res.status(201).json({
      status: 'ok',
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listInvestments,
  createInvestment,
  getInvestmentById,
  updateInvestment,
  deleteInvestment,
  getInvestmentTransactions,
  addInvestmentTransaction,
};
