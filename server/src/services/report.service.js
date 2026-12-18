const { buildPdfBuffer, formatDate, formatInr } = require('../reports/clientStatement');
const { prisma } = require('../config/db');
const AppError = require('../utils/AppError');
const { evaluateClientPortfolio } = require('./portfolio.service');
const { resolveRangeStartDate } = require('./analytics.service');

function parseReportPeriod({ range = 'ALL', startDate = null, endDate = null, valuationDate = new Date() }) {
  if (startDate || endDate) {
    if (!startDate || !endDate) {
      throw new AppError('Both startDate and endDate are required for a custom reporting period.', 400);
    }
    const start = new Date(`${String(startDate).slice(0, 10)}T00:00:00.000Z`);
    const end = new Date(`${String(endDate).slice(0, 10)}T23:59:59.999Z`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
      throw new AppError('Invalid custom reporting period dates.', 400);
    }
    return {
      label: `${formatDate(start)} to ${formatDate(end)}`,
      range: 'CUSTOM',
      startDate: start,
      endDate: end,
    };
  }

  const resolved = resolveRangeStartDate(range, valuationDate);
  const endUtc = new Date(
    Date.UTC(
      valuationDate.getUTCFullYear(),
      valuationDate.getUTCMonth(),
      valuationDate.getUTCDate(),
      23,
      59,
      59,
      999
    )
  );

  const labelMap = {
    '1M': 'Last 1 Month',
    '3M': 'Last 3 Months',
    '6M': 'Last 6 Months',
    '1Y': 'Last 1 Year',
    ALL: 'All Time',
  };

  return {
    label: resolved.startDate
      ? `${labelMap[resolved.range]} (${formatDate(resolved.startDate)} to ${formatDate(endUtc)})`
      : 'All Time',
    range: resolved.range,
    startDate: resolved.startDate,
    endDate: endUtc,
  };
}

async function generateClientPdfReport(
  advisorId,
  clientId,
  { range = 'ALL', startDate = null, endDate = null, valuationDate = new Date() } = {}
) {
  const [advisor, client] = await Promise.all([
    prisma.user.findUnique({
      where: { id: advisorId },
      select: { id: true, name: true, email: true },
    }),
    prisma.client.findFirst({
      where: { id: clientId, advisorId },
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
    }),
  ]);

  if (!client || !advisor) {
    throw new AppError('Client not found.', 404);
  }

  const period = parseReportPeriod({ range, startDate, endDate, valuationDate });
  const performance = evaluateClientPortfolio(client, valuationDate);

  const allTransactions = [];
  for (const inv of client.investments) {
    for (const tx of inv.transactions) {
      const txDate = new Date(tx.transactionDate);
      if (period.startDate && txDate < period.startDate) continue;
      if (period.endDate && txDate > period.endDate) continue;

      allTransactions.push({
        id: tx.id,
        investmentName: inv.investmentName,
        transactionType: tx.transactionType,
        amount: Number(tx.amount),
        units: Number(tx.units),
        pricePerUnit: Number(tx.pricePerUnit),
        transactionDate: tx.transactionDate,
      });
    }
  }

  allTransactions.sort(
    (a, b) => new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime()
  );

  const generatedAt = new Date();
  const pdfBuffer = await buildPdfBuffer({
    advisor,
    client,
    performance,
    period,
    filteredTransactions: allTransactions,
    generatedAt,
  });

  const safeSlug = client.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const dateStamp = generatedAt.toISOString().slice(0, 10);
  const filename = `portfolio-report-${safeSlug || `client-${client.id}`}-${dateStamp}.pdf`;

  return {
    filename,
    pdfBuffer,
    meta: {
      clientName: client.name,
      periodLabel: period.label,
      generatedAt: generatedAt.toISOString(),
      transactionCount: allTransactions.length,
    },
  };
}

module.exports = {
  generateClientPdfReport,
  formatInr,
};
