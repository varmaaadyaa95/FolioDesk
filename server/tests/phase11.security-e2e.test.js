const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const app = require('../src/app');
const errorHandler = require('../src/middleware/errorHandler');
const env = require('../src/config/env');
const { prisma, disconnectDatabase } = require('../src/config/db');

let server;
let baseUrl;
const createdAdvisorEmails = [];
const createdAssetNames = [];

async function apiRequest(path, { method = 'GET', token = null, body = null, headers: extraHeaders = {} } = {}) {
  const headers = { 'Content-Type': 'application/json', ...extraHeaders };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/pdf')) {
    const buffer = Buffer.from(await response.arrayBuffer());
    return { status: response.status, headers: response.headers, buffer };
  }

  const data = await response.json();
  return { status: response.status, headers: response.headers, data };
}

describe('Phase 11: Security & Full End-to-End Platform Verification', () => {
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

  it('enforces security headers, CORS allowlist, health check, and production error masking', async () => {
    const allowedOrigin = env.clientOrigins[0] || 'http://localhost:5173';
    const healthRes = await apiRequest('/health', {
      headers: { Origin: allowedOrigin },
    });
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.data.status, 'ok');
    assert.equal(healthRes.data.database.status, 'connected');

    assert.equal(healthRes.headers.get('x-powered-by'), null);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthRes.headers.get('x-frame-options'), 'DENY');
    assert.equal(healthRes.headers.get('access-control-allow-origin'), allowedOrigin);

    const blockedCorsRes = await apiRequest('/health', {
      headers: { Origin: 'https://evil-untrusted-origin.example.com' },
    });
    assert.equal(blockedCorsRes.headers.get('access-control-allow-origin'), null);

    // Verify errorHandler masks internal 500 messages and stacks in production
    const originalEnv = env.nodeEnv;
    env.nodeEnv = 'production';
    let capturedStatus = null;
    let capturedBody = null;
    const mockRes = {
      status(code) {
        capturedStatus = code;
        return this;
      },
      json(payload) {
        capturedBody = payload;
      },
    };
    errorHandler(new Error('Sensitive DB detail'), {}, mockRes, () => {});
    env.nodeEnv = originalEnv;

    assert.equal(capturedStatus, 500);
    assert.equal(capturedBody.message, 'Internal server error');
    assert.equal(capturedBody.stack, undefined);
  });

  it('completes a full end-to-end advisor workflow across all modules', async () => {
    const email = `e2e.advisor.${Date.now()}@example.com`;
    createdAdvisorEmails.push(email);

    // 1. Register & Login
    const regRes = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name: 'E2E Advisor', email, password: 'Password123' },
    });
    assert.equal(regRes.status, 201);

    const loginRes = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password: 'Password123' },
    });
    assert.equal(loginRes.status, 200);
    const token = loginRes.data.token;

    // 2. Client CRUD
    const clientCreate = await apiRequest('/clients', {
      method: 'POST',
      token,
      body: {
        name: 'Karan Deshmukh',
        email: 'karan.deshmukh@example.com',
        phone: '+91-9822334455',
        dateOfBirth: '1988-08-19',
      },
    });
    assert.equal(clientCreate.status, 201);
    const clientId = clientCreate.data.client.id;

    // 3. Create Equity & Debt Investments
    const eqAsset = `E2E Equity Fund ${Date.now()}`;
    const debtAsset = `E2E Debt Bond ${Date.now()}`;
    createdAssetNames.push(eqAsset, debtAsset);

    const eqInv = await apiRequest('/investments', {
      method: 'POST',
      token,
      body: {
        clientId,
        investmentName: eqAsset,
        category: 'EQUITY',
        assetType: 'Flexi Cap Mutual Fund',
        folioNumber: 'E2E-EQ-1',
      },
    });
    const debtInv = await apiRequest('/investments', {
      method: 'POST',
      token,
      body: {
        clientId,
        investmentName: debtAsset,
        category: 'DEBT',
        assetType: 'Corporate Bond Fund',
        folioNumber: 'E2E-DB-1',
      },
    });
    assert.equal(eqInv.status, 201);
    assert.equal(debtInv.status, 201);

    // 4. Record Purchase, SIP, and Partial Redemption
    await apiRequest('/transactions', {
      method: 'POST',
      token,
      body: {
        clientId,
        investmentId: eqInv.data.investment.id,
        transactionType: 'PURCHASE',
        transactionDate: '2025-12-01',
        amount: '100000.00',
        units: '1000.000000',
        pricePerUnit: '100.0000',
      },
    });
    await apiRequest('/transactions', {
      method: 'POST',
      token,
      body: {
        clientId,
        investmentId: eqInv.data.investment.id,
        transactionType: 'SIP',
        transactionDate: '2026-06-01',
        amount: '20000.00',
        units: '181.818182',
        pricePerUnit: '110.0000',
      },
    });
    await apiRequest('/transactions', {
      method: 'POST',
      token,
      body: {
        clientId,
        investmentId: debtInv.data.investment.id,
        transactionType: 'PURCHASE',
        transactionDate: '2026-01-01',
        amount: '50000.00',
        units: '1000.000000',
        pricePerUnit: '50.0000',
      },
    });

    // 5. Create SIP Plan & Verify Deduplicated Reminder
    const dueSoon = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const sipRes = await apiRequest('/sips', {
      method: 'POST',
      token,
      body: {
        clientId,
        investmentId: eqInv.data.investment.id,
        installmentAmount: '20000.00',
        frequency: 'MONTHLY',
        startDate: dueSoon,
        status: 'ACTIVE',
      },
    });
    assert.equal(sipRes.status, 201);

    const remCheck = await apiRequest('/sips/reminders/check', { method: 'POST', token });
    assert.equal(remCheck.status, 200);
    assert.equal(remCheck.data.createdCount, 0);
    assert.equal(remCheck.data.reminders.length, 1);

    // 6. Dashboard, Performance (XIRR/CAGR), Allocation & Analytics
    const dashRes = await apiRequest('/dashboard', { token });
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.data.summary.totalClients, 1);
    assert.equal(dashRes.data.summary.totalInvestedAmount, 170000);

    const perfRes = await apiRequest(`/clients/${clientId}/performance`, { token });
    assert.equal(perfRes.status, 200);
    assert.equal(perfRes.data.valuationComplete, true);
    assert.equal(perfRes.data.xirr.calculable, true);
    assert.equal(perfRes.data.cagr.applicable, false);

    const allocRes = await apiRequest(`/clients/${clientId}/allocation`, { token });
    assert.equal(allocRes.status, 200);
    assert.equal(
      Math.round((allocRes.data.equityPercentage + allocRes.data.debtPercentage) * 100) / 100,
      100
    );

    const analyticsRes = await apiRequest('/performance?range=ALL', { token });
    assert.equal(analyticsRes.status, 200);
    assert.ok(analyticsRes.data.monthlyInvestmentHistory.length >= 2);

    // 7. PDF Report Generation & Content Check
    const pdfRes = await apiRequest(`/clients/${clientId}/report?range=ALL`, { token });
    assert.equal(pdfRes.status, 200);
    assert.equal(pdfRes.headers.get('content-type'), 'application/pdf');
    const text = execFileSync('/opt/homebrew/bin/pdftotext', ['-', '-'], {
      input: pdfRes.buffer,
      encoding: 'utf8',
    });
    assert.ok(text.includes('Karan Deshmukh'));
    assert.ok(text.includes(eqAsset));
    assert.ok(text.includes('INR '));
  });
});
