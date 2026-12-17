const analyticsService = require('../services/analytics.service');
const AppError = require('../utils/AppError');
const { parsePositiveIntId } = require('../utils/validators');

async function getPerformanceAnalytics(req, res, next) {
  try {
    const clientId = req.query.clientId
      ? parsePositiveIntId(req.query.clientId, 'client ID')
      : null;

    const range = req.query.range || 'ALL';

    let valuationDate = new Date();
    if (req.query.valuationDate) {
      const parsed = new Date(String(req.query.valuationDate));
      if (Number.isNaN(parsed.getTime())) {
        throw new AppError('Invalid valuationDate query parameter.', 400);
      }
      valuationDate = parsed;
    }

    const analytics = await analyticsService.getPortfolioAnalytics(req.advisor.id, {
      clientId,
      range,
      valuationDate,
    });

    res.status(200).json({
      status: 'ok',
      ...analytics,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getPerformanceAnalytics,
};
