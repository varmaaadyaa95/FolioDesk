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
const { calculateAllocation } = require('./allocation.service');

function evaluateHolding(investment, valuationDate = new Date()) {
  const base = evaluateHoldingStrict(investment);
  const { transactions, currentValue, netInvestedAmount } = base;

  const absoluteReturn = calculateAbsoluteReturn(currentValue, netInvestedAmount);
  const cagr =
    currentValue !== null
      ? evaluatePortfolioCagr(transactions, currentValue, valuationDate)
      : {
        applicable: false,
        cagr: null,
        cagrPercent: null,
        years: null,
        reason: 'Missing latest asset price.',
      };

  let xirr;
  if (currentValue === null) {
    xirr = {
      calculable: false,
      xirr: null,
      xirrPercent: null,
      error: 'Missing latest asset price for this holding.',
    };
  } else {
    const cfResult = buildCashFlowsFromTransactions(transactions, currentValue, valuationDate);
    xirr = cfResult.valid
      ? calculateXirr(cfResult.cashFlows)
      : {
        calculable: false,
        xirr: null,
        xirrPercent: null,
        error: cfResult.error,
      };
  }

  return {
    id: base.id,
    clientId: base.clientId,
    clientName: base.clientName,
    investmentName: base.investmentName,
    folioNumber: base.folioNumber,
    assetId: base.assetId,
    assetName: base.assetName,
    category: base.category,
    assetType: base.assetType,
    netUnits: base.netUnits,
    netInvestedAmount: base.netInvestedAmount,
    grossInvestedAmount: base.grossInvestedAmount,
    totalRedeemedAmount: base.totalRedeemedAmount,
    latestPrice: base.latestPrice,
    latestPriceDate: base.latestPriceDate,
    priceAvailable: base.priceAvailable,
    currentValue: base.currentValue,
    gainLoss: base.gainLoss,
    absoluteReturn,
    cagr,
    xirr,
    transactionCount: base.transactionCount,
  };
}

function evaluateClientPortfolio(clientRecord, valuationDate = new Date()) {
  const investments = clientRecord.investments || [];
  const allTransactions = [];
  const missingPriceHoldings = [];

  let netInvestedAmount = 0;
  let grossInvestedAmount = 0;
  let totalRedeemedAmount = 0;
  let currentPortfolioValueSum = 0;
  let valuationComplete = true;

  const holdings = investments.map((inv) => {
    for (const tx of inv.transactions || []) {
      allTransactions.push(tx);
    }

    const evaluated = evaluateHolding(inv, valuationDate);
    netInvestedAmount += evaluated.netInvestedAmount;
    grossInvestedAmount += evaluated.grossInvestedAmount;
    totalRedeemedAmount += evaluated.totalRedeemedAmount;

    if (!evaluated.priceAvailable || evaluated.currentValue === null) {
      valuationComplete = false;
      missingPriceHoldings.push({
        investmentId: evaluated.id,
        investmentName: evaluated.investmentName,
        assetId: evaluated.assetId,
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

  let cagr;
  if (!valuationComplete) {
    cagr = {
      applicable: false,
      cagr: null,
      cagrPercent: null,
      years: null,
      reason: 'Missing latest asset price for one or more active holdings.',
    };
  } else {
    cagr = evaluatePortfolioCagr(allTransactions, currentPortfolioValue, valuationDate);
  }

  let xirr;
  if (!valuationComplete) {
    xirr = {
      calculable: false,
      xirr: null,
      xirrPercent: null,
      error: 'Cannot calculate XIRR because one or more active holdings are missing a latest asset price.',
    };
  } else {
    const cfResult = buildCashFlowsFromTransactions(
      allTransactions,
      currentPortfolioValue,
      valuationDate
    );
    xirr = cfResult.valid
      ? calculateXirr(cfResult.cashFlows)
      : {
        calculable: false,
        xirr: null,
        xirrPercent: null,
        error: cfResult.error,
      };
  }

  const allocation = calculateAllocation(holdings, valuationComplete);

  return {
    client: {
      id: clientRecord.id,
      name: clientRecord.name,
      email: clientRecord.email,
    },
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
    xirr: {
      calculable: xirr.calculable,
      percentage: xirr.xirrPercent,
      error: xirr.error,
      warning: xirr.warning || null,
    },
    allocation,
    holdings,
  };
}

async function getClientPerformance(advisorId, clientId, valuationDate = new Date()) {
  const client = await prisma.client.findFirst({
    where: {
      id: clientId,
      advisorId,
    },
    include: {
      investments: {
        orderBy: { createdAt: 'desc' },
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
            orderBy: { transactionDate: 'asc' },
          },
        },
      },
    },
  });

  if (!client) {
    throw new AppError('Client not found.', 404);
  }

  return evaluateClientPortfolio(client, valuationDate);
}

module.exports = {
  calculateAbsoluteReturn,
  evaluateHolding,
  evaluateClientPortfolio,
  getClientPerformance,
};
