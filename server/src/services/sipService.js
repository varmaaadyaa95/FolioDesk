const { prisma } = require('../config/db');
const AppError = require('../utils/AppError');
const { roundCurrency, roundUnits } = require('../utils/portfolioMath');
const {
  computeMonthlyEquivalent,
  computeNextSipDueDate,
  computeUpcomingSipDates,
} = require('../utils/sipSchedule');
const {
  generateUpcomingSipReminders,
  listAdvisorReminders,
} = require('./sipReminderService');

function formatSipPlan(sip, contributionStats = { totalContributions: 0, transactionCount: 0 }) {
  const schedule =
    sip.status === 'ACTIVE'
      ? computeNextSipDueDate(sip.startDate, sip.frequency, sip.endDate)
      : null;

  return {
    id: sip.id,
    clientId: sip.clientId,
    clientName: sip.client.name,
    clientEmail: sip.client.email,
    investmentId: sip.investmentId,
    investmentName: sip.investment.investmentName,
    folioNumber: sip.investment.folioNumber,
    assetCategory: sip.investment.asset.category,
    assetType: sip.investment.asset.assetType,
    installmentAmount: roundCurrency(Number(sip.installmentAmount)),
    frequency: sip.frequency,
    startDate: sip.startDate,
    endDate: sip.endDate,
    status: sip.status,
    nextDueDate: schedule?.nextDueDate || null,
    daysUntilDue: schedule?.daysUntilDue ?? null,
    totalContributions: roundCurrency(contributionStats.totalContributions),
    sipTransactionCount: contributionStats.transactionCount,
    createdAt: sip.createdAt,
    updatedAt: sip.updatedAt,
  };
}

async function getSipOverviewAndPlans(
  advisorId,
  { search = '', status = '', frequency = '', clientId = null } = {}
) {
  const trimmedSearch = typeof search === 'string' ? search.trim() : '';
  const normalizedStatus = typeof status === 'string' ? status.trim().toUpperCase() : '';
  const normalizedFrequency =
    typeof frequency === 'string' ? frequency.trim().toUpperCase() : '';

  const [allAdvisorSips, allSipTransactions, reminders] = await Promise.all([
    prisma.sIPPlan.findMany({
      where: {
        client: { advisorId },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        client: { select: { id: true, name: true, email: true } },
        investment: {
          include: {
            asset: { select: { category: true, assetType: true } },
          },
        },
      },
    }),
    prisma.transaction.findMany({
      where: {
        transactionType: 'SIP',
        investment: {
          client: { advisorId },
        },
      },
      orderBy: [{ transactionDate: 'desc' }, { id: 'desc' }],
      include: {
        investment: {
          include: {
            client: { select: { id: true, name: true } },
            asset: { select: { category: true, assetType: true } },
          },
        },
      },
    }),
    listAdvisorReminders(advisorId),
  ]);

  // Aggregate SIP contributions per investment
  const contributionByInvestment = new Map();
  let totalSipContributions = 0;

  for (const tx of allSipTransactions) {
    const amount = Number(tx.amount);
    totalSipContributions += amount;
    const prev = contributionByInvestment.get(tx.investmentId) || {
      totalContributions: 0,
      transactionCount: 0,
    };
    prev.totalContributions += amount;
    prev.transactionCount += 1;
    contributionByInvestment.set(tx.investmentId, prev);
  }

  const allFormattedSips = allAdvisorSips.map((sip) =>
    formatSipPlan(sip, contributionByInvestment.get(sip.investmentId))
  );

  // SIP Dashboard summary across all advisor SIP plans
  const activeSips = allFormattedSips.filter((sip) => sip.status === 'ACTIVE');
  const totalMonthlySipAmount = roundCurrency(
    activeSips.reduce(
      (sum, sip) => sum + computeMonthlyEquivalent(sip.installmentAmount, sip.frequency),
      0
    )
  );

  const upcomingInstallments = activeSips
    .filter((sip) => sip.nextDueDate !== null)
    .sort((a, b) => a.daysUntilDue - b.daysUntilDue);

  // Apply search & filters to the SIP list
  const filteredSips = allFormattedSips.filter((sip) => {
    if (clientId && sip.clientId !== clientId) return false;
    if (
      ['ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED'].includes(normalizedStatus) &&
      sip.status !== normalizedStatus
    ) {
      return false;
    }
    if (
      ['WEEKLY', 'MONTHLY', 'QUARTERLY'].includes(normalizedFrequency) &&
      sip.frequency !== normalizedFrequency
    ) {
      return false;
    }
    if (trimmedSearch) {
      const q = trimmedSearch.toLowerCase();
      const matches =
        sip.clientName.toLowerCase().includes(q) ||
        sip.investmentName.toLowerCase().includes(q) ||
        (sip.folioNumber || '').toLowerCase().includes(q);
      if (!matches) return false;
    }
    return true;
  });

  const recentSipTransactions = allSipTransactions.slice(0, 10).map((tx) => ({
    id: tx.id,
    investmentId: tx.investmentId,
    investmentName: tx.investment.investmentName,
    clientId: tx.investment.client.id,
    clientName: tx.investment.client.name,
    category: tx.investment.asset.category,
    amount: roundCurrency(Number(tx.amount)),
    units: roundUnits(Number(tx.units)),
    pricePerUnit: Number(tx.pricePerUnit),
    transactionDate: tx.transactionDate,
  }));

  return {
    summary: {
      totalActiveSips: activeSips.length,
      totalPlans: allFormattedSips.length,
      totalMonthlySipAmount,
      totalSipContributions: roundCurrency(totalSipContributions),
      upcomingInstallmentCount: upcomingInstallments.filter((s) => s.daysUntilDue <= 30).length,
      unreadReminderCount: reminders.filter((r) => !r.isRead).length,
    },
    sips: filteredSips,
    upcomingInstallments: upcomingInstallments.slice(0, 10),
    recentSipTransactions,
    reminders,
  };
}

