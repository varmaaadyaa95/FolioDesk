const { prisma } = require('../config/db');
const {
  calculateInvestmentMetrics,
  roundCurrency,
  roundPercent,
} = require('../utils/portfolioMath');
const { computeNextSipDueDate } = require('../utils/sipSchedule');

async function getDashboardOverview(advisorId) {
  const [clients, snapshots, activeSips] = await Promise.all([
    prisma.client.findMany({
      where: { advisorId },
      orderBy: { createdAt: 'desc' },
      include: {
        investments: {
          include: {
            asset: {
              include: {
                prices: {
                  orderBy: { priceDate: 'desc' },
                  take: 1,
                },
              },
            },
            transactions: {
              orderBy: { transactionDate: 'desc' },
            },
          },
        },
        sipPlans: {
          where: { status: 'ACTIVE' },
          select: { id: true },
        },
      },
    }),
    prisma.portfolioSnapshot.findMany({
      where: {
        client: { advisorId },
      },
      orderBy: { snapshotDate: 'asc' },
    }),
    prisma.sIPPlan.findMany({
      where: {
        status: 'ACTIVE',
        client: { advisorId },
      },
      include: {
        client: {
          select: { id: true, name: true },
        },
        investment: {
          include: {
            asset: {
              select: { category: true, assetType: true },
            },
          },
        },
      },
    }),
  ]);

  let totalInvestedAmount = 0;
  let currentPortfolioValue = 0;
  let equityValue = 0;
  let debtValue = 0;
  let estimatedAnnualTrailRevenue = 0;

  const distributionMap = new Map();
  const allTransactions = [];

  for (const client of clients) {
    for (const inv of client.investments) {
      for (const tx of inv.transactions) {
        allTransactions.push({
          id: tx.id,
          clientId: client.id,
          clientName: client.name,
          investmentId: inv.id,
          investmentName: inv.investmentName,
          assetName: inv.asset.name,
          assetCategory: inv.asset.category,
          transactionType: tx.transactionType,
          amount: roundCurrency(Number(tx.amount)),
          units: Number(tx.units),
          pricePerUnit: Number(tx.pricePerUnit),
          transactionDate: tx.transactionDate,
        });
      }

      const latestAssetPrice =
        inv.asset.prices[0]?.price !== undefined ? Number(inv.asset.prices[0].price) : null;
      const metrics = calculateInvestmentMetrics(inv.transactions, latestAssetPrice);

      totalInvestedAmount += metrics.totalInvestedAmount;
      currentPortfolioValue += metrics.currentValue;

      if (inv.planType === 'REGULAR') {
        estimatedAnnualTrailRevenue +=
          (metrics.currentValue * Number(inv.trailCommissionRate || 0)) / 100;
      }

      if (inv.asset.category === 'EQUITY') {
        equityValue += metrics.currentValue;
      } else {
        debtValue += metrics.currentValue;
      }

      const distKey = inv.asset.assetType;
      const existingDist = distributionMap.get(distKey) || {
        assetType: distKey,
        category: inv.asset.category,
        value: 0,
        investedAmount: 0,
        holdingCount: 0,
      };
      existingDist.value = roundCurrency(existingDist.value + metrics.currentValue);
      existingDist.investedAmount = roundCurrency(
        existingDist.investedAmount + metrics.totalInvestedAmount
      );
      existingDist.holdingCount += 1;
      distributionMap.set(distKey, existingDist);
    }
  }

  totalInvestedAmount = roundCurrency(totalInvestedAmount);
  currentPortfolioValue = roundCurrency(currentPortfolioValue);
  equityValue = roundCurrency(equityValue);
  debtValue = roundCurrency(debtValue);
  estimatedAnnualTrailRevenue = roundCurrency(estimatedAnnualTrailRevenue);
  const estimatedMonthlyTrailRevenue = roundCurrency(estimatedAnnualTrailRevenue / 12);

  const overallGainLoss = roundCurrency(currentPortfolioValue - totalInvestedAmount);
  const overallGainLossPercent =
    totalInvestedAmount > 0
      ? roundPercent((overallGainLoss / totalInvestedAmount) * 100)
      : 0;

  // Aggregate portfolio snapshots by snapshotDate across advisor's clients
  const trendMap = new Map();
  for (const snap of snapshots) {
    const dateKey = snap.snapshotDate.toISOString().slice(0, 10);
    const currentTotal = trendMap.get(dateKey) || 0;
    trendMap.set(dateKey, roundCurrency(currentTotal + Number(snap.portfolioValue)));
  }

  const portfolioTrend = Array.from(trendMap.entries())
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .map(([date, portfolioValue]) => ({
      date,
      portfolioValue,
    }));

  const totalAllocationValue = equityValue + debtValue;
  const assetAllocation = [
    {
      name: 'Equity',
      category: 'EQUITY',
      value: equityValue,
      percentage:
        totalAllocationValue > 0
          ? roundPercent((equityValue / totalAllocationValue) * 100)
          : 0,
    },
    {
      name: 'Debt',
      category: 'DEBT',
      value: debtValue,
      percentage:
        totalAllocationValue > 0
          ? roundPercent((debtValue / totalAllocationValue) * 100)
          : 0,
    },
  ];

  const investmentDistribution = Array.from(distributionMap.values()).sort(
    (a, b) => b.value - a.value
  );

  allTransactions.sort(
    (a, b) => new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime()
  );
  const recentTransactions = allTransactions.slice(0, 8);

  const upcomingSips = activeSips
    .map((sip) => {
      const schedule = computeNextSipDueDate(sip.startDate, sip.frequency, sip.endDate);
      if (!schedule) return null;
      return {
        id: sip.id,
        clientId: sip.client.id,
        clientName: sip.client.name,
        investmentId: sip.investmentId,
        investmentName: sip.investment.investmentName,
        assetCategory: sip.investment.asset.category,
        installmentAmount: roundCurrency(Number(sip.installmentAmount)),
        frequency: sip.frequency,
        nextDueDate: schedule.nextDueDate,
        daysUntilDue: schedule.daysUntilDue,
        status: sip.status,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.daysUntilDue - b.daysUntilDue)
    .slice(0, 6);

  const recentClients = clients.slice(0, 5).map((client) => ({
    id: client.id,
    name: client.name,
    email: client.email,
    phone: client.phone,
    investmentCount: client.investments.length,
    activeSipCount: client.sipPlans.length,
    createdAt: client.createdAt,
  }));

  return {
    summary: {
      totalClients: clients.length,
      totalInvestedAmount,
      currentPortfolioValue,
      overallGainLoss,
      overallGainLossPercent,
      estimatedAnnualTrailRevenue,
      estimatedMonthlyTrailRevenue,
    },
    portfolioTrend,
    assetAllocation,
    investmentDistribution,
    recentTransactions,
    upcomingSips,
    recentClients,
  };
}

module.exports = {
  getDashboardOverview,
};
