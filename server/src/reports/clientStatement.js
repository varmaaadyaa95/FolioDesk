const PDFDocument = require('pdfkit');
const drawWordmark = require('./wordmark');

const ink = '#191d1b';
const muted = '#535e5b';
const rule = '#d4d7d2';
const orange = '#da471c';
const green = '#086d53';
const red = '#a23929';
const paper = '#f5f5f0';
const left = 40;
const numbers = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2, maximumFractionDigits: 2,
});
const dates = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC',
});

function formatDate(value) {
  const date = new Date(value);
  return value && Number.isFinite(date.getTime()) ? dates.format(date) : 'N/A';
}

function amount(value, signed = false) {
  if (value == null || !Number.isFinite(Number(value))) return 'N/A';
  return (signed && value > 0 ? '+' : '') + numbers.format(value);
}

function formatInr(value) {
  if (amount(value) === 'N/A') return 'N/A';
  return (value < 0 ? '-' : '') + 'INR ' + amount(Math.abs(value));
}

function percent(value) {
  return value == null ? 'N/A' : amount(value, true) + '%';
}

function changeColor(value) {
  return value < 0 ? red : value > 0 ? green : ink;
}

function renderStatement(doc, { advisor, client, performance: p, period, filteredTransactions, generatedAt }) {
  const width = doc.page.width - 2 * left;
  const right = left + width;
  const bottom = doc.page.height - 68;
  const dense = p.holdings.length + filteredTransactions.length > 3;
  const padding = dense ? 5.5 : 8;
  const sectionGap = dense ? 15 : 21;
  let y = 0;

  doc.registerFont('regular', require.resolve('@fontsource/public-sans/files/public-sans-latin-400-normal.woff'));
  doc.registerFont('bold', require.resolve('@fontsource/public-sans/files/public-sans-latin-600-normal.woff'));
  doc.registerFont('rupee', require.resolve('@fontsource/public-sans/files/public-sans-latin-ext-500-normal.woff'));

  function line(top, color = rule, thickness = 0.6) {
    doc.moveTo(left, top).lineTo(right, top).lineWidth(thickness).stroke(color);
  }

  // Keep amounts on one line. Measure and wrap descriptive text separately.
  function label(text, x, top, space, size = 9, font = 'regular', color = ink, align = 'left') {
    doc.font(font).fontSize(size).fillColor(color);
    const measured = doc.widthOfString(text);
    if (measured > space) doc.fontSize(size * space / measured);
    const start = align === 'right' ? x + space - doc.widthOfString(text) : x;
    doc.text(text, start, top, { lineBreak: false });
  }

  function paragraph(text, x, top, space, size, font, color, measure = false) {
    doc.font(font).fontSize(size).fillColor(color);
    const options = { width: space, lineGap: 1.3 };
    const height = doc.heightOfString(text, options);
    if (!measure) doc.text(text, x, top, options);
    return height;
  }

  function newPage() {
    doc.addPage();
    drawWordmark(doc, left, 31, 74);
    label(client.name, left + 90, 32, width - 220, 10, 'bold');
    label(formatDate(p.valuationDate), right - 125, 32, 125, 9, 'regular', muted, 'right');
    line(62);
    y = 80;
  }

  function identity(x, caption, person, details) {
    const space = width / 2 - 15;
    label(caption, x, y, space, 8.5, 'regular', muted);
    let top = y + 14;
    top += paragraph(person.name, x, top, space, 13, 'bold', ink) + 2;
    top += paragraph(person.email, x, top, space, 9, 'regular', muted) + 1;
    return details ? top + paragraph(details, x, top, space, 8.5, 'regular', muted) : top;
  }

  function masthead() {
    drawWordmark(doc, left, 34, 94);
    // The binding motif used on the sign-in page.
    doc.save();
    for (let i = 0; i < 17; i++) {
      const x = doc.page.width - 122 + i * 4;
      const h = 44 + i * 1.5;
      doc.moveTo(x, 0).bezierCurveTo(x, h * 0.7, x + 21, h, x + 52, h)
        .lineTo(doc.page.width, h).lineWidth(0.55).stroke('#edaa91');
    }
    doc.restore();
    label('Portfolio statement', left, 78, 315, 25, 'bold');
    label('As of ' + formatDate(p.valuationDate), right - 180, 93, 180, 10, 'regular', muted, 'right');
    line(120, ink, 0.9);
    y = 135;
    const clientDetails = [client.phone, client.dateOfBirth && 'Born ' + formatDate(client.dateOfBirth)]
      .filter(Boolean).join('    /    ');
    const clientEnd = identity(left, 'Prepared for    /    Client #' + client.id, client, clientDetails);
    const advisorEnd = identity(left + width / 2 + 8, 'Financial advisor', advisor);
    y = Math.max(clientEnd, advisorEnd) + 17;
  }

  function summary() {
    doc.rect(left, y, width, 104).fill(paper);
    const start = left + 16;
    label('Current portfolio value', start, y + 14, 210, 9.5, 'bold');
    if (p.valuationComplete) {
      label('₹', start, y + 32, 20, 23, 'rupee');
      label(amount(p.currentPortfolioValue), start + 19, y + 28, 207, 26, 'bold');
    } else {
      label('Price unavailable', start, y + 33, 220, 18, 'bold');
    }
    label('Unrealised gain / loss', start, y + 72, 101, 9, 'regular', muted);
    label(amount(p.unrealizedGainLoss, true), start + 103, y + 71, 122, 10, 'bold', changeColor(p.unrealizedGainLoss));
    const metrics = [
      ['Net invested', amount(p.netInvestedAmount)],
      ['Absolute return', percent(p.absoluteReturn.calculable ? p.absoluteReturn.percentage : null)],
      ['XIRR', percent(p.xirr.calculable ? p.xirr.percentage : null)],
      ['CAGR', p.cagr.applicable ? percent(p.cagr.percentage) : 'Not applicable'],
    ];
    metrics.forEach(([title, value], i) => {
      const top = y + 13 + 21 * i;
      label(title, left + 270, top, 100, 9.5, 'regular', muted);
      label(value, right - 150, top, 134, 10, 'bold', ink, 'right');
    });
    y += 113;
    label('Gross invested   ' + amount(p.grossInvestedAmount), left, y, 178, 8.8, 'regular', muted);
    label('Redeemed   ' + amount(p.totalRedeemedAmount), left + 187, y, 160, 8.8, 'regular', muted);
    label('All amounts in INR', right - 151, y, 151, 8.8, 'regular', muted, 'right');
    y += dense ? 29 : 35;
  }

  function allocation() {
    label('Asset allocation', left, y, width, 12.5, 'bold');
    y += 24;
    const a = p.allocation;
    if (!a.valuationComplete || !a.totalPortfolioValue) {
      const note = a.valuationComplete ? 'No current portfolio value to allocate.'
        : 'Allocation is unavailable until all active holdings have a price.';
      y += paragraph(note, left, y, width, 9, 'regular', muted) + 21;
      return;
    }
    let x = left;
    a.byCategory.forEach((item, index) => {
      const color = item.category === 'EQUITY' ? orange : '#465f5c';
      const size = width * item.percentage / 100;
      if (size > 0) doc.rect(x, y, size, 5).fill(color);
      x += size;
      const start = index === 0 ? left : left + width / 2 + 8;
      doc.rect(start, y + 18, 6, 6).fill(color);
      label(item.label, start + 12, y + 14, 45, 9.5, 'bold');
      label(amount(item.percentage) + '%', start + 58, y + 14, 55, 9.5);
      label(amount(item.value), start + 115, y + 14, width / 2 - 123, 9.5, 'bold', ink, 'right');
    });
    y += dense ? 45 : 50;
  }

  function table(title, subtitle, columns, rows, emptyText, reserve = 0) {
    const headerHeight = 47;
    function header(continued) {
      label(title + (continued ? ' (continued)' : ''), left, y, width * 0.5, 12.5, 'bold');
      label(subtitle, left + width * 0.5, y + 3, width * 0.5, 8.8, 'regular', muted, 'right');
      y += 23;
      line(y, ink, 0.8);
      for (const col of columns) {
        label(col.name, left + col.x, y + 6, col.w, 8.3, 'bold', muted, col.align);
      }
      y += headerHeight - 23;
      line(y);
    }

    if (!rows.length) {
      if (y + 60 + reserve > bottom) newPage();
      label(title, left, y, width / 2, 12.5, 'bold');
      label(subtitle, left + width / 2, y + 3, width / 2, 8.8, 'regular', muted, 'right');
      y += 22;
      y += paragraph(emptyText, left, y, width, 9, 'regular', muted) + 21;
      return;
    }

    function cell(col, item, measure) {
      const start = left + col.x;
      const top = y + padding;
      if (col.wrap) {
        const h = paragraph(item.text, start, top, col.w, 9, 'bold', ink, measure);
        return item.detail
          ? h + 2 + paragraph(item.detail, start, top + h + 2, col.w, 8.2, 'regular', muted, measure)
          : h;
      }
      if (!measure) {
        label(item.text, start, top, col.w, 9, col.bold ? 'bold' : 'regular', item.color || ink, col.align);
      }
      return 12;
    }

    const heights = rows.map(row =>
      2 * padding + Math.max(...columns.map((col, index) => cell(col, row[index], true)))
    );
    // Keep the final rows with the disclosures so notes never need their own page.
    const lastGroup = Math.max(0, rows.length - (rows.length === 3 ? 3 : 2));
    rows.forEach((row, i) => {
      const height = heights[i];
      const needed = i === lastGroup
        ? heights.slice(i).reduce((sum, h) => sum + h, 0) + sectionGap + reserve
        : height;
      const needsPage = y + needed + (i === 0 ? headerHeight : 0) > bottom;
      if (needsPage) newPage();
      if (i === 0 || needsPage) header(i > 0);
      columns.forEach((col, index) => cell(col, row[index], false));
      y += height;
      line(y);
    });
    y += sectionGap;
  }

  function holdings() {
    table('Holdings', formatDate(p.valuationDate), [
      { name: 'Investment', x: 0, w: 154, wrap: true },
      { name: 'Units', x: 161, w: 57, align: 'right' },
      { name: 'Price', x: 225, w: 53, align: 'right' },
      { name: 'Net invested', x: 285, w: 69, align: 'right' },
      { name: 'Current value', x: 361, w: 74, align: 'right', bold: true },
      { name: 'Gain / loss', x: 442, w: width - 442, align: 'right' },
    ], p.holdings.map(h => [
      {
        text: h.investmentName,
        detail: [
          h.category === 'EQUITY' ? 'Equity' : 'Debt',
          h.latestPriceDate && h.priceAvailable && 'Price on ' + formatDate(h.latestPriceDate),
        ].filter(Boolean).join('   /   '),
      },
      { text: h.netUnits.toFixed(4) },
      { text: !h.priceAvailable || h.latestPrice == null ? 'Missing' : amount(h.latestPrice) },
      { text: amount(h.netInvestedAmount) },
      { text: amount(h.currentValue) },
      { text: amount(h.gainLoss, true), color: changeColor(h.gainLoss) },
    ]), 'No investments recorded for this client.');
  }

  function transactions(notesHeight) {
    const types = { PURCHASE: 'Purchase', SIP: 'SIP', REDEMPTION: 'Redemption' };
    const range = period.startDate ? formatDate(period.startDate) + ' to ' + formatDate(period.endDate)
      : 'All transactions through ' + formatDate(period.endDate);
    table('Transactions', range, [
      { name: 'Date', x: 0, w: 61 },
      { name: 'Investment', x: 67, w: 166, wrap: true },
      { name: 'Type', x: 241, w: 62 },
      { name: 'Units', x: 308, w: 55, align: 'right' },
      { name: 'Unit price', x: 370, w: 55, align: 'right' },
      { name: 'Amount', x: 432, w: width - 432, align: 'right', bold: true },
    ], filteredTransactions.map(tx => {
      const redemption = tx.transactionType === 'REDEMPTION';
      return [
        { text: formatDate(tx.transactionDate) },
        { text: tx.investmentName },
        { text: types[tx.transactionType] || tx.transactionType },
        { text: Number(tx.units).toFixed(4) },
        { text: amount(tx.pricePerUnit) },
        { text: amount(redemption ? -Math.abs(tx.amount) : tx.amount), color: redemption ? red : ink },
      ];
    }), 'No transactions in this period.', notesHeight);
  }

  function notes(measure = false) {
    const lines = [
      'Values use the latest recorded prices. Net invested uses average cost. The date range applies only to the transaction list.',
      'Absolute return is the unrealised gain or loss divided by net invested. XIRR uses dated cash flows and a 365-day year.',
      'CAGR shows annualised growth for a single investment with no redemptions.',
    ];
    if (!p.valuationComplete) {
      lines.push('Holdings marked “Missing” have no recorded price. Portfolio value, allocation and related returns are unavailable.');
    } else if (!p.xirr.calculable && p.xirr.error) {
      lines.push('XIRR is unavailable. ' + p.xirr.error);
    }
    lines.push('This statement is for advisory review. Lotbind does not execute trades or initiate bank debits.');
    const drawNote = (text, measure) => paragraph(text, left, y, width, 8.5, 'regular', muted, measure);
    const height = lines.reduce((sum, text) => sum + drawNote(text, true) + 4, 17);
    if (measure) return height;
    if (y + height > bottom) newPage();
    y = Math.max(y, bottom - height);
    label('About this statement', left, y, width, 9.5, 'bold');
    y += 17;
    for (const text of lines) y += drawNote(text, false) + 4;
  }

  masthead();
  summary();
  allocation();
  holdings();
  transactions(notes(true));
  notes();

  const { count } = doc.bufferedPageRange();
  for (let i = 0; i < count; i++) {
    doc.switchToPage(i);
    const top = doc.page.height - 55;
    line(top);
    label('Lotbind   /   Portfolio statement', left, top + 12, 160, 8, 'bold');
    label('Generated ' + formatDate(generatedAt), left + 193, top + 12, 150, 8, 'regular', muted);
    label(`Page ${i + 1} of ${count}`, right - 100, top + 12, 100, 8, 'regular', muted, 'right');
  }
}

function buildPdfBuffer(input) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4', margin: 0, bufferPages: true,
      info: {
        Title: 'Portfolio statement - ' + input.client.name,
        Author: input.advisor.name,
        Subject: 'Lotbind client portfolio statement',
      },
    });
    const chunks = [];
    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    renderStatement(doc, input);
    doc.end();
  });
}

module.exports = { buildPdfBuffer, formatDate, formatInr };
