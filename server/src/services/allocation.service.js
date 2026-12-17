const { prisma } = require('../config/db');
const AppError = require('../utils/AppError');
const {
  evaluateHoldingStrict,
  roundCurrency,
  roundPercent,
} = require('../utils/portfolioMath');

function calculateAllocation(holdings = [], valuationComplete = true) {
  if (!valuationComplete) {
    return {
      valuationComplete: false,
      totalEquityValue: null,
      totalDebtValue: null,
      totalPortfolioValue: null,
      equityPercentage: null,
      debtPercentage: null,
      byCategory: [],
      byAssetType: [],
      holdings: [],
    };
  }

  let equityValue = 0;
  let debtValue = 0;
  const assetTypeMap = new Map();

  for (const holding of holdings) {
    const value = Number(holding.currentValue || 0);
    if (holding.category === 'EQUITY') {
      equityValue += value;
    } else {
      debtValue += value;
    }

    const typeKey = holding.assetType || 'Other';
    const current = assetTypeMap.get(typeKey) || {
      assetType: typeKey,
      category: holding.category,
      value: 0,
      holdingCount: 0,
    };
    current.value = roundCurrency(current.value + value);
    current.holdingCount += 1;
    assetTypeMap.set(typeKey, current);
  }

  equityValue = roundCurrency(equityValue);
  debtValue = roundCurrency(debtValue);
  const totalPortfolioValue = roundCurrency(equityValue + debtValue);

  let equityPercentage = 0;
  let debtPercentage = 0;

  if (totalPortfolioValue > 0) {
    if (equityValue > 0 && debtValue > 0) {
      equityPercentage = roundPercent((equityValue / totalPortfolioValue) * 100);
      debtPercentage = roundPercent(100 - equityPercentage);
    } else if (equityValue > 0) {
      equityPercentage = 100;
      debtPercentage = 0;
    } else if (debtValue > 0) {
      equityPercentage = 0;
      debtPercentage = 100;
    }
  }

  const byCategory = [
    {
      category: 'EQUITY',
      label: 'Equity',
      value: equityValue,
      percentage: equityPercentage,
    },
    {
      category: 'DEBT',
      label: 'Debt',
      value: debtValue,
      percentage: debtPercentage,
    },
  ];

  const byAssetType = Array.from(assetTypeMap.values())
    .map((item) => ({
      ...item,
      percentage:
        totalPortfolioValue > 0 ? roundPercent((item.value / totalPortfolioValue) * 100) : 0,
    }))
    .sort((a, b) => b.value - a.value);

  const enrichedHoldings = holdings
    .map((holding) => {
      const value = roundCurrency(Number(holding.currentValue || 0));
      return {
        id: holding.id,
        clientId: holding.clientId ?? null,
        clientName: holding.clientName ?? null,
        investmentName: holding.investmentName,
        folioNumber: holding.folioNumber || null,
        category: holding.category,
        assetType: holding.assetType,
        netUnits: holding.netUnits,
        latestPrice: holding.latestPrice,
        netInvestedAmount: holding.netInvestedAmount,
        currentValue: value,
        allocationPercentage:
          totalPortfolioValue > 0 ? roundPercent((value / totalPortfolioValue) * 100) : 0,
      };
    })
    .sort((a, b) => b.currentValue - a.currentValue);

  return {
    valuationComplete: true,
    totalEquityValue: equityValue,
    totalDebtValue: debtValue,
    totalPortfolioValue,
    equityPercentage,
    debtPercentage,
    byCategory,
    byAssetType,
    holdings: enrichedHoldings,
  };
}

async function getClientAllocation(advisorId, clientId) {
  const client = await prisma.client.findFirst({
    where: {
      id: clientId,
      advisorId,
    },
    include: {
      investments: {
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
      },
    },
  });

  if (!client) {
    throw new AppError('Client not found.', 404);
  }

  const missingPriceHoldings = [];
  let valuationComplete = true;

  const evaluatedHoldings = client.investments.map((inv) => {
    const evaluated = evaluateHoldingStrict(inv);
    if (!evaluated.priceAvailable || evaluated.currentValue === null) {
      valuationComplete = false;
      missingPriceHoldings.push({
        investmentId: evaluated.id,
        investmentName: evaluated.investmentName,
        assetId: evaluated.assetId,
        assetName: evaluated.assetName,
      });
    }
    return evaluated;
  });

  const allocation = calculateAllocation(evaluatedHoldings, valuationComplete);

  return {
    client: {
      id: client.id,
      name: client.name,
      email: client.email,
    },
    valuationDate: new Date().toISOString(),
    missingPriceHoldings,
    ...allocation,
  };
}

async function getAdvisorAllocation(advisorId, { clientId = null } = {}) {
  if (clientId) {
    return getClientAllocation(advisorId, clientId);
  }

  const investments = await prisma.investment.findMany({
    where: {
      client: { advisorId },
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
  });

  const missingPriceHoldings = [];
  let valuationComplete = true;

  const evaluatedHoldings = investments.map((inv) => {
    const evaluated = evaluateHoldingStrict(inv);
    if (!evaluated.priceAvailable || evaluated.currentValue === null) {
      valuationComplete = false;
      missingPriceHoldings.push({
        investmentId: evaluated.id,
        investmentName: evaluated.investmentName,
        assetId: evaluated.assetId,
        assetName: evaluated.assetName,
      });
    }
    return evaluated;
  });

  const allocation = calculateAllocation(evaluatedHoldings, valuationComplete);

  return {
    client: null,
    valuationDate: new Date().toISOString(),
    missingPriceHoldings,
    ...allocation,
  };
}

module.exports = {
  calculateAllocation,
  getClientAllocation,
  getAdvisorAllocation,
};
