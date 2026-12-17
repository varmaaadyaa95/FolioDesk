const { prisma } = require('../config/db');
const AppError = require('../utils/AppError');
const {
  calculateInvestmentMetrics,
  roundCurrency,
  roundUnits,
} = require('../utils/portfolioMath');

async function resolveOrCreateAsset(tx, { assetName, category, assetType }) {
  const existingByName = await tx.asset.findUnique({
    where: { name: assetName },
  });

  if (existingByName) {
    if (
      existingByName.category === category &&
      existingByName.assetType.toLowerCase() === assetType.toLowerCase()
    ) {
      return existingByName;
    }

    const disambiguatedName = `${assetName} (${category} - ${assetType})`;
    return tx.asset.upsert({
      where: { name: disambiguatedName },
      update: {},
      create: {
        name: disambiguatedName,
        category,
        assetType,
      },
    });
  }

  return tx.asset.create({
    data: {
      name: assetName,
      category,
      assetType,
    },
  });
}

function formatInvestmentRecord(inv) {
  const latestAssetPrice =
    inv.asset.prices?.[0]?.price !== undefined ? Number(inv.asset.prices[0].price) : null;
  const metrics = calculateInvestmentMetrics(inv.transactions || [], latestAssetPrice);
  const planType = inv.planType === 'REGULAR' ? 'REGULAR' : 'DIRECT';
  const trailCommissionRate =
    planType === 'REGULAR' ? Number(inv.trailCommissionRate || 0) : 0;
  const estimatedAnnualTrailCommission =
    planType === 'REGULAR'
      ? roundCurrency((metrics.currentValue * trailCommissionRate) / 100)
      : 0;

  return {
    id: inv.id,
    clientId: inv.clientId,
    clientName: inv.client.name,
    assetId: inv.assetId,
    investmentName: inv.investmentName,
    folioNumber: inv.folioNumber,
    planType,
    trailCommissionRate,
    estimatedAnnualTrailCommission,
    category: inv.asset.category,
    assetType: inv.asset.assetType,
    assetName: inv.asset.name,
    totalInvestedAmount: metrics.totalInvestedAmount,
    totalUnits: metrics.totalUnits,
    currentPrice: metrics.currentPrice,
    currentValue: metrics.currentValue,
    gainLoss: metrics.gainLoss,
    gainLossPercent: metrics.gainLossPercent,
    transactionCount: inv.transactions ? inv.transactions.length : 0,
    createdAt: inv.createdAt,
    updatedAt: inv.updatedAt,
  };
}

function formatTransactionRecord(tx) {
  return {
    id: tx.id,
    investmentId: tx.investmentId,
    investmentName: tx.investment.investmentName,
    folioNumber: tx.investment.folioNumber,
    clientId: tx.investment.client.id,
    clientName: tx.investment.client.name,
    assetName: tx.investment.asset.name,
    category: tx.investment.asset.category,
    assetType: tx.investment.asset.assetType,
    transactionType: tx.transactionType,
    amount: roundCurrency(Number(tx.amount)),
    units: roundUnits(Number(tx.units)),
    pricePerUnit: Number(tx.pricePerUnit),
    transactionDate: tx.transactionDate,
    createdAt: tx.createdAt,
  };
}

async function createInvestment(
  advisorId,
  { clientId, investmentName, category, assetType, folioNumber, planType = 'DIRECT', trailCommissionRate = 0 }
) {
  const normalizedPlanType = planType === 'REGULAR' ? 'REGULAR' : 'DIRECT';
  const normalizedRate = normalizedPlanType === 'REGULAR' ? Number(trailCommissionRate || 0) : 0;

  return prisma.$transaction(async (tx) => {
    const client = await tx.client.findFirst({
      where: { id: clientId, advisorId },
      select: { id: true, name: true },
    });

    if (!client) {
      throw new AppError('Client not found.', 404);
    }

    const asset = await resolveOrCreateAsset(tx, {
      assetName: investmentName,
      category,
      assetType,
    });

    const investment = await tx.investment.create({
      data: {
        clientId: client.id,
        assetId: asset.id,
        investmentName,
        folioNumber,
        planType: normalizedPlanType,
        trailCommissionRate: normalizedRate,
      },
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
        transactions: true,
      },
    });

    return formatInvestmentRecord(investment);
  });
}

