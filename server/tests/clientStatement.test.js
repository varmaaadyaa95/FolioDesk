const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { buildPdfBuffer } = require('../src/reports/clientStatement');

function statement() {
  const date = new Date('2026-12-18T00:00:00Z');
  const investmentName = 'Index Fund - Direct Growth';
  return {
    client: { id: 17, name: 'Sample Client', email: 'client@example.com' },
    advisor: { name: 'Sample Advisor', email: 'advisor@example.com' },
    generatedAt: date,
    period: { startDate: null, endDate: date },
    performance: {
      valuationDate: date, valuationComplete: true,
      netInvestedAmount: 200000, grossInvestedAmount: 200000, totalRedeemedAmount: 0,
      currentPortfolioValue: 264500, unrealizedGainLoss: 64500,
      absoluteReturn: { calculable: true, percentage: 32.25 },
      xirr: { calculable: true, percentage: 14.93 }, cagr: { applicable: true, percentage: 14.93 },
      allocation: {
        valuationComplete: true, totalPortfolioValue: 264500,
        byCategory: [
          { label: 'Equity', category: 'EQUITY', percentage: 100, value: 264500 },
          { label: 'Debt', category: 'DEBT', percentage: 0, value: 0 },
        ],
      },
      holdings: [{
        investmentName, category: 'EQUITY', netUnits: 2000, netInvestedAmount: 200000,
        latestPrice: 132.25, latestPriceDate: '2026-12-15', priceAvailable: true,
        currentValue: 264500, gainLoss: 64500,
      }],
    },
    filteredTransactions: [{
      investmentName, transactionDate: '2024-12-15', amount: 200000,
      transactionType: 'PURCHASE', units: 2000, pricePerUnit: 100,
    }],
  };
}

async function pages(input) {
  const buffer = await buildPdfBuffer(input);
  const text = execFileSync('pdftotext', ['-layout', '-', '-'], { input: buffer, encoding: 'utf8' });
  return text.split('\f').filter(page => page.trim());
}

test('a single investment fits one page with INR amounts and the price date', async () => {
  const result = await pages(statement());
  assert.equal(result.length, 1);
  assert.match(result[0], /₹\s*2,64,500\.00/);
  assert.match(result[0], /\+64,500\.00/);
  assert.match(result[0], /Price on 15 Dec 2026/);
  assert.match(result[0], /Page 1 of 1/);
});

test('long fund names wrap within rows and transaction headers repeat across pages', async () => {
  const input = statement();
  const transactions = Array.from({ length: 64 }, (_, i) => ({
    ...input.filteredTransactions[0],
    investmentName: 'Long term multi asset investment plan for a growing portfolio with a long name Fund' + i + 'End',
    transactionType: 'REDEMPTION',
  }));
  input.filteredTransactions = transactions;
  const result = await pages(input);
  assert.ok(result.length > 2);
  for (const [i, text] of result.entries()) {
    assert.ok(text.includes(`Page ${i + 1} of ${result.length}`));
    assert.match(text, /Unit price/);
    assert.equal(text.match(/Fund\d+End/g).length, text.match(/-2,00,000.00/g).length);
  }
  assert.equal(result.join('').match(/Fund\d+End/g).length, transactions.length);
  assert.ok(result.at(-1).includes('About this statement'));
});

test('missing prices are distinguished from a zero value', async () => {
  const input = statement();
  const p = input.performance;
  p.valuationComplete = false;
  p.currentPortfolioValue = p.unrealizedGainLoss = null;
  p.absoluteReturn = p.xirr = { calculable: false };
  p.cagr = { applicable: false };
  p.allocation = { valuationComplete: false };
  Object.assign(p.holdings[0], { priceAvailable: false, latestPrice: null, gainLoss: null, currentValue: null });
  const [text] = await pages(input);
  assert.match(text, /Price unavailable/);
  assert.match(text, /Missing/);
  assert.match(text, /Allocation is unavailable/);
  assert.doesNotMatch(text, /₹\s*0\.00|NaN|undefined/);
});
