const healthService = require('../services/healthService');

async function checkHealth(req, res, next) {
  try {
    const result = await healthService.getHealthStatus();
    const statusCode = result.isHealthy ? 200 : 503;
    res.status(statusCode).json(result.payload);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  checkHealth,
};
