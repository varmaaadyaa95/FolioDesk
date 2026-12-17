const { prisma } = require('../config/db');
const AppError = require('../utils/AppError');
const {
  calculateAbsoluteReturn,
  evaluateHoldingStrict,
  roundCurrency,
} = require('../utils/portfolioMath');
const { evaluatePortfolioCagr } = require('./cagr.service');
const {
  buildCashFlowsFromTransactions,
  calculateXirr,
} = require('./xirr.service');

const VALID_RANGES = ['1M', '3M', '6M', '1Y', 'ALL'];

const MONTH_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

function resolveRangeStartDate(range, referenceDate = new Date()) {
  const normalized = String(range || 'ALL').trim().toUpperCase();
  if (!VALID_RANGES.includes(normalized)) {
    throw new AppError(
      `Invalid range "${range}". Allowed values: ${VALID_RANGES.join(', ')}.`,
      400
    );
  }

  if (normalized === 'ALL') {
    return { range: 'ALL', startDate: null };
  }

  const start = new Date(
    Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate()
    )
  );

  if (normalized === '1M') {
    start.setUTCMonth(start.getUTCMonth() - 1);
  } else if (normalized === '3M') {
    start.setUTCMonth(start.getUTCMonth() - 3);
  } else if (normalized === '6M') {
    start.setUTCMonth(start.getUTCMonth() - 6);
  } else if (normalized === '1Y') {
    start.setUTCFullYear(start.getUTCFullYear() - 1);
  }

  return { range: normalized, startDate: start };
}

function buildCategoryPerformance(category, label, holdings, valuationDate) {
  const categoryHoldings = holdings.filter((h) => h.category === category);
  const categoryTx = categoryHoldings.flatMap((h) => h.transactions || []);
  const missingPrice = categoryHoldings.some((h) => !h.priceAvailable || h.currentValue === null);

  const netInvestedAmount = roundCurrency(
    categoryHoldings.reduce((sum, h) => sum + h.netInvestedAmount, 0)
  );

  const currentValue = missingPrice
    ? null
    : roundCurrency(categoryHoldings.reduce((sum, h) => sum + Number(h.currentValue || 0), 0));

  const gainLoss =
    currentValue !== null ? roundCurrency(currentValue - netInvestedAmount) : null;

  const absoluteReturn = calculateAbsoluteReturn(currentValue, netInvestedAmount);

  let xirr = {
    calculable: false,
    percentage: null,
    error: missingPrice ? `Missing latest price for ${label} holding.` : null,
  };

  if (!missingPrice && categoryTx.length > 0 && currentValue !== null) {
    const cf = buildCashFlowsFromTransactions(categoryTx, currentValue, valuationDate);
    if (cf.valid) {
      const solved = calculateXirr(cf.cashFlows);
      xirr = {
        calculable: solved.calculable,
        percentage: solved.xirrPercent,
        error: solved.error,
      };
    } else {
      xirr = { calculable: false, percentage: null, error: cf.error };
    }
  }

  return {
    category,
    label,
    holdingCount: categoryHoldings.length,
    netInvestedAmount,
    currentValue,
    gainLoss,
    absoluteReturnPercent: absoluteReturn.calculable ? absoluteReturn.percentage : null,
    xirr,
    valuationComplete: !missingPrice,
  };
}

