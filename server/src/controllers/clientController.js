const clientService = require('../services/clientService');
const portfolioService = require('../services/portfolio.service');
const allocationService = require('../services/allocation.service');
const reportService = require('../services/report.service');
const AppError = require('../utils/AppError');
const {
  validateClientInput,
  parsePositiveIntId,
} = require('../utils/validators');

async function listClients(req, res, next) {
  try {
    const search = req.query.search || '';
    const clients = await clientService.listClients(req.advisor.id, search);
    res.status(200).json({
      status: 'ok',
      clients,
    });
  } catch (error) {
    next(error);
  }
}

async function createClient(req, res, next) {
  try {
    const validated = validateClientInput(req.body);
    const client = await clientService.createClient(req.advisor.id, validated);
    res.status(201).json({
      status: 'ok',
      client,
    });
  } catch (error) {
    next(error);
  }
}

async function getClientById(req, res, next) {
  try {
    const clientId = parsePositiveIntId(req.params.id, 'client ID');
    const details = await clientService.getClientDetails(req.advisor.id, clientId);
    res.status(200).json({
      status: 'ok',
      ...details,
    });
  } catch (error) {
    next(error);
  }
}

async function updateClient(req, res, next) {
  try {
    const clientId = parsePositiveIntId(req.params.id, 'client ID');
    const validated = validateClientInput(req.body);
    const client = await clientService.updateClient(req.advisor.id, clientId, validated);
    res.status(200).json({
      status: 'ok',
      client,
    });
  } catch (error) {
    next(error);
  }
}

async function deleteClient(req, res, next) {
  try {
    const clientId = parsePositiveIntId(req.params.id, 'client ID');
    const deleted = await clientService.deleteClient(req.advisor.id, clientId);
    res.status(200).json({
      status: 'ok',
      message: `Client "${deleted.name}" deleted successfully.`,
      deletedId: deleted.deletedId,
    });
  } catch (error) {
    next(error);
  }
}

async function getClientPerformance(req, res, next) {
  try {
    const clientId = parsePositiveIntId(req.params.id, 'client ID');
    let valuationDate = new Date();

    if (req.query.valuationDate) {
      const parsed = new Date(String(req.query.valuationDate));
      if (Number.isNaN(parsed.getTime())) {
        throw new AppError('Invalid valuationDate query parameter.', 400);
      }
      valuationDate = parsed;
    }

    const performance = await portfolioService.getClientPerformance(
      req.advisor.id,
      clientId,
      valuationDate
    );

    res.status(200).json({
      status: 'ok',
      ...performance,
    });
  } catch (error) {
    next(error);
  }
}

async function getClientAllocation(req, res, next) {
  try {
    const clientId = parsePositiveIntId(req.params.id, 'client ID');
    const allocation = await allocationService.getClientAllocation(req.advisor.id, clientId);
    res.status(200).json({
      status: 'ok',
      ...allocation,
    });
  } catch (error) {
    next(error);
  }
}

async function getClientReport(req, res, next) {
  try {
    const clientId = parsePositiveIntId(req.params.id, 'client ID');

    let valuationDate = new Date();
    if (req.query.valuationDate) {
      const parsed = new Date(String(req.query.valuationDate));
      if (Number.isNaN(parsed.getTime())) {
        throw new AppError('Invalid valuationDate query parameter.', 400);
      }
      valuationDate = parsed;
    }

    const { filename, pdfBuffer } = await reportService.generateClientPdfReport(
      req.advisor.id,
      clientId,
      {
        range: req.query.range || 'ALL',
        startDate: req.query.startDate || null,
        endDate: req.query.endDate || null,
        valuationDate,
      }
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.status(200).send(pdfBuffer);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listClients,
  createClient,
  getClientById,
  getClientPerformance,
  getClientAllocation,
  getClientReport,
  updateClient,
  deleteClient,
};
