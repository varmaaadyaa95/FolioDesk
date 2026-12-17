const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');
const { prisma, disconnectDatabase } = require('../src/config/db');
const allocationService = require('../src/services/allocation.service');

let server;
let baseUrl;
const createdAdvisorEmails = [];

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

describe('Phase 8: Asset Allocation Module', () => {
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
    if (server?.listening) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDatabase();
  });

  it('handles empty portfolio without division-by-zero errors', () => {
    const emptyAlloc = allocationService.calculateAllocation([], true);
    assert.equal(emptyAlloc.valuationComplete, true);
    assert.equal(emptyAlloc.totalEquityValue, 0);
    assert.equal(emptyAlloc.totalDebtValue, 0);
    assert.equal(emptyAlloc.totalPortfolioValue, 0);
    assert.equal(emptyAlloc.equityPercentage, 0);
    assert.equal(emptyAlloc.debtPercentage, 0);
    assert.equal(emptyAlloc.holdings.length, 0);
  });

  it('calculates equity/debt percentages summing to 100% and individual holding contributions', () => {
    const holdings = [
      {
        id: 1,
        investmentName: 'Equity Fund A',
        category: 'EQUITY',
        assetType: 'Flexi Cap Mutual Fund',
        netUnits: 100,
        latestPrice: 200,
        netInvestedAmount: 15000,
        currentValue: 20000,
      },
      {
        id: 2,
        investmentName: 'Equity ETF B',
        category: 'EQUITY',
        assetType: 'Equity ETF',
        netUnits: 50,
        latestPrice: 200,
        netInvestedAmount: 9000,
        currentValue: 10000,
      },
      {
        id: 3,
        investmentName: 'Corporate Bond C',
        category: 'DEBT',
        assetType: 'Corporate Bond Fund',
        netUnits: 1000,
        latestPrice: 30,
        netInvestedAmount: 28000,
        currentValue: 30000,
      },
    ];

    const alloc = allocationService.calculateAllocation(holdings, true);
    assert.equal(alloc.totalEquityValue, 30000);
    assert.equal(alloc.totalDebtValue, 30000);
    assert.equal(alloc.totalPortfolioValue, 60000);
    assert.equal(alloc.equityPercentage, 50);
    assert.equal(alloc.debtPercentage, 50);
    assert.equal(alloc.equityPercentage + alloc.debtPercentage, 100);
    assert.equal(alloc.holdings.length, 3);
    assert.equal(alloc.holdings[0].allocationPercentage, 50);

    // Odd-ratio rounding check (e.g. 1/3 vs 2/3) sums cleanly to 100
    const oddAlloc = allocationService.calculateAllocation(
      [
        {
          id: 4,
          investmentName: 'Eq',
          category: 'EQUITY',
          assetType: 'ETF',
          netUnits: 1,
          latestPrice: 100,
          netInvestedAmount: 100,
          currentValue: 100,
        },
        {
          id: 5,
          investmentName: 'Debt',
          category: 'DEBT',
          assetType: 'Bond',
          netUnits: 1,
          latestPrice: 200,
          netInvestedAmount: 200,
          currentValue: 200,
        },
      ],
      true
    );
    assert.equal(oddAlloc.equityPercentage, 33.33);
    assert.equal(oddAlloc.debtPercentage, 66.67);
    assert.equal(oddAlloc.equityPercentage + oddAlloc.debtPercentage, 100);
  });

  it('requires auth, enforces advisor isolation, and returns client & advisor allocation from PostgreSQL', async () => {
    const unauthClientAlloc = await apiRequest('/clients/1/allocation');
    assert.equal(unauthClientAlloc.status, 401);

    const unauthGlobalAlloc = await apiRequest('/allocation');
    assert.equal(unauthGlobalAlloc.status, 401);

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

    // Client-specific allocation API
    const rohanAlloc = await apiRequest(`/clients/${rohanId}/allocation`, { token });
    assert.equal(rohanAlloc.status, 200);
    assert.equal(rohanAlloc.data.valuationComplete, true);
    assert.ok(rohanAlloc.data.totalEquityValue > 0);
    assert.ok(rohanAlloc.data.totalDebtValue > 0);
    assert.equal(
      rohanAlloc.data.totalPortfolioValue,
      Math.round((rohanAlloc.data.totalEquityValue + rohanAlloc.data.totalDebtValue) * 100) / 100
    );
    assert.equal(
      Math.round((rohanAlloc.data.equityPercentage + rohanAlloc.data.debtPercentage) * 100) / 100,
      100
    );
    assert.equal(rohanAlloc.data.holdings.length, 2);

    // Firm-wide allocation vs client-filtered allocation
    const allAlloc = await apiRequest('/allocation', { token });
    assert.equal(allAlloc.status, 200);
    assert.equal(allAlloc.data.holdings.length, 4);

    const filteredAlloc = await apiRequest(`/allocation?clientId=${rohanId}`, { token });
    assert.equal(filteredAlloc.status, 200);
    assert.equal(filteredAlloc.data.totalPortfolioValue, rohanAlloc.data.totalPortfolioValue);

    // Empty client portfolio + cross-advisor isolation
    const otherEmail = `phase8.adv.${Date.now()}@example.com`;
    createdAdvisorEmails.push(otherEmail);
    const otherReg = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name: 'Empty Alloc Advisor', email: otherEmail, password: 'Password123' },
    });
    const otherToken = otherReg.data.token;

    const crossAlloc = await apiRequest(`/clients/${rohanId}/allocation`, { token: otherToken });
    assert.equal(crossAlloc.status, 404);

    const newClient = await apiRequest('/clients', {
      method: 'POST',
      token: otherToken,
      body: {
        name: 'Zero Portfolio Client',
        email: 'zero.alloc@example.com',
        phone: '+91-9800112233',
        dateOfBirth: '1994-03-10',
      },
    });
    const emptyClientAlloc = await apiRequest(`/clients/${newClient.data.client.id}/allocation`, {
      token: otherToken,
    });
    assert.equal(emptyClientAlloc.status, 200);
    assert.equal(emptyClientAlloc.data.totalPortfolioValue, 0);
    assert.equal(emptyClientAlloc.data.equityPercentage, 0);
    assert.equal(emptyClientAlloc.data.debtPercentage, 0);
  });
});