async function getPortfolioAnalytics(
  advisorId,
  { clientId = null, range = 'ALL', valuationDate = new Date() } = {}
) {
  const { range: resolvedRange, startDate } = resolveRangeStartDate(range, valuationDate);

  if (clientId) {
    const clientExists = await prisma.client.findFirst({
      where: { id: clientId, advisorId },
      select: { id: true, name: true, email: true },
    });
    if (!clientExists) {
      throw new AppError('Client not found.', 404);
    }
  }

  const [investments, snapshots] = await Promise.all([
    prisma.investment.findMany({
      where: {
        client: {
          advisorId,
          ...(clientId ? { id: clientId } : {}),
        },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        client: { select: { id: true, name: true } },
        asset: {
          include: {
            prices: {
              orderBy: { priceDate: 'desc' },
              take: 1,
            },
          },
        },
        transactions: {
          orderBy: { transactionDate: 'asc' },
        },
      },
    }),
    prisma.portfolioSnapshot.findMany({
      where: {
        client: {
          advisorId,
          ...(clientId ? { id: clientId } : {}),
        },
        ...(startDate ? { snapshotDate: { gte: startDate } } : {}),
      },
      orderBy: { snapshotDate: 'asc' },
      include: {
        client: { select: { id: true, name: true } },
      },
    }),
  ]);

  const missingPriceHoldings = [];
  let valuationComplete = true;
  let netInvestedAmount = 0;
  let grossInvestedAmount = 0;
  let totalRedeemedAmount = 0;
  let currentPortfolioValueSum = 0;

  const allTransactions = [];

  const evaluatedHoldings = investments.map((inv) => {
    const evaluated = evaluateHoldingStrict(inv);
    for (const tx of evaluated.transactions) {
      allTransactions.push(tx);
    }

    netInvestedAmount += evaluated.netInvestedAmount;
    grossInvestedAmount += evaluated.grossInvestedAmount;
    totalRedeemedAmount += evaluated.totalRedeemedAmount;

    if (!evaluated.priceAvailable || evaluated.currentValue === null) {
      valuationComplete = false;
      missingPriceHoldings.push({
        investmentId: evaluated.id,
        investmentName: evaluated.investmentName,
        assetName: evaluated.assetName,
      });
    } else {
      currentPortfolioValueSum += evaluated.currentValue;
    }

    return evaluated;
  });

  netInvestedAmount = roundCurrency(netInvestedAmount);
  grossInvestedAmount = roundCurrency(grossInvestedAmount);
  totalRedeemedAmount = roundCurrency(totalRedeemedAmount);
  const currentPortfolioValue = valuationComplete
    ? roundCurrency(currentPortfolioValueSum)
    : null;
  const unrealizedGainLoss =
    currentPortfolioValue !== null
      ? roundCurrency(currentPortfolioValue - netInvestedAmount)
      : null;

  const absoluteReturn = calculateAbsoluteReturn(currentPortfolioValue, netInvestedAmount);
  const cagr = valuationComplete
    ? evaluatePortfolioCagr(allTransactions, currentPortfolioValue, valuationDate)
    : {
        applicable: false,
        cagrPercent: null,
        years: null,
        reason: 'Missing latest asset price for one or more active holdings.',
      };

  let xirr = {
    calculable: false,
    percentage: null,
    error: 'Cannot calculate XIRR because one or more active holdings are missing a latest asset price.',
    warning: null,
  };
  if (valuationComplete) {
    const cf = buildCashFlowsFromTransactions(allTransactions, currentPortfolioValue, valuationDate);
    if (cf.valid) {
      const solved = calculateXirr(cf.cashFlows);
      xirr = {
        calculable: solved.calculable,
        percentage: solved.xirrPercent,
        error: solved.error,
        warning: solved.warning || null,
      };
    } else {
      xirr = {
        calculable: false,
        percentage: null,
        error: cf.error,
        warning: null,
      };
    }
  }

  // 1. Portfolio value over time from ACTUAL PortfolioSnapshot rows (no fabrication)
  const snapshotMap = new Map();
  for (const snap of snapshots) {
    const dateKey = snap.snapshotDate.toISOString().slice(0, 10);
    const existing = snapshotMap.get(dateKey) || {
      date: dateKey,
      portfolioValue: 0,
      snapshotClientsCount: 0,
      valuationType: 'ACTUAL_SNAPSHOT',
    };
    existing.portfolioValue = roundCurrency(
      existing.portfolioValue + Number(snap.portfolioValue)
    );
    existing.snapshotClientsCount += 1;
    snapshotMap.set(dateKey, existing);
  }
  const portfolioValueOverTime = Array.from(snapshotMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  // 2. Investment contributions over time & 4. Monthly investment history
  allTransactions.sort(
    (a, b) => new Date(a.transactionDate).getTime() - new Date(b.transactionDate).getTime()
  );

  let cumulativeNetContributions = 0;
  const dailyContribMap = new Map();
  const monthlyMap = new Map();

  for (const tx of allTransactions) {
    const txDate = new Date(tx.transactionDate);
    const dateKey = txDate.toISOString().slice(0, 10);
    const amount = Number(tx.amount);
    const isRedemption = tx.transactionType === 'REDEMPTION';

    cumulativeNetContributions = roundCurrency(
      cumulativeNetContributions + (isRedemption ? -amount : amount)
    );

    if (startDate && txDate < startDate) {
      continue;
    }

    const daily = dailyContribMap.get(dateKey) || {
      date: dateKey,
      contributions: 0,
      redemptions: 0,
      cumulativeNetInvested: cumulativeNetContributions,
    };
    if (isRedemption) {
      daily.redemptions = roundCurrency(daily.redemptions + amount);
    } else {
      daily.contributions = roundCurrency(daily.contributions + amount);
    }
    daily.cumulativeNetInvested = cumulativeNetContributions;
    dailyContribMap.set(dateKey, daily);

    const monthKey = dateKey.slice(0, 7);
    const monthEntry = monthlyMap.get(monthKey) || {
      month: monthKey,
      label: MONTH_FORMATTER.format(
        new Date(Date.UTC(txDate.getUTCFullYear(), txDate.getUTCMonth(), 1))
      ),
      purchases: 0,
      sips: 0,
      redemptions: 0,
      totalInvested: 0,
      netInflow: 0,
      transactionCount: 0,
    };
    if (tx.transactionType === 'PURCHASE') {
      monthEntry.purchases = roundCurrency(monthEntry.purchases + amount);
      monthEntry.totalInvested = roundCurrency(monthEntry.totalInvested + amount);
      monthEntry.netInflow = roundCurrency(monthEntry.netInflow + amount);
    } else if (tx.transactionType === 'SIP') {
      monthEntry.sips = roundCurrency(monthEntry.sips + amount);
      monthEntry.totalInvested = roundCurrency(monthEntry.totalInvested + amount);
      monthEntry.netInflow = roundCurrency(monthEntry.netInflow + amount);
    } else {
      monthEntry.redemptions = roundCurrency(monthEntry.redemptions + amount);
      monthEntry.netInflow = roundCurrency(monthEntry.netInflow - amount);
    }
    monthEntry.transactionCount += 1;
    monthlyMap.set(monthKey, monthEntry);
  }

  const contributionsOverTime = Array.from(dailyContribMap.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );
  const monthlyInvestmentHistory = Array.from(monthlyMap.values()).sort((a, b) =>
    a.month.localeCompare(b.month)
  );

  // 3. Equity vs Debt performance
  const equityVsDebtPerformance = [
    buildCategoryPerformance('EQUITY', 'Equity', evaluatedHoldings, valuationDate),
    buildCategoryPerformance('DEBT', 'Debt', evaluatedHoldings, valuationDate),
  ];

  // 5. Current value vs net invested amount (per holding + aggregate)
  const currentValueVsNetInvested = evaluatedHoldings
    .filter((h) => h.netInvestedAmount > 0 || (h.currentValue ?? 0) > 0)
    .map((h) => ({
      investmentId: h.id,
      investmentName: h.investmentName,
      clientName: h.clientName,
      category: h.category,
      netInvestedAmount: h.netInvestedAmount,
      currentValue: h.currentValue,
      gainLoss: h.gainLoss,
    }))
    .sort((a, b) => (b.currentValue ?? 0) - (a.currentValue ?? 0));

  // Clear honesty / data availability notes
  const dataQualityNotes = [];
  if (portfolioValueOverTime.length === 0) {
    dataQualityNotes.push(
      'No recorded portfolio snapshots exist for the selected client and timeframe. Historical values are not fabricated.'
    );
  } else {
    dataQualityNotes.push(
      `Portfolio value trend plots ${portfolioValueOverTime.length} actual recorded snapshot date(s) from PostgreSQL without interpolating missing dates.`
    );
  }
  if (!valuationComplete) {
    dataQualityNotes.push(
      `Latest asset price data is unavailable for: ${missingPriceHoldings.map((h) => h.investmentName).join(', ')}. Valuation uses only holdings with available price data.`
    );
  }

  return {
    timeframe: {
      range: resolvedRange,
      startDate: startDate ? startDate.toISOString().slice(0, 10) : null,
      endDate: valuationDate.toISOString().slice(0, 10),
    },
    summary: {
      valuationDate: valuationDate.toISOString(),
      valuationComplete,
      missingPriceHoldings,
      netInvestedAmount,
      grossInvestedAmount,
      totalRedeemedAmount,
      currentPortfolioValue,
      unrealizedGainLoss,
      absoluteReturn: {
        calculable: absoluteReturn.calculable,
        percentage: absoluteReturn.percentage,
        error: absoluteReturn.error,
      },
      cagr: {
        applicable: cagr.applicable,
        percentage: cagr.cagrPercent,
        years: cagr.years,
        reason: cagr.reason,
      },
      xirr,
    },
    portfolioValueOverTime,
    contributionsOverTime,
    equityVsDebtPerformance,
    monthlyInvestmentHistory,
    currentValueVsNetInvested,
    dataQualityNotes,
  };
}

module.exports = {
  VALID_RANGES,
  resolveRangeStartDate,
  getPortfolioAnalytics,
};
