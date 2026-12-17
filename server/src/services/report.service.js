const PDFDocument = require('pdfkit');
const { prisma } = require('../config/db');
const AppError = require('../utils/AppError');
const { evaluateClientPortfolio } = require('./portfolio.service');
const { resolveRangeStartDate } = require('./analytics.service');

const COLORS = {
  navy: '#0f172a',
  slateDark: '#1e293b',
  slateMuted: '#64748b',
  slateLight: '#f8fafc',
  border: '#cbd5e1',
  borderLight: '#e2e8f0',
  emerald: '#047857',
  emeraldBg: '#ecfdf5',
  rose: '#be123c',
  roseBg: '#fff1f2',
  amber: '#b45309',
  amberBg: '#fffbeb',
  white: '#ffffff',
};

const inrNumberFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

function formatInr(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return 'N/A';
  }
  const num = Number(value);
  const absFormatted = inrNumberFormatter.format(Math.abs(num));
  return num < 0 ? `-INR ${absFormatted}` : `INR ${absFormatted}`;
}

function formatDate(value) {
  if (!value) return 'N/A';
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 'N/A' : dateFormatter.format(date);
}

function formatPercent(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return 'N/A';
  }
  const num = Number(value);
  return `${num > 0 ? '+' : ''}${num.toFixed(2)}%`;
}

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

function ensureSpace(doc, neededHeight) {
  const bottomLimit = doc.page.height - doc.page.margins.bottom - 26;
  if (doc.y + neededHeight > bottomLimit) {
    doc.addPage();
    return true;
  }
  return false;
}

function drawSectionHeading(doc, title, subtitle = '') {
  ensureSpace(doc, 42);
  doc.moveDown(0.6);
  doc
    .font('Helvetica-Bold')
    .fontSize(12)
    .fillColor(COLORS.navy)
    .text(title, doc.page.margins.left);

  if (subtitle) {
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor(COLORS.slateMuted)
      .text(subtitle, doc.page.margins.left);
  }

  const lineY = doc.y + 3;
  doc
    .moveTo(doc.page.margins.left, lineY)
    .lineTo(doc.page.width - doc.page.margins.right, lineY)
    .lineWidth(0.75)
    .strokeColor(COLORS.borderLight)
    .stroke();

  doc.y = lineY + 8;
}

function drawTableHeader(doc, columns, startX) {
  const headerHeight = 22;
  const totalWidth = columns.reduce((sum, col) => sum + col.width, 0);
  const y = doc.y;

  doc.rect(startX, y, totalWidth, headerHeight).fill(COLORS.navy);

  let x = startX;
  doc.font('Helvetica-Bold').fontSize(8).fillColor(COLORS.white);
  for (const col of columns) {
    doc.text(col.label, x + 5, y + 7, {
      width: col.width - 10,
      align: col.align || 'left',
      lineBreak: false,
      ellipsis: true,
    });
    x += col.width;
  }

  doc.y = y + headerHeight;
}

function drawTableRow(doc, columns, rowValues, startX, isAlt = false) {
  const rowHeight = 20;
  const totalWidth = columns.reduce((sum, col) => sum + col.width, 0);
  const y = doc.y;

  if (isAlt) {
    doc.rect(startX, y, totalWidth, rowHeight).fill(COLORS.slateLight);
  }

  let x = startX;
  for (let i = 0; i < columns.length; i += 1) {
    const col = columns[i];
    const cell = rowValues[i];
    const text = typeof cell === 'object' && cell !== null ? cell.text : String(cell ?? '—');
    const color =
      typeof cell === 'object' && cell !== null && cell.color ? cell.color : COLORS.slateDark;
    const font =
      typeof cell === 'object' && cell !== null && cell.bold ? 'Helvetica-Bold' : 'Helvetica';

    doc.font(font).fontSize(8).fillColor(color).text(text, x + 5, y + 6, {
      width: col.width - 10,
      align: col.align || 'left',
      lineBreak: false,
      ellipsis: true,
    });
    x += col.width;
  }

  doc
    .moveTo(startX, y + rowHeight)
    .lineTo(startX + totalWidth, y + rowHeight)
    .lineWidth(0.5)
    .strokeColor(COLORS.borderLight)
    .stroke();

  doc.y = y + rowHeight;
}

