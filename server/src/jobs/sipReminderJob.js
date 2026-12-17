const cron = require('node-cron');
const { generateUpcomingSipReminders } = require('../services/sipReminderService');

let scheduledTask = null;

function startSipReminderJob() {
  if (scheduledTask) {
    return scheduledTask;
  }

  // Run an initial check on server boot (non-blocking)
  generateUpcomingSipReminders()
    .then((summary) => {
      console.log(
        `[SIP Reminder Job] Initial check complete: checked=${summary.checkedCount}, created=${summary.createdCount}`
      );
    })
    .catch((error) => {
      console.error('[SIP Reminder Job] Initial check failed:', error.message);
    });

  // Schedule daily check at 08:00 AM server time
  scheduledTask = cron.schedule('0 8 * * *', async () => {
    try {
      const summary = await generateUpcomingSipReminders();
      console.log(
        `[SIP Reminder Job] Daily run complete: checked=${summary.checkedCount}, created=${summary.createdCount}`
      );
    } catch (error) {
      console.error('[SIP Reminder Job] Daily run failed:', error.message);
    }
  });

  return scheduledTask;
}

function stopSipReminderJob() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}

module.exports = {
  startSipReminderJob,
  stopSipReminderJob,
};
