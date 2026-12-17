const dashboardService = require('../services/dashboardService');

async function getOverview(req, res, next) {
  try {
    const overview = await dashboardService.getDashboardOverview(req.advisor.id);
    res.status(200).json({
      status: 'ok',
      ...overview,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getOverview,
};
