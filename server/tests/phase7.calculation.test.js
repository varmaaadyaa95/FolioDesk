const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');
const { prisma, disconnectDatabase } = require('../src/config/db');
const xirrService = require('../src/services/xirr.service');
const cagrService = require('../src/services/cagr.service');
const portfolioService = require('../src/services/portfolio.service');

let server;
let baseUrl;
const createdAdvisorEmails = [];
const createdAssetNames = [];

async function apiRequest(path, { method = 'GET', token = null, body = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  return { status: response.status, data };
}

describe('Phase 7: Financial Calculation Engine', () => {
  before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  });

  after(async () => {
    if (createdAdvisorEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { email: { in: createdAdvisorEmails } },
      });
    }
    if (createdAssetNames.length > 0) {
      await prisma.asset.deleteMany({
        where: { name: { in: createdAssetNames } },
      });
    }
    if (server?.listening) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDatabase();
  });

  it('Case 1: calculates accurate metrics, CAGR, and XIRR for a single lump-sum investment', () => {
    const client = {
      id: 1,
      name: 'Lump Sum Client',
      email: 'lumpsum@example.com',
      investments: [
        {
          id: 10,
          investmentName: 'Nifty 50 Index Fund',
          assetId: 100,
          asset: {
            id: 100,
            name: 'Nifty 50 Index Fund',
            category: 'EQUITY',
            assetType: 'Index Mutual Fund',
            prices: [{ price: '121.0000', priceDate: new Date('2026-01-01') }],
          },
          transactions: [
            {
              transactionType: 'PURCHASE',
              amount: '100000.00',
              units: '1000.000000',
              pricePerUnit: '100.0000',
              transactionDate: new Date('2024-01-01T00:00:00Z'),
            },
          ],
        },
      ],
    };

    const result = portfolioService.evaluateClientPortfolio(client, new Date('2026-01-01T00:00:00Z'));

    assert.equal(result.valuationComplete, true);
    assert.equal(result.netInvestedAmount, 100000);
    assert.equal(result.currentPortfolioValue, 121000);
    assert.equal(result.absoluteReturn.calculable, true);
    assert.equal(result.absoluteReturn.percentage, 21);
    assert.equal(result.cagr.applicable, true);
    assert.equal(result.xirr.calculable, true);
    assert.ok(Math.abs(result.cagr.percentage - 9.99) <= 0.05);
    assert.ok(Math.abs(result.xirr.percentage - result.cagr.percentage) <= 0.05);
  });

  it('Case 2: calculates XIRR and refuses simple CAGR for monthly SIP investments', () => {
    const transactions = [];
    for (let month = 0; month < 12; month += 1) {
      transactions.push({
        transactionType: 'SIP',
        amount: '10000.00',
        units: '100.000000',
        pricePerUnit: '100.0000',
        transactionDate: new Date(Date.UTC(2025, month, 1)),
      });
    }

    const client = {
      id: 2,
      name: 'SIP Client',
      email: 'sip@example.com',
      investments: [
        {
          id: 20,
          investmentName: 'Flexi Cap SIP Fund',
          assetId: 200,
          asset: {
            id: 200,
            name: 'Flexi Cap SIP Fund',
            category: 'EQUITY',
            assetType: 'Flexi Cap Mutual Fund',
            prices: [{ price: '110.0000', priceDate: new Date('2026-01-01') }],
          },
          transactions,
        },
      ],
    };

    const result = portfolioService.evaluateClientPortfolio(client, new Date('2026-01-01T00:00:00Z'));

    assert.equal(result.netInvestedAmount, 120000);
    assert.equal(result.currentPortfolioValue, 132000);
    assert.equal(result.absoluteReturn.percentage, 10);
    assert.equal(result.cagr.applicable, false);
    assert.match(result.cagr.reason, /multiple investments/i);
    assert.equal(result.xirr.calculable, true);
    assert.ok(result.xirr.percentage > 15 && result.xirr.percentage < 25);
  });

  it('Case 3: handles partial redemptions correctly in holdings, net invested, and XIRR', () => {
    const client = {
      id: 3,
      name: 'Redemption Client',
      email: 'redeem@example.com',
      investments: [
        {
          id: 30,
          investmentName: 'Corporate Bond Fund',
          assetId: 300,
          asset: {
            id: 300,
            name: 'Corporate Bond Fund',
            category: 'DEBT',
            assetType: 'Corporate Bond Fund',
            prices: [{ price: '130.0000', priceDate: new Date('2026-01-01') }],
          },
          transactions: [
            {
              transactionType: 'PURCHASE',
              amount: '100000.00',
              units: '1000.000000',
              pricePerUnit: '100.0000',
              transactionDate: new Date('2025-01-01T00:00:00Z'),
            },
            {
              transactionType: 'REDEMPTION',
              amount: '48000.00',
              units: '400.000000',
              pricePerUnit: '120.0000',
              transactionDate: new Date('2025-07-01T00:00:00Z'),
            },
          ],
        },
      ],
    };

    const result = portfolioService.evaluateClientPortfolio(client, new Date('2026-01-01T00:00:00Z'));

    assert.equal(result.grossInvestedAmount, 100000);
    assert.equal(result.totalRedeemedAmount, 48000);
    assert.equal(result.netInvestedAmount, 60000);
    assert.equal(result.holdings[0].netUnits, 600);
    assert.equal(result.currentPortfolioValue, 78000);
    assert.equal(result.absoluteReturn.percentage, 30);
    assert.equal(result.cagr.applicable, false);
    assert.equal(result.xirr.calculable, true);
    assert.ok(result.xirr.percentage > 25);
  });

  it('Case 4: handles investment with no profit and zero-denominator returns cleanly', () => {
    const flatClient = {
      id: 4,
      name: 'Flat Client',
      email: 'flat@example.com',
      investments: [
        {
          id: 40,
          investmentName: 'Liquid Fund',
          assetId: 400,
          asset: {
            id: 400,
            name: 'Liquid Fund',
            category: 'DEBT',
            assetType: 'Liquid Fund',
            prices: [{ price: '100.0000', priceDate: new Date('2026-01-01') }],
          },
          transactions: [
            {
              transactionType: 'PURCHASE',
              amount: '50000.00',
              units: '500.000000',
              pricePerUnit: '100.0000',
              transactionDate: new Date('2025-01-01T00:00:00Z'),
            },
          ],
        },
      ],
    };

    const flatRes = portfolioService.evaluateClientPortfolio(
      flatClient,
      new Date('2026-01-01T00:00:00Z')
    );
    assert.equal(flatRes.netInvestedAmount, 50000);
    assert.equal(flatRes.currentPortfolioValue, 50000);
    assert.equal(flatRes.absoluteReturn.calculable, true);
    assert.equal(flatRes.absoluteReturn.percentage, 0);
    assert.equal(flatRes.cagr.applicable, true);
    assert.equal(flatRes.cagr.percentage, 0);
    assert.equal(flatRes.xirr.calculable, true);
    assert.equal(flatRes.xirr.percentage, 0);

    const zeroDenom = portfolioService.calculateAbsoluteReturn(0, 0);
    assert.equal(zeroDenom.calculable, false);
    assert.equal(zeroDenom.percentage, null);
    assert.match(zeroDenom.error, /zero/i);
  });

  it('Case 5: flags missing asset price instead of inventing portfolio value or returns', () => {
    const client = {
      id: 5,
      name: 'Missing Price Client',
      email: 'missing@example.com',
      investments: [
        {
          id: 50,
          investmentName: 'Unpriced Bond Fund',
          assetId: 500,
          asset: {
            id: 500,
            name: 'Unpriced Bond Fund',
            category: 'DEBT',
            assetType: 'Corporate Bond Fund',
            prices: [],
          },
          transactions: [
            {
              transactionType: 'PURCHASE',
              amount: '40000.00',
              units: '400.000000',
              pricePerUnit: '100.0000',
              transactionDate: new Date('2025-06-01T00:00:00Z'),
            },
          ],
        },
      ],
    };

    const result = portfolioService.evaluateClientPortfolio(client, new Date('2026-01-01T00:00:00Z'));

    assert.equal(result.valuationComplete, false);
    assert.equal(result.currentPortfolioValue, null);
    assert.equal(result.missingPriceHoldings.length, 1);
    assert.equal(result.absoluteReturn.calculable, false);
    assert.equal(result.xirr.calculable, false);
    assert.match(result.xirr.error, /missing a latest asset price/i);
    assert.equal(result.allocation.valuationComplete, false);
  });

  it('Case 6: handles invalid cash flows, missing dates, zero-day spans, and multiple sign-change roots', () => {
    const emptyRes = xirrService.calculateXirr([]);
    assert.equal(emptyRes.calculable, false);

    const missingDateRes = xirrService.calculateXirr([
      { amount: -10000, date: null },
      { amount: 12000, date: '2026-01-01' },
    ]);
    assert.equal(missingDateRes.calculable, false);
    assert.match(missingDateRes.error, /valid date/i);

    const sameSignRes = xirrService.calculateXirr([
      { amount: -10000, date: '2025-01-01' },
      { amount: -5000, date: '2025-06-01' },
    ]);
    assert.equal(sameSignRes.calculable, false);

    const zeroSpanRes = xirrService.calculateXirr([
      { amount: -10000, date: '2025-01-01' },
      { amount: 12000, date: '2025-01-01' },
    ]);
    assert.equal(zeroSpanRes.calculable, false);

    // Classic multi-root oscillating cash flow: -100 (yr 0), +230 (yr 1), -132 (yr 2) -> roots at r=10% and r=20%
    const multiRootRes = xirrService.calculateXirr([
      { amount: -100, date: '2023-01-01' },
      { amount: 230, date: '2024-01-01' },
      { amount: -132, date: '2024-12-31' },
    ]);
    assert.equal(multiRootRes.calculable, false);
    assert.match(multiRootRes.error, /multiple sign changes|did not converge/i);

    const invalidCagr = cagrService.calculateCagr({
      beginningValue: 0,
      endingValue: 1000,
      startDate: '2025-01-01',
      endDate: '2026-01-01',
    });
    assert.equal(invalidCagr.applicable, false);
  });

  it('exposes GET /api/clients/:id/performance with advisor isolation and PostgreSQL data', async () => {
    const unauthRes = await apiRequest('/clients/1/performance');
    assert.equal(unauthRes.status, 401);

    const loginRes = await apiRequest('/auth/login', {
      method: 'POST',
      body: {
        email: 'ananya.sharma@wealthbridge.in',
        password: process.env.SEED_ADVISOR_PASSWORD || 'Advisor@2026!',
      },
    });
    assert.equal(loginRes.status, 200);
    const token = loginRes.data.token;

    const clientsRes = await apiRequest('/clients?search=Rohan', { token });
    const rohanId = clientsRes.data.clients[0].id;

    const perfRes = await apiRequest(`/clients/${rohanId}/performance?valuationDate=2026-12-15`, {
      token,
    });
    assert.equal(perfRes.status, 200);
    assert.equal(perfRes.data.valuationComplete, true);
    assert.ok(perfRes.data.netInvestedAmount > 0);
    assert.ok(perfRes.data.currentPortfolioValue > 0);
    assert.equal(perfRes.data.absoluteReturn.calculable, true);
    // Rohan has multiple dated transactions and a redemption -> CAGR not applicable, XIRR calculable
    assert.equal(perfRes.data.cagr.applicable, false);
    assert.equal(perfRes.data.xirr.calculable, true);
    assert.equal(perfRes.data.allocation.byCategory.length, 2);

    // Cross-advisor isolation: register another advisor and attempt to access Rohan's performance
    const otherEmail = `phase7.other.${Date.now()}@example.com`;
    createdAdvisorEmails.push(otherEmail);
    const otherReg = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name: 'Other Advisor', email: otherEmail, password: 'Password123' },
    });
    const crossPerf = await apiRequest(`/clients/${rohanId}/performance`, {
      token: otherReg.data.token,
    });
    assert.equal(crossPerf.status, 404);
  });
});
