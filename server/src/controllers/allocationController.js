const allocationService = require('../services/allocation.service');
const { parsePositiveIntId } = require('../utils/validators');

async function getAllocation(req, res, next) {
  try {
    const clientId = req.query.clientId
      ? parsePositiveIntId(req.query.clientId, 'client ID')
      : null;

    const allocation = await allocationService.getAdvisorAllocation(req.advisor.id, {
      clientId,
    });

    res.status(200).json({
      status: 'ok',
      ...allocation,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAllocation,
};