async function listInvestments(
  advisorId,
  { search = '', clientId = null, category = '', sortBy = 'createdAt', sortOrder = 'desc' } = {}
) {
  const trimmedSearch = typeof search === 'string' ? search.trim() : '';
  const normalizedCategory = typeof category === 'string' ? category.trim().toUpperCase() : '';

  const where = {
    client: { advisorId },
    ...(clientId ? { clientId } : {}),
    ...(normalizedCategory === 'EQUITY' || normalizedCategory === 'DEBT'
      ? { asset: { category: normalizedCategory } }
      : {}),
    ...(trimmedSearch
      ? {
          OR: [
            { investmentName: { contains: trimmedSearch, mode: 'insensitive' } },
            { folioNumber: { contains: trimmedSearch, mode: 'insensitive' } },
            { client: { name: { contains: trimmedSearch, mode: 'insensitive' } } },
            { asset: { name: { contains: trimmedSearch, mode: 'insensitive' } } },
            { asset: { assetType: { contains: trimmedSearch, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const investments = await prisma.investment.findMany({
    where,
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

  const formatted = investments.map(formatInvestmentRecord);

  const direction = String(sortOrder).toLowerCase() === 'asc' ? 1 : -1;
  formatted.sort((a, b) => {
    switch (sortBy) {
      case 'investmentName':
        return a.investmentName.localeCompare(b.investmentName) * direction;
      case 'clientName':
        return a.clientName.localeCompare(b.clientName) * direction;
      case 'totalInvested':
        return (a.totalInvestedAmount - b.totalInvestedAmount) * direction;
      case 'totalUnits':
        return (a.totalUnits - b.totalUnits) * direction;
      case 'currentValue':
        return (a.currentValue - b.currentValue) * direction;
      case 'gainLoss':
        return (a.gainLoss - b.gainLoss) * direction;
      case 'createdAt':
      default:
        return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * direction;
    }
  });

  return formatted;
}

async function getInvestmentById(advisorId, investmentId) {
  const investment = await prisma.investment.findFirst({
    where: {
      id: investmentId,
      client: { advisorId },
    },
    include: {
      client: { select: { id: true, name: true, email: true } },
      asset: {
        include: {
          prices: {
            orderBy: { priceDate: 'desc' },
            take: 5,
          },
        },
      },
      transactions: {
        orderBy: { transactionDate: 'desc' },
      },
      sipPlans: {
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!investment) {
    throw new AppError('Investment not found.', 404);
  }

  return {
    investment: formatInvestmentRecord(investment),
    transactions: investment.transactions.map((tx) => ({
      id: tx.id,
      investmentId: tx.investmentId,
      transactionType: tx.transactionType,
      amount: roundCurrency(Number(tx.amount)),
      units: roundUnits(Number(tx.units)),
      pricePerUnit: Number(tx.pricePerUnit),
      transactionDate: tx.transactionDate,
      createdAt: tx.createdAt,
    })),
    sipPlans: investment.sipPlans,
  };
}

async function updateInvestment(
  advisorId,
  investmentId,
  { investmentName, category, assetType, folioNumber, planType = 'DIRECT', trailCommissionRate = 0 }
) {
  const normalizedPlanType = planType === 'REGULAR' ? 'REGULAR' : 'DIRECT';
  const normalizedRate = normalizedPlanType === 'REGULAR' ? Number(trailCommissionRate || 0) : 0;

  return prisma.$transaction(async (tx) => {
    const existing = await tx.investment.findFirst({
      where: {
        id: investmentId,
        client: { advisorId },
      },
      include: {
        asset: true,
      },
    });

    if (!existing) {
      throw new AppError('Investment not found.', 404);
    }

    let nextAssetId = existing.assetId;
    if (
      existing.asset.category !== category ||
      existing.asset.assetType.toLowerCase() !== assetType.toLowerCase()
    ) {
      const resolvedAsset = await resolveOrCreateAsset(tx, {
        assetName: investmentName,
        category,
        assetType,
      });
      nextAssetId = resolvedAsset.id;
    }

    const updated = await tx.investment.update({
      where: { id: investmentId },
      data: {
        investmentName,
        folioNumber,
        planType: normalizedPlanType,
        trailCommissionRate: normalizedRate,
        assetId: nextAssetId,
      },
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

    return formatInvestmentRecord(updated);
  });
}

async function recordTransaction(
  advisorId,
  { clientId = null, investmentId, transactionType, transactionDate, amount, units, pricePerUnit }
) {
  return prisma.$transaction(async (tx) => {
    const investment = await tx.investment.findFirst({
      where: {
        id: investmentId,
        client: { advisorId },
      },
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

    if (!investment) {
      throw new AppError('Investment not found.', 404);
    }

    if (clientId && investment.clientId !== clientId) {
      throw new AppError('Selected investment does not belong to the selected client.', 400, {
        investmentId: 'Investment does not belong to the chosen client.',
      });
    }

    if (transactionType === 'REDEMPTION') {
      const currentMetrics = calculateInvestmentMetrics(investment.transactions);
      if (Number(units) > currentMetrics.totalUnits + 1e-6) {
        throw new AppError(
          `Redemption units (${units}) exceed available holding units (${currentMetrics.totalUnits.toFixed(4)}).`,
          400,
          {
            units: `Available units: ${currentMetrics.totalUnits.toFixed(4)}`,
          }
        );
      }
    }

    const createdTransaction = await tx.transaction.create({
      data: {
        investmentId: investment.id,
        transactionType,
        amount,
        units,
        transactionDate,
        pricePerUnit,
      },
      include: {
        investment: {
          include: {
            client: { select: { id: true, name: true } },
            asset: { select: { name: true, category: true, assetType: true } },
          },
        },
      },
    });

    const priceDateOnly = new Date(
      Date.UTC(
        transactionDate.getUTCFullYear(),
        transactionDate.getUTCMonth(),
        transactionDate.getUTCDate()
      )
    );

    await tx.assetPrice.upsert({
      where: {
        assetId_priceDate: {
          assetId: investment.assetId,
          priceDate: priceDateOnly,
        },
      },
      update: {},
      create: {
        assetId: investment.assetId,
        price: pricePerUnit,
        priceDate: priceDateOnly,
      },
    });

    const refreshedInvestment = await tx.investment.findUnique({
      where: { id: investment.id },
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

    return {
      transaction: formatTransactionRecord(createdTransaction),
      investment: formatInvestmentRecord(refreshedInvestment),
    };
  });
}

async function listTransactions(
  advisorId,
  {
    search = '',
    clientId = null,
    investmentId = null,
    transactionType = '',
    category = '',
    sortBy = 'date',
    sortOrder = 'desc',
  } = {}
) {
  const trimmedSearch = typeof search === 'string' ? search.trim() : '';
  const normalizedType = typeof transactionType === 'string' ? transactionType.trim().toUpperCase() : '';
  const normalizedCategory = typeof category === 'string' ? category.trim().toUpperCase() : '';

  const where = {
    investment: {
      client: { advisorId },
      ...(clientId ? { clientId } : {}),
      ...(normalizedCategory === 'EQUITY' || normalizedCategory === 'DEBT'
        ? { asset: { category: normalizedCategory } }
        : {}),
    },
    ...(investmentId ? { investmentId } : {}),
    ...(['PURCHASE', 'SIP', 'REDEMPTION'].includes(normalizedType)
      ? { transactionType: normalizedType }
      : {}),
    ...(trimmedSearch
      ? {
          OR: [
            { investment: { investmentName: { contains: trimmedSearch, mode: 'insensitive' } } },
            { investment: { folioNumber: { contains: trimmedSearch, mode: 'insensitive' } } },
            { investment: { client: { name: { contains: trimmedSearch, mode: 'insensitive' } } } },
            { investment: { asset: { name: { contains: trimmedSearch, mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };

  const direction = String(sortOrder).toLowerCase() === 'asc' ? 'asc' : 'desc';
  let orderBy;
  switch (sortBy) {
    case 'amount':
      orderBy = { amount: direction };
      break;
    case 'units':
      orderBy = { units: direction };
      break;
    case 'pricePerUnit':
      orderBy = { pricePerUnit: direction };
      break;
    case 'date':
    default:
      orderBy = [{ transactionDate: direction }, { id: direction }];
      break;
  }

  const transactions = await prisma.transaction.findMany({
    where,
    orderBy,
    include: {
      investment: {
        include: {
          client: { select: { id: true, name: true } },
          asset: { select: { name: true, category: true, assetType: true } },
        },
      },
    },
  });

  return transactions.map(formatTransactionRecord);
}

async function deleteInvestment(advisorId, investmentId) {
  const existing = await prisma.investment.findFirst({
    where: {
      id: investmentId,
      client: { advisorId },
    },
    select: { id: true, investmentName: true },
  });

  if (!existing) {
    throw new AppError('Investment not found.', 404);
  }

  await prisma.investment.delete({
    where: { id: investmentId },
  });

  return {
    deletedId: existing.id,
    investmentName: existing.investmentName,
  };
}

module.exports = {
  createInvestment,
  listInvestments,
  getInvestmentById,
  updateInvestment,
  deleteInvestment,
  recordTransaction,
  listTransactions,
};
