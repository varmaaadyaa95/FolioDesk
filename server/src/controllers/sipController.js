const sipService = require('../services/sipService');
const sipReminderService = require('../services/sipReminderService');
const {
  validateSipInput,
  validateSipStatusInput,
  parsePositiveIntId,
} = require('../utils/validators');

async function listSips(req, res, next) {
  try {
    const clientId = req.query.clientId
      ? parsePositiveIntId(req.query.clientId, 'client ID')
      : null;

    const overview = await sipService.getSipOverviewAndPlans(req.advisor.id, {
      search: req.query.search || '',
      status: req.query.status || '',
      frequency: req.query.frequency || '',
      clientId,
    });

    res.status(200).json({
      status: 'ok',
      ...overview,
    });
  } catch (error) {
    next(error);
  }
}

async function createSip(req, res, next) {
  try {
    const validated = validateSipInput(req.body, { requireClientAndInvestment: true });
    const sip = await sipService.createSipPlan(req.advisor.id, validated);
    res.status(201).json({
      status: 'ok',
      sip,
    });
  } catch (error) {
    next(error);
  }
}

async function getSipById(req, res, next) {
  try {
    const sipId = parsePositiveIntId(req.params.id, 'SIP plan ID');
    const details = await sipService.getSipDetails(req.advisor.id, sipId);
    res.status(200).json({
      status: 'ok',
      ...details,
    });
  } catch (error) {
    next(error);
  }
}

async function updateSip(req, res, next) {
  try {
    const sipId = parsePositiveIntId(req.params.id, 'SIP plan ID');
    const validated = validateSipInput(req.body, { requireClientAndInvestment: false });
    const sip = await sipService.updateSipPlan(req.advisor.id, sipId, validated);
    res.status(200).json({
      status: 'ok',
      sip,
    });
  } catch (error) {
    next(error);
  }
}

async function updateSipStatus(req, res, next) {
  try {
    const sipId = parsePositiveIntId(req.params.id, 'SIP plan ID');
    const status = validateSipStatusInput(req.body);
    const sip = await sipService.updateSipStatus(req.advisor.id, sipId, status);
    res.status(200).json({
      status: 'ok',
      sip,
    });
  } catch (error) {
    next(error);
  }
}

async function deleteSip(req, res, next) {
  try {
    const sipId = parsePositiveIntId(req.params.id, 'SIP plan ID');
    const deleted = await sipService.deleteSipPlan(req.advisor.id, sipId);
    res.status(200).json({
      status: 'ok',
      message: `SIP plan for "${deleted.investmentName}" deleted successfully.`,
      deletedId: deleted.deletedId,
    });
  } catch (error) {
    next(error);
  }
}

async function listReminders(req, res, next) {
  try {
    const reminders = await sipReminderService.listAdvisorReminders(req.advisor.id);
    res.status(200).json({
      status: 'ok',
      reminders,
    });
  } catch (error) {
    next(error);
  }
}

async function checkReminders(req, res, next) {
  try {
    const result = await sipReminderService.generateUpcomingSipReminders({
      advisorId: req.advisor.id,
    });
    const reminders = await sipReminderService.listAdvisorReminders(req.advisor.id);
    res.status(200).json({
      status: 'ok',
      ...result,
      reminders,
    });
  } catch (error) {
    next(error);
  }
}

async function markReminderRead(req, res, next) {
  try {
    const reminderId = parsePositiveIntId(req.params.id, 'reminder ID');
    const reminder = await sipReminderService.markReminderRead(req.advisor.id, reminderId);
    res.status(200).json({
      status: 'ok',
      reminder,
    });
  } catch (error) {
    next(error);
  }
}

async function markAllRemindersRead(req, res, next) {
  try {
    const result = await sipReminderService.markAllRemindersRead(req.advisor.id);
    res.status(200).json({
      status: 'ok',
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listSips,
  createSip,
  getSipById,
  updateSip,
  updateSipStatus,
  deleteSip,
  listReminders,
  checkReminders,
  markReminderRead,
  markAllRemindersRead,
};
