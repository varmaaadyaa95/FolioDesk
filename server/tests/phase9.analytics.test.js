const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');
const { prisma, disconnectDatabase } = require('../src/config/db');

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

describe('Phase 9: Portfolio Analytics API', () => {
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

  it('requires authentication and validates range/valuationDate query parameters', async () => {
    const unauth = await apiRequest('/performance');
    assert.equal(unauth.status, 401);

    const loginRes = await apiRequest('/auth/login', {
      method: 'POST',
      body: {
        email: 'ananya.sharma@wealthbridge.in',
        password: process.env.SEED_ADVISOR_PASSWORD || 'Advisor@2026!',
      },
    });
    const token = loginRes.data.token;

    const badRange = await apiRequest('/performance?range=2Y', { token });
    assert.equal(badRange.status, 400);

    const badDate = await apiRequest('/performance?valuationDate=not-a-date', { token });
    assert.equal(badDate.status, 400);
  });

  it('returns actual snapshots, contributions, monthly history, category performance, and range filtering', async () => {
    const loginRes = await apiRequest('/auth/login', {
      method: 'POST',
      body: {
        email: 'ananya.sharma@wealthbridge.in',
        password: process.env.SEED_ADVISOR_PASSWORD || 'Advisor@2026!',
      },
    });
    const token = loginRes.data.token;

    // All-time analytics across advisor Ananya's clients
    const allRes = await apiRequest('/performance?range=ALL&valuationDate=2026-12-15', { token });
    assert.equal(allRes.status, 200);
    assert.equal(allRes.data.timeframe.range, 'ALL');
    assert.equal(allRes.data.summary.valuationComplete, true);
    assert.equal(allRes.data.summary.xirr.calculable, true);
    assert.equal(allRes.data.summary.cagr.applicable, false);

    // 3 actual snapshot dates (2026-10-01, 2026-11-01, 2026-12-15) - no fabricated points
    assert.equal(allRes.data.portfolioValueOverTime.length, 3);
    assert.ok(
      allRes.data.portfolioValueOverTime.every((p) => p.valuationType === 'ACTUAL_SNAPSHOT')
    );

    assert.ok(allRes.data.contributionsOverTime.length >= 5);
    assert.equal(allRes.data.equityVsDebtPerformance.length, 2);
    assert.equal(allRes.data.equityVsDebtPerformance[0].category, 'EQUITY');
    assert.equal(allRes.data.equityVsDebtPerformance[1].category, 'DEBT');
    assert.ok(allRes.data.monthlyInvestmentHistory.length >= 4);
    assert.equal(allRes.data.currentValueVsNetInvested.length, 4);
    assert.ok(allRes.data.dataQualityNotes.length >= 1);

    // 1-Month timeframe filter (2026-11-15 to 2026-12-15)
    const oneMonthRes = await apiRequest('/performance?range=1M&valuationDate=2026-12-15', {
      token,
    });
    assert.equal(oneMonthRes.status, 200);
    assert.equal(oneMonthRes.data.timeframe.startDate, '2026-11-15');
    assert.equal(oneMonthRes.data.portfolioValueOverTime.length, 1);
    assert.equal(oneMonthRes.data.portfolioValueOverTime[0].date, '2026-12-15');
    // Only 2026-12-01 redemption falls in 1M window
    assert.equal(oneMonthRes.data.monthlyInvestmentHistory.length, 1);
    assert.equal(oneMonthRes.data.monthlyInvestmentHistory[0].month, '2026-12');
    assert.equal(oneMonthRes.data.monthlyInvestmentHistory[0].redemptions, 20000);

    // Client-specific filter
    const clientsRes = await apiRequest('/clients?search=Rohan', { token });
    const rohanId = clientsRes.data.clients[0].id;
    const rohanPerf = await apiRequest(
      `/performance?clientId=${rohanId}&range=ALL&valuationDate=2026-12-15`,
      { token }
    );
    assert.equal(rohanPerf.status, 200);
    assert.equal(rohanPerf.data.currentValueVsNetInvested.length, 2);

    // Cross-advisor isolation and empty-snapshot honesty message
    const otherEmail = `phase9.adv.${Date.now()}@example.com`;
    createdAdvisorEmails.push(otherEmail);
    const otherReg = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name: 'Empty Analytics Advisor', email: otherEmail, password: 'Password123' },
    });
    const otherToken = otherReg.data.token;

    const crossPerf = await apiRequest(`/performance?clientId=${rohanId}`, { token: otherToken });
    assert.equal(crossPerf.status, 404);

    const emptyPerf = await apiRequest('/performance?range=3M', { token: otherToken });
    assert.equal(emptyPerf.status, 200);
    assert.equal(emptyPerf.data.portfolioValueOverTime.length, 0);
    assert.match(emptyPerf.data.dataQualityNotes[0], /not fabricated/i);
  });
});
