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

describe('Phase 4: Financial Dashboard API', () => {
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

  it('requires authentication for GET /api/dashboard', async () => {
    const res = await apiRequest('/dashboard');
    assert.equal(res.status, 401);
  });

  it('returns real PostgreSQL-derived KPIs, charts, transactions, SIP reminders, and recent clients for seeded advisor', async () => {
    const loginRes = await apiRequest('/auth/login', {
      method: 'POST',
      body: {
        email: 'ananya.sharma@wealthbridge.in',
        password: process.env.SEED_ADVISOR_PASSWORD || 'Advisor@2026!',
      },
    });
    assert.equal(loginRes.status, 200);
    const token = loginRes.data.token;

    const dashRes = await apiRequest('/dashboard', { token });
    assert.equal(dashRes.status, 200);

    const {
      summary,
      portfolioTrend,
      assetAllocation,
      investmentDistribution,
      recentTransactions,
      upcomingSips,
      recentClients,
    } = dashRes.data;

    assert.equal(summary.totalClients, 2);
    assert.ok(summary.totalInvestedAmount > 0);
    assert.ok(summary.currentPortfolioValue > 0);
    assert.equal(
      summary.overallGainLoss,
      Math.round((summary.currentPortfolioValue - summary.totalInvestedAmount) * 100) / 100
    );

    // Trend snapshots aggregated across Ananya's clients (3 snapshot dates)
    assert.equal(portfolioTrend.length, 3);
    assert.equal(portfolioTrend[0].date, '2026-10-01');
    assert.equal(portfolioTrend[2].date, '2026-12-15');

    // Equity vs Debt allocation sums to ~100%
    assert.equal(assetAllocation.length, 2);
    const totalWeight = assetAllocation.reduce((acc, item) => acc + item.percentage, 0);
    assert.ok(Math.abs(totalWeight - 100) <= 0.1);

    // Distribution grouped by assetType (4 asset types across Ananya's clients)
    assert.equal(investmentDistribution.length, 4);

    // Recent transactions capped at 8, sorted newest first
    assert.equal(recentTransactions.length, 8);
    assert.ok(
      new Date(recentTransactions[0].transactionDate) >=
        new Date(recentTransactions[1].transactionDate)
    );

    // Upcoming active SIPs (Ananya has 2 active SIPs; Meera's is PAUSED)
    assert.equal(upcomingSips.length, 2);
    assert.ok(upcomingSips.every((sip) => sip.status === 'ACTIVE'));

    // Recent clients (Ananya has 2 clients, must not include Vikram's client)
    assert.equal(recentClients.length, 2);
    assert.ok(!recentClients.some((c) => c.name === 'Kabir Malhotra'));
  });

  it('returns clean empty dashboard state for a newly registered advisor with no clients', async () => {
    const email = `empty.advisor.${Date.now()}@example.com`;
    createdAdvisorEmails.push(email);

    const regRes = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name: 'Empty Advisor', email, password: 'Password123' },
    });
    assert.equal(regRes.status, 201);

    const dashRes = await apiRequest('/dashboard', { token: regRes.data.token });
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.data.summary.totalClients, 0);
    assert.equal(dashRes.data.summary.totalInvestedAmount, 0);
    assert.equal(dashRes.data.summary.currentPortfolioValue, 0);
    assert.equal(dashRes.data.summary.overallGainLoss, 0);
    assert.equal(dashRes.data.portfolioTrend.length, 0);
    assert.equal(dashRes.data.investmentDistribution.length, 0);
    assert.equal(dashRes.data.recentTransactions.length, 0);
    assert.equal(dashRes.data.upcomingSips.length, 0);
    assert.equal(dashRes.data.recentClients.length, 0);
  });
});