async function createSipPlan(
  advisorId,
  { clientId, investmentId, installmentAmount, frequency, startDate, endDate, status }
) {
  const investment = await prisma.investment.findFirst({
    where: {
      id: investmentId,
      client: { advisorId },
    },
    select: {
      id: true,
      clientId: true,
    },
  });

  if (!investment) {
    throw new AppError('Investment not found.', 404);
  }

  if (investment.clientId !== clientId) {
    throw new AppError('Selected investment does not belong to the selected client.', 400, {
      investmentId: 'Investment must belong to the selected client.',
    });
  }

  const created = await prisma.sIPPlan.create({
    data: {
      clientId,
      investmentId,
      installmentAmount,
      frequency,
      startDate,
      endDate,
      status,
    },
    include: {
      client: { select: { id: true, name: true, email: true } },
      investment: {
        include: {
          asset: { select: { category: true, assetType: true } },
        },
      },
    },
  });

  if (created.status === 'ACTIVE') {
    await generateUpcomingSipReminders({ advisorId });
  }

  const sipTransactions = await prisma.transaction.findMany({
    where: { investmentId: created.investmentId, transactionType: 'SIP' },
    select: { amount: true },
  });

  const stats = {
    totalContributions: sipTransactions.reduce((sum, tx) => sum + Number(tx.amount), 0),
    transactionCount: sipTransactions.length,
  };

  return formatSipPlan(created, stats);
}

