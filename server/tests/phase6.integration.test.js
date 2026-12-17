const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');
const { prisma, disconnectDatabase } = require('../src/config/db');
const { generateUpcomingSipReminders } = require('../src/services/sipReminderService');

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

describe('Phase 6: SIP Management & Reminder Logic', () => {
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

  it('rejects unauthenticated access to SIP and reminder endpoints', async () => {
    const sipsRes = await apiRequest('/sips');
    assert.equal(sipsRes.status, 401);

    const remRes = await apiRequest('/sips/reminders');
    assert.equal(remRes.status, 401);
  });

  it('supports SIP plan CRUD, pause/resume, contributions, and deduplicated reminder generation', async () => {
    const advisor1Email = `phase6.adv1.${Date.now()}@example.com`;
    const advisor2Email = `phase6.adv2.${Date.now()}@example.com`;
    createdAdvisorEmails.push(advisor1Email, advisor2Email);

    const reg1 = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name: 'SIP Advisor One', email: advisor1Email, password: 'Password123' },
    });
    const reg2 = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name: 'SIP Advisor Two', email: advisor2Email, password: 'Password123' },
    });
    const token1 = reg1.data.token;
    const token2 = reg2.data.token;
    const advisor1Id = reg1.data.advisor.id;

    const clientRes = await apiRequest('/clients', {
      method: 'POST',
      token: token1,
      body: {
        name: 'Divya Joshi',
        email: 'divya.joshi@example.com',
        phone: '+91-9811009988',
        dateOfBirth: '1991-09-10',
      },
    });
    const clientId = clientRes.data.client.id;

    const assetName = `Phase6 SIP Equity Fund ${Date.now()}`;
    createdAssetNames.push(assetName);

    const invRes = await apiRequest('/investments', {
      method: 'POST',
      token: token1,
      body: {
        clientId,
        investmentName: assetName,
        category: 'EQUITY',
        assetType: 'Flexi Cap Mutual Fund',
        folioNumber: 'SIP-6001',
      },
    });
    const investmentId = invRes.data.investment.id;

    // Log 2 historical SIP transactions on this investment
    await apiRequest('/transactions', {
      method: 'POST',
      token: token1,
      body: {
        clientId,
        investmentId,
        transactionType: 'SIP',
        transactionDate: '2026-11-10',
        amount: '10000.00',
        units: '200.000000',
        pricePerUnit: '50.0000',
      },
    });
    await apiRequest('/transactions', {
      method: 'POST',
      token: token1,
      body: {
        clientId,
        investmentId,
        transactionType: 'SIP',
        transactionDate: '2026-12-10',
        amount: '10000.00',
        units: '192.307692',
        pricePerUnit: '52.0000',
      },
    });

    // Validation check (endDate before startDate)
    const invalidSip = await apiRequest('/sips', {
      method: 'POST',
      token: token1,
      body: {
        clientId,
        investmentId,
        installmentAmount: '10000',
        frequency: 'MONTHLY',
        startDate: '2026-12-20',
        endDate: '2026-11-01',
        status: 'ACTIVE',
      },
    });
    assert.equal(invalidSip.status, 400);

    // Create ACTIVE SIP plan due in 3 days (from today UTC)
    const now = new Date();
    const dueIn3Days = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 3));
    const dueIn3DaysStr = dueIn3Days.toISOString().slice(0, 10);

    const createSipRes = await apiRequest('/sips', {
      method: 'POST',
      token: token1,
      body: {
        clientId,
        investmentId,
        installmentAmount: '10000.00',
        frequency: 'MONTHLY',
        startDate: dueIn3DaysStr,
        status: 'ACTIVE',
      },
    });
    assert.equal(createSipRes.status, 201);
    const sipId = createSipRes.data.sip.id;
    assert.equal(createSipRes.data.sip.totalContributions, 20000);
    assert.equal(createSipRes.data.sip.daysUntilDue, 3);

    // Check SIP Dashboard & List
    const listRes = await apiRequest('/sips', { token: token1 });
    assert.equal(listRes.status, 200);
    assert.equal(listRes.data.summary.totalActiveSips, 1);
    assert.equal(listRes.data.summary.totalMonthlySipAmount, 10000);
    assert.equal(listRes.data.summary.totalSipContributions, 20000);
    assert.equal(listRes.data.recentSipTransactions.length, 2);

    // Check SIP Details
    const detailsRes = await apiRequest(`/sips/${sipId}`, { token: token1 });
    assert.equal(detailsRes.status, 200);
    assert.equal(detailsRes.data.upcomingDates.length, 6);
    assert.equal(detailsRes.data.transactions.length, 2);

    // Test deduplicated reminder generation (running again must create 0 duplicates!)
    const firstGen = await generateUpcomingSipReminders({ advisorId: advisor1Id });
    assert.equal(firstGen.eligibleCount, 1);
    // createSipPlan already triggered initial generation, so createdCount on second run is 0!
    assert.equal(firstGen.createdCount, 0);

    const secondGen = await generateUpcomingSipReminders({ advisorId: advisor1Id });
    assert.equal(secondGen.createdCount, 0);

    const remindersRes = await apiRequest('/sips/reminders', { token: token1 });
    assert.equal(remindersRes.status, 200);
    assert.equal(remindersRes.data.reminders.length, 1);
    const reminderId = remindersRes.data.reminders[0].id;
    assert.equal(remindersRes.data.reminders[0].isRead, false);

    // Cross-advisor isolation on SIP & reminders
    const crossSip = await apiRequest(`/sips/${sipId}`, { token: token2 });
    assert.equal(crossSip.status, 404);
    const crossRead = await apiRequest(`/sips/reminders/${reminderId}/read`, {
      method: 'PATCH',
      token: token2,
    });
    assert.equal(crossRead.status, 404);

    // Mark reminder as read
    const readRes = await apiRequest(`/sips/reminders/${reminderId}/read`, {
      method: 'PATCH',
      token: token1,
    });
    assert.equal(readRes.status, 200);
    assert.equal(readRes.data.reminder.isRead, true);

    // Pause SIP plan
    const pauseRes = await apiRequest(`/sips/${sipId}/status`, {
      method: 'PATCH',
      token: token1,
      body: { status: 'PAUSED' },
    });
    assert.equal(pauseRes.status, 200);
    assert.equal(pauseRes.data.sip.status, 'PAUSED');

    const pausedOverview = await apiRequest('/sips', { token: token1 });
    assert.equal(pausedOverview.data.summary.totalActiveSips, 0);
    assert.equal(pausedOverview.data.summary.totalMonthlySipAmount, 0);

    // Resume SIP plan
    const resumeRes = await apiRequest(`/sips/${sipId}/status`, {
      method: 'PATCH',
      token: token1,
      body: { status: 'ACTIVE' },
    });
    assert.equal(resumeRes.status, 200);
    assert.equal(resumeRes.data.sip.status, 'ACTIVE');
  });
});
