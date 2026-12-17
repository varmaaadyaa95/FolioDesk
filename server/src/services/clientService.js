const { prisma } = require('../config/db');
const AppError = require('../utils/AppError');
const {
  calculateInvestmentMetrics,
  roundCurrency,
  roundUnits,
} = require('../utils/portfolioMath');

function formatClientSummary(client) {
  return {
    id: client.id,
    advisorId: client.advisorId,
    name: client.name,
    email: client.email,
    phone: client.phone,
    dateOfBirth: client.dateOfBirth,
    createdAt: client.createdAt,
    updatedAt: client.updatedAt,
    investmentCount: client._count?.investments ?? 0,
    activeSipCount: Array.isArray(client.sipPlans) ? client.sipPlans.length : 0,
  };
}

async function listClients(advisorId, search = '') {
  const trimmedSearch = typeof search === 'string' ? search.trim() : '';

  const where = {
    advisorId,
    ...(trimmedSearch
      ? {
          OR: [
            { name: { contains: trimmedSearch, mode: 'insensitive' } },
            { email: { contains: trimmedSearch, mode: 'insensitive' } },
            { phone: { contains: trimmedSearch, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const clients = await prisma.client.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      _count: {
        select: { investments: true },
      },
      sipPlans: {
        where: { status: 'ACTIVE' },
        select: { id: true },
      },
    },
  });

  return clients.map(formatClientSummary);
}

async function createClient(advisorId, { name, email, phone, dateOfBirth }) {
  const existing = await prisma.client.findUnique({
    where: {
      advisorId_email: {
        advisorId,
        email,
      },
    },
    select: { id: true },
  });

  if (existing) {
    throw new AppError('You already have a client registered with this email.', 409, {
      email: 'A client with this email already exists.',
    });
  }

  const client = await prisma.client.create({
    data: {
      advisorId,
      name,
      email,
      phone,
      dateOfBirth,
    },
    include: {
      _count: {
        select: { investments: true },
      },
      sipPlans: {
        where: { status: 'ACTIVE' },
        select: { id: true },
      },
    },
  });

  return formatClientSummary(client);
}

async function getClientDetails(advisorId, clientId) {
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
            orderBy: { transactionDate: 'desc' },
          },
        },
      },
      sipPlans: {
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!client) {
    throw new AppError('Client not found.', 404);
  }

  let totalInvestedAmount = 0;
  let currentPortfolioValue = 0;
  const investmentHistory = [];

  const investments = client.investments.map((inv) => {
    for (const tx of inv.transactions) {
      investmentHistory.push({
        id: tx.id,
        investmentId: inv.id,
        investmentName: inv.investmentName,
        assetName: inv.asset.name,
        assetCategory: inv.asset.category,
        transactionType: tx.transactionType,
        amount: roundCurrency(Number(tx.amount)),
        units: roundUnits(Number(tx.units)),
        pricePerUnit: Number(tx.pricePerUnit),
        transactionDate: tx.transactionDate,
      });
    }

    const latestAssetPrice =
      inv.asset.prices[0]?.price !== undefined ? Number(inv.asset.prices[0].price) : null;
    const metrics = calculateInvestmentMetrics(inv.transactions, latestAssetPrice);

    totalInvestedAmount += metrics.totalInvestedAmount;
    currentPortfolioValue += metrics.currentValue;

    return {
      id: inv.id,
      investmentName: inv.investmentName,
      folioNumber: inv.folioNumber,
      asset: {
        id: inv.asset.id,
        name: inv.asset.name,
        category: inv.asset.category,
        assetType: inv.asset.assetType,
      },
      netUnits: metrics.totalUnits,
      investedAmount: metrics.totalInvestedAmount,
      currentPrice: metrics.currentPrice,
      currentValue: metrics.currentValue,
      gainLoss: metrics.gainLoss,
      gainLossPercent: metrics.gainLossPercent,
      transactionCount: inv.transactions.length,
      createdAt: inv.createdAt,
    };
  });

  investmentHistory.sort(
    (a, b) => new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime()
  );

  const activeSipCount = client.sipPlans.filter((plan) => plan.status === 'ACTIVE').length;

  return {
    client: {
      id: client.id,
      advisorId: client.advisorId,
      name: client.name,
      email: client.email,
      phone: client.phone,
      dateOfBirth: client.dateOfBirth,
      createdAt: client.createdAt,
      updatedAt: client.updatedAt,
    },
    summary: {
      totalInvestments: investments.length,
      totalInvestedAmount: roundCurrency(totalInvestedAmount),
      currentPortfolioValue: roundCurrency(currentPortfolioValue),
      activeSipCount,
    },
    investments,
    investmentHistory,
  };
}

async function updateClient(advisorId, clientId, { name, email, phone, dateOfBirth }) {
  const existingClient = await prisma.client.findFirst({
    where: { id: clientId, advisorId },
    select: { id: true },
  });

  if (!existingClient) {
    throw new AppError('Client not found.', 404);
  }

  const duplicateEmail = await prisma.client.findFirst({
    where: {
      advisorId,
      email,
      NOT: { id: clientId },
    },
    select: { id: true },
  });

  if (duplicateEmail) {
    throw new AppError('Another client already uses this email address.', 409, {
      email: 'Email is already assigned to another client.',
    });
  }

  const updated = await prisma.client.update({
    where: { id: clientId },
    data: {
      name,
      email,
      phone,
      dateOfBirth,
    },
    include: {
      _count: {
        select: { investments: true },
      },
      sipPlans: {
        where: { status: 'ACTIVE' },
        select: { id: true },
      },
    },
  });

  return formatClientSummary(updated);
}

async function deleteClient(advisorId, clientId) {
  const existingClient = await prisma.client.findFirst({
    where: { id: clientId, advisorId },
    select: { id: true, name: true },
  });

  if (!existingClient) {
    throw new AppError('Client not found.', 404);
  }

  await prisma.client.delete({
    where: { id: clientId },
  });

  return {
    deletedId: existingClient.id,
    name: existingClient.name,
  };
}

module.exports = {
  listClients,
  createClient,
  getClientDetails,
  updateClient,
  deleteClient,
};