function buildPdfBuffer({
  advisor,
  client,
  performance,
  period,
  filteredTransactions,
  generatedAt,
}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 42,
      bufferPages: true,
      info: {
        Title: `Portfolio Performance Report - ${client.name}`,
        Author: advisor.name,
        Subject: 'Multi-Asset Portfolio & SIP Tracker Client Statement',
      },
    });

    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const leftX = doc.page.margins.left;

    // 1. Header Banner: Application Name & Report Title
    const bannerTop = doc.y;
    doc.rect(leftX, bannerTop, pageWidth, 68).fill(COLORS.navy);

    doc
      .font('Helvetica-Bold')
      .fontSize(15)
      .fillColor(COLORS.white)
      .text('Multi-Asset Portfolio & SIP Tracker', leftX + 16, bannerTop + 14, {
        width: pageWidth - 190,
      });

    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#cbd5e1')
      .text('Client Portfolio Performance & Valuation Report', leftX + 16, bannerTop + 36, {
        width: pageWidth - 190,
      });

    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#94a3b8')
      .text(`Generated: ${formatDate(generatedAt)}`, leftX + pageWidth - 175, bannerTop + 16, {
        width: 160,
        align: 'right',
      })
      .text(`Valuation Date: ${formatDate(performance.valuationDate)}`, leftX + pageWidth - 175, bannerTop + 30, {
        width: 160,
        align: 'right',
      })
      .text(`Period: ${period.range}`, leftX + pageWidth - 175, bannerTop + 44, {
        width: 160,
        align: 'right',
      });

    doc.y = bannerTop + 80;

    // 2. Client & Advisor Information Box
    const infoBoxY = doc.y;
    doc
      .roundedRect(leftX, infoBoxY, pageWidth, 64, 6)
      .fillAndStroke(COLORS.slateLight, COLORS.borderLight);

    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor(COLORS.navy)
      .text('CLIENT INFORMATION', leftX + 12, infoBoxY + 10)
      .text('PREPARED BY', leftX + pageWidth / 2 + 10, infoBoxY + 10);

    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor(COLORS.slateDark)
      .text(`Name: ${client.name} (Client #${client.id})`, leftX + 12, infoBoxY + 24)
      .text(`Email: ${client.email}`, leftX + 12, infoBoxY + 36)
      .text(`Phone: ${client.phone}   |   DOB: ${formatDate(client.dateOfBirth)}`, leftX + 12, infoBoxY + 48);

    doc
      .text(`Advisor: ${advisor.name}`, leftX + pageWidth / 2 + 10, infoBoxY + 24)
      .text(`Advisor Email: ${advisor.email}`, leftX + pageWidth / 2 + 10, infoBoxY + 36)
      .text(`Reporting Period: ${period.label}`, leftX + pageWidth / 2 + 10, infoBoxY + 48, {
        width: pageWidth / 2 - 22,
        ellipsis: true,
      });

    doc.y = infoBoxY + 76;

    // 3. Performance Summary KPI Cards (4-8: Net Invested, Current Value, Abs Return, CAGR, XIRR)
    drawSectionHeading(
      doc,
      'Portfolio Valuation & Return Summary',
      `Evaluated as of ${formatDate(performance.valuationDate)} using actual database transactions and latest recorded asset prices.`
    );

    const kpis = [
      {
        label: 'TOTAL NET INVESTED',
        value: formatInr(performance.netInvestedAmount),
        sub: `Gross: ${formatInr(performance.grossInvestedAmount)}`,
        color: COLORS.navy,
      },
      {
        label: 'CURRENT PORTFOLIO VALUE',
        value: performance.valuationComplete
          ? formatInr(performance.currentPortfolioValue)
          : 'Incomplete',
        sub:
          performance.unrealizedGainLoss !== null
            ? `Gain/Loss: ${formatInr(performance.unrealizedGainLoss)}`
            : 'Missing asset price',
        color: COLORS.navy,
      },
      {
        label: 'ABSOLUTE RETURN',
        value: performance.absoluteReturn.calculable
          ? formatPercent(performance.absoluteReturn.percentage)
          : 'N/A',
        sub: performance.absoluteReturn.calculable
          ? '((Current - Net Invested) / Net Invested)'
          : performance.absoluteReturn.error || 'Unavailable',
        color:
          performance.absoluteReturn.calculable && performance.absoluteReturn.percentage < 0
            ? COLORS.rose
            : COLORS.emerald,
      },
      {
        label: 'XIRR (ANNUALIZED)',
        value: performance.xirr.calculable
          ? formatPercent(performance.xirr.percentage)
          : 'N/A',
        sub: performance.xirr.calculable
          ? 'Cash-flow weighted IRR'
          : performance.xirr.error || 'Not calculable',
        color:
          performance.xirr.calculable && performance.xirr.percentage < 0
            ? COLORS.rose
            : COLORS.emerald,
      },
      {
        label: 'CAGR',
        value: performance.cagr.applicable
          ? formatPercent(performance.cagr.percentage)
          : 'Not Applicable',
        sub: performance.cagr.applicable
          ? `Over ${performance.cagr.years} yrs (single lump-sum)`
          : performance.cagr.reason || 'Use XIRR for multi-date flows',
        color: performance.cagr.applicable ? COLORS.emerald : COLORS.slateMuted,
      },
      {
        label: 'TOTAL REDEEMED',
        value: formatInr(performance.totalRedeemedAmount),
        sub: `${performance.holdings.length} active/historical holding(s)`,
        color: COLORS.slateDark,
      },
    ];

    const cardCols = 3;
    const cardGap = 10;
    const cardWidth = (pageWidth - cardGap * (cardCols - 1)) / cardCols;
    const cardHeight = 54;

    for (let i = 0; i < kpis.length; i += 1) {
      const colIdx = i % cardCols;
      const rowIdx = Math.floor(i / cardCols);
      if (colIdx === 0 && rowIdx > 0) {
        doc.y += cardHeight + 8;
        ensureSpace(doc, cardHeight + 10);
      }
      const x = leftX + colIdx * (cardWidth + cardGap);
      const y = doc.y;
      const kpi = kpis[i];

      doc
        .roundedRect(x, y, cardWidth, cardHeight, 5)
        .fillAndStroke(COLORS.white, COLORS.borderLight);

      doc
        .font('Helvetica-Bold')
        .fontSize(7)
        .fillColor(COLORS.slateMuted)
        .text(kpi.label, x + 9, y + 8, { width: cardWidth - 18, lineBreak: false });

      doc
        .font('Helvetica-Bold')
        .fontSize(11)
        .fillColor(kpi.color)
        .text(kpi.value, x + 9, y + 20, { width: cardWidth - 18, lineBreak: false, ellipsis: true });

      doc
        .font('Helvetica')
        .fontSize(7)
        .fillColor(COLORS.slateMuted)
        .text(kpi.sub, x + 9, y + 36, { width: cardWidth - 18, lineBreak: false, ellipsis: true });
    }
    doc.y += cardHeight + 12;

    // 4. Equity vs Debt Allocation Table
    drawSectionHeading(
      doc,
      'Equity vs Debt Allocation',
      'Current market value split across Equity and Debt asset classes.'
    );

    const allocCols = [
      { label: 'Asset Category', width: pageWidth * 0.4, align: 'left' },
      { label: 'Current Value', width: pageWidth * 0.35, align: 'right' },
      { label: 'Allocation %', width: pageWidth * 0.25, align: 'right' },
    ];

    if (!performance.allocation.valuationComplete) {
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor(COLORS.amber)
        .text(
          'Asset allocation percentages are unavailable because one or more active holdings lack a latest asset price.',
          leftX
        );
      doc.moveDown(0.5);
    } else {
      drawTableHeader(doc, allocCols, leftX);
      performance.allocation.byCategory.forEach((cat, idx) => {
        drawTableRow(
          doc,
          allocCols,
          [
            { text: cat.label, bold: true },
            formatInr(cat.value),
            { text: `${cat.percentage.toFixed(2)}%`, bold: true },
          ],
          leftX,
          idx % 2 === 1
        );
      });
      drawTableRow(
        doc,
        allocCols,
        [
          { text: 'Total Portfolio', bold: true },
          { text: formatInr(performance.allocation.totalPortfolioValue), bold: true },
          {
            text: performance.allocation.totalPortfolioValue > 0 ? '100.00%' : '0.00%',
            bold: true,
          },
        ],
        leftX,
        false
      );
    }

    // 5. Investment-Wise Breakdown Table
    drawSectionHeading(
      doc,
      'Investment-Wise Breakdown',
      'Holding-level units, latest NAV/price, cost basis, current valuation, and unrealized gain/loss.'
    );

    const invCols = [
      { label: 'Investment', width: pageWidth * 0.28, align: 'left' },
      { label: 'Category', width: pageWidth * 0.11, align: 'left' },
      { label: 'Units', width: pageWidth * 0.13, align: 'right' },
      { label: 'Latest Price', width: pageWidth * 0.14, align: 'right' },
      { label: 'Net Invested', width: pageWidth * 0.17, align: 'right' },
      { label: 'Current Value', width: pageWidth * 0.17, align: 'right' },
    ];

    if (performance.holdings.length === 0) {
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor(COLORS.slateMuted)
        .text('No investments recorded for this client.', leftX);
    } else {
      drawTableHeader(doc, invCols, leftX);
      performance.holdings.forEach((h, idx) => {
        if (ensureSpace(doc, 26)) {
          drawTableHeader(doc, invCols, leftX);
        }
        drawTableRow(
          doc,
          invCols,
          [
            { text: h.investmentName, bold: true },
            h.category,
            h.netUnits.toFixed(4),
            h.latestPrice !== null ? formatInr(h.latestPrice) : 'Missing',
            formatInr(h.netInvestedAmount),
            {
              text: h.currentValue !== null ? formatInr(h.currentValue) : 'N/A',
              bold: true,
              color:
                h.gainLoss === null
                  ? COLORS.amber
                  : h.gainLoss >= 0
                    ? COLORS.emerald
                    : COLORS.rose,
            },
          ],
          leftX,
          idx % 2 === 1
        );
      });
    }

    // 6. Transaction History Table (filtered by reporting period)
    drawSectionHeading(
      doc,
      'Transaction History',
      `Transactions within reporting period (${period.label}).`
    );

    const txCols = [
      { label: 'Date', width: pageWidth * 0.14, align: 'left' },
      { label: 'Investment', width: pageWidth * 0.28, align: 'left' },
      { label: 'Type', width: pageWidth * 0.13, align: 'left' },
      { label: 'Units', width: pageWidth * 0.13, align: 'right' },
      { label: 'Price / Unit', width: pageWidth * 0.15, align: 'right' },
      { label: 'Amount', width: pageWidth * 0.17, align: 'right' },
    ];

    if (filteredTransactions.length === 0) {
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor(COLORS.slateMuted)
        .text('No transactions recorded during the selected reporting period.', leftX);
    } else {
      drawTableHeader(doc, txCols, leftX);
      filteredTransactions.forEach((tx, idx) => {
        if (ensureSpace(doc, 26)) {
          drawTableHeader(doc, txCols, leftX);
        }
        const isRedemption = tx.transactionType === 'REDEMPTION';
        drawTableRow(
          doc,
          txCols,
          [
            formatDate(tx.transactionDate),
            tx.investmentName,
            {
              text: tx.transactionType,
              bold: true,
              color: isRedemption ? COLORS.rose : COLORS.emerald,
            },
            Number(tx.units).toFixed(4),
            formatInr(tx.pricePerUnit),
            {
              text: `${isRedemption ? '-' : ''}${formatInr(tx.amount)}`,
              bold: true,
              color: isRedemption ? COLORS.rose : COLORS.slateDark,
            },
          ],
          leftX,
          idx % 2 === 1
        );
      });
    }

    // 7. Valuation Date & Data Limitations / Disclosures
    drawSectionHeading(doc, 'Valuation Methodology & Data Limitations');
    ensureSpace(doc, 80);

    const limitations = [
      `Valuation Date: ${formatDate(performance.valuationDate)} | Reporting Period: ${period.label}.`,
      'Holdings & Net Invested Capital: Calculated chronologically from immutable PURCHASE, SIP, and REDEMPTION ledger records using the Average Cost Basis method.',
      'Return Metrics: XIRR is computed from dated transaction cash flows and ending portfolio valuation (365-day year convention). Simple CAGR is shown only for single-date lump-sum holdings without redemptions.',
    ];

    if (!performance.valuationComplete && performance.missingPriceHoldings.length > 0) {
      limitations.push(
        `Missing Price Data Notice: Latest market prices were unavailable for ${performance.missingPriceHoldings.map((m) => m.investmentName).join(', ')}. Missing prices are never estimated or fabricated.`
      );
    } else {
      limitations.push(
        'Price Coverage: All active holdings were valued using the latest recorded asset prices in PostgreSQL.'
      );
    }

    if (!performance.xirr.calculable && performance.xirr.error) {
      limitations.push(`XIRR Limitation: ${performance.xirr.error}`);
    }

    limitations.push(
      'Disclaimer: This is a portfolio tracking and reporting statement generated for financial advisory review. This platform does not execute live financial transactions or automated bank debits.'
    );

    doc.font('Helvetica').fontSize(8).fillColor(COLORS.slateDark);
    for (const note of limitations) {
      ensureSpace(doc, 24);
      doc.text(`• ${note}`, leftX + 4, doc.y, { width: pageWidth - 8 });
      doc.moveDown(0.25);
    }

    // 8. Page Numbers on all buffered pages
    const pageRange = doc.bufferedPageRange();
    for (let i = 0; i < pageRange.count; i += 1) {
      doc.switchToPage(pageRange.start + i);
      const footerY = doc.page.height - doc.page.margins.bottom - 14;

      doc
        .moveTo(leftX, footerY - 6)
        .lineTo(leftX + pageWidth, footerY - 6)
        .lineWidth(0.5)
        .strokeColor(COLORS.borderLight)
        .stroke();

      doc
        .font('Helvetica')
        .fontSize(7.5)
        .fillColor(COLORS.slateMuted)
        .text(
          'Multi-Asset Portfolio & SIP Tracker • Client Advisory Statement',
          leftX,
          footerY,
          { width: pageWidth * 0.7, lineBreak: false }
        )
        .text(`Page ${i + 1} of ${pageRange.count}`, leftX + pageWidth * 0.7, footerY, {
          width: pageWidth * 0.3,
          align: 'right',
          lineBreak: false,
        });
    }

    doc.end();
  });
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
