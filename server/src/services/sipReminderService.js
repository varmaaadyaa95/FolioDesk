const { prisma } = require('../config/db');
const AppError = require('../utils/AppError');
const { computeNextSipDueDate } = require('../utils/sipSchedule');

const DEFAULT_LOOKAHEAD_DAYS = 14;

async function generateUpcomingSipReminders({
  advisorId = null,
  lookaheadDays = DEFAULT_LOOKAHEAD_DAYS,
  referenceDate = new Date(),
} = {}) {
  const activeSips = await prisma.sIPPlan.findMany({
    where: {
      status: 'ACTIVE',
      ...(advisorId ? { client: { advisorId } } : {}),
    },
    include: {
      client: {
        select: {
          id: true,
          name: true,
          advisorId: true,
        },
      },
      investment: {
        select: {
          id: true,
          investmentName: true,
        },
      },
    },
  });

  const remindersToCreate = [];

  for (const sip of activeSips) {
    const schedule = computeNextSipDueDate(
      sip.startDate,
      sip.frequency,
      sip.endDate,
      referenceDate
    );

    if (!schedule) {
      continue;
    }

    if (schedule.daysUntilDue >= 0 && schedule.daysUntilDue <= lookaheadDays) {
      const amountFormatted = Number(sip.installmentAmount).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      const dueStr = schedule.dueDateObj.toISOString().slice(0, 10);

      remindersToCreate.push({
        advisorId: sip.client.advisorId,
        sipPlanId: sip.id,
        dueDate: schedule.dueDateObj,
        message: `${sip.client.name}'s ${sip.frequency.toLowerCase()} SIP of ₹${amountFormatted} for ${sip.investment.investmentName} is due on ${dueStr}.`,
      });
    }
  }

  let createdCount = 0;
  if (remindersToCreate.length > 0) {
    const result = await prisma.sIPReminder.createMany({
      data: remindersToCreate,
      skipDuplicates: true,
    });
    createdCount = result.count;
  }

  return {
    checkedCount: activeSips.length,
    eligibleCount: remindersToCreate.length,
    createdCount,
  };
}

async function listAdvisorReminders(advisorId) {
  const reminders = await prisma.sIPReminder.findMany({
    where: { advisorId },
    orderBy: [{ isRead: 'asc' }, { dueDate: 'asc' }, { createdAt: 'desc' }],
    include: {
      sipPlan: {
        include: {
          client: { select: { id: true, name: true } },
          investment: { select: { id: true, investmentName: true } },
        },
      },
    },
  });

  return reminders.map((reminder) => ({
    id: reminder.id,
    sipPlanId: reminder.sipPlanId,
    clientId: reminder.sipPlan.client.id,
    clientName: reminder.sipPlan.client.name,
    investmentId: reminder.sipPlan.investment.id,
    investmentName: reminder.sipPlan.investment.investmentName,
    installmentAmount: Number(reminder.sipPlan.installmentAmount),
    frequency: reminder.sipPlan.frequency,
    status: reminder.sipPlan.status,
    dueDate: reminder.dueDate,
    message: reminder.message,
    isRead: reminder.isRead,
    createdAt: reminder.createdAt,
  }));
}

async function markReminderRead(advisorId, reminderId) {
  const existing = await prisma.sIPReminder.findFirst({
    where: {
      id: reminderId,
      advisorId,
    },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError('SIP reminder not found.', 404);
  }

  return prisma.sIPReminder.update({
    where: { id: reminderId },
    data: { isRead: true },
  });
}

async function markAllRemindersRead(advisorId) {
  const result = await prisma.sIPReminder.updateMany({
    where: { advisorId, isRead: false },
    data: { isRead: true },
  });
  return { updatedCount: result.count };
}

module.exports = {
  generateUpcomingSipReminders,
  listAdvisorReminders,
  markReminderRead,
  markAllRemindersRead,
};