async function getSipDetails(advisorId, sipId) {
  const sip = await prisma.sIPPlan.findFirst({
    where: {
      id: sipId,
      client: { advisorId },
    },
    include: {
      client: { select: { id: true, name: true, email: true, phone: true } },
      investment: {
        include: {
          asset: { select: { name: true, category: true, assetType: true } },
        },
      },
      reminders: {
        orderBy: { dueDate: 'desc' },
      },
    },
  });

  if (!sip) {
    throw new AppError('SIP plan not found.', 404);
  }

  const sipTransactions = await prisma.transaction.findMany({
    where: {
      investmentId: sip.investmentId,
      transactionType: 'SIP',
    },
    orderBy: [{ transactionDate: 'desc' }, { id: 'desc' }],
  });

  const stats = {
    totalContributions: sipTransactions.reduce((sum, tx) => sum + Number(tx.amount), 0),
    transactionCount: sipTransactions.length,
  };

  const upcomingDates =
    sip.status === 'ACTIVE'
      ? computeUpcomingSipDates(sip.startDate, sip.frequency, sip.endDate, 6)
      : [];

  return {
    sip: formatSipPlan(sip, stats),
    upcomingDates,
    transactions: sipTransactions.map((tx) => ({
      id: tx.id,
      investmentId: tx.investmentId,
      transactionType: tx.transactionType,
      amount: roundCurrency(Number(tx.amount)),
      units: roundUnits(Number(tx.units)),
      pricePerUnit: Number(tx.pricePerUnit),
      transactionDate: tx.transactionDate,
      createdAt: tx.createdAt,
    })),
    reminders: sip.reminders,
  };
}

async function updateSipPlan(
  advisorId,
  sipId,
  { installmentAmount, frequency, startDate, endDate, status }
) {
  const existing = await prisma.sIPPlan.findFirst({
    where: {
      id: sipId,
      client: { advisorId },
    },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError('SIP plan not found.', 404);
  }

  const updated = await prisma.sIPPlan.update({
    where: { id: sipId },
    data: {
      installmentAmount,
      frequency,
      startDate,
      endDate,
      status,
    },
    include: {
      client: { select: { id: true, name: true, email: true } },
      investment: {
        include: {
          asset: { select: { category: true, assetType: true } },
        },
      },
    },
  });

  if (updated.status === 'ACTIVE') {
    await generateUpcomingSipReminders({ advisorId });
  }

  const sipTransactions = await prisma.transaction.findMany({
    where: { investmentId: updated.investmentId, transactionType: 'SIP' },
    select: { amount: true },
  });

  const stats = {
    totalContributions: sipTransactions.reduce((sum, tx) => sum + Number(tx.amount), 0),
    transactionCount: sipTransactions.length,
  };

  return formatSipPlan(updated, stats);
}

async function updateSipStatus(advisorId, sipId, status) {
  const existing = await prisma.sIPPlan.findFirst({
    where: {
      id: sipId,
      client: { advisorId },
    },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError('SIP plan not found.', 404);
  }

  const updated = await prisma.sIPPlan.update({
    where: { id: sipId },
    data: { status },
    include: {
      client: { select: { id: true, name: true, email: true } },
      investment: {
        include: {
          asset: { select: { category: true, assetType: true } },
        },
      },
    },
  });

  if (updated.status === 'ACTIVE') {
    await generateUpcomingSipReminders({ advisorId });
  }

  const sipTransactions = await prisma.transaction.findMany({
    where: { investmentId: updated.investmentId, transactionType: 'SIP' },
    select: { amount: true },
  });

  const stats = {
    totalContributions: sipTransactions.reduce((sum, tx) => sum + Number(tx.amount), 0),
    transactionCount: sipTransactions.length,
  };

  return formatSipPlan(updated, stats);
}

async function deleteSipPlan(advisorId, sipId) {
  const existing = await prisma.sIPPlan.findFirst({
    where: {
      id: sipId,
      client: { advisorId },
    },
    include: {
      investment: {
        select: { investmentName: true },
      },
    },
  });

  if (!existing) {
    throw new AppError('SIP plan not found.', 404);
  }

  await prisma.sIPPlan.delete({
    where: { id: sipId },
  });

  return {
    deletedId: existing.id,
    investmentName: existing.investment.investmentName,
  };
}

module.exports = {
  getSipOverviewAndPlans,
  createSipPlan,
  getSipDetails,
  updateSipPlan,
  updateSipStatus,
  deleteSipPlan,
};
