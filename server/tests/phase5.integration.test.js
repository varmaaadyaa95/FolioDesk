const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');
const { prisma, disconnectDatabase } = require('../src/config/db');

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

describe('Phase 5: Investment & Transaction Management APIs', () => {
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

  it('rejects unauthenticated requests to investments and transactions APIs', async () => {
    const invRes = await apiRequest('/investments');
    assert.equal(invRes.status, 401);

    const txRes = await apiRequest('/transactions');
    assert.equal(txRes.status, 401);
  });

  it('creates, updates, searches, filters, sorts investments and computes redemption holdings accurately', async () => {
    const advisor1Email = `phase5.adv1.${Date.now()}@example.com`;
    const advisor2Email = `phase5.adv2.${Date.now()}@example.com`;
    createdAdvisorEmails.push(advisor1Email, advisor2Email);

    const reg1 = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name: 'Advisor Alpha', email: advisor1Email, password: 'Password123' },
    });
    const reg2 = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name: 'Advisor Beta', email: advisor2Email, password: 'Password123' },
    });

    const token1 = reg1.data.token;
    const token2 = reg2.data.token;

    const clientRes = await apiRequest('/clients', {
      method: 'POST',
      token: token1,
      body: {
        name: 'Aarav Kulkarni',
        email: 'aarav.k@example.com',
        phone: '+91-9876543210',
        dateOfBirth: '1990-02-14',
      },
    });
    assert.equal(clientRes.status, 201);
    const clientId = clientRes.data.client.id;

    // Advisor 2 cannot create an investment for Advisor 1's client
    const crossCreate = await apiRequest('/investments', {
      method: 'POST',
      token: token2,
      body: {
        clientId,
        investmentName: 'Cross Advisor Fund',
        category: 'EQUITY',
        assetType: 'Large Cap Mutual Fund',
      },
    });
    assert.equal(crossCreate.status, 404);

    // Validation check
    const invalidInv = await apiRequest('/investments', {
      method: 'POST',
      token: token1,
      body: {
        clientId,
        investmentName: 'X',
        category: 'CRYPTO',
        assetType: '',
      },
    });
    assert.equal(invalidInv.status, 400);

    const uniqueEquityName = `Test Equity Growth ${Date.now()}`;
    const uniqueDebtName = `Test Corporate Debt ${Date.now()}`;
    createdAssetNames.push(uniqueEquityName, uniqueDebtName);

    const createEq = await apiRequest('/investments', {
      method: 'POST',
      token: token1,
      body: {
        clientId,
        investmentName: uniqueEquityName,
        category: 'EQUITY',
        assetType: 'Flexi Cap Mutual Fund',
        folioNumber: 'EQ-1001',
      },
    });
    assert.equal(createEq.status, 201);
    const eqId = createEq.data.investment.id;

    const createDebt = await apiRequest('/investments', {
      method: 'POST',
      token: token1,
      body: {
        clientId,
        investmentName: uniqueDebtName,
        category: 'DEBT',
        assetType: 'Corporate Bond Fund',
      },
    });
    assert.equal(createDebt.status, 201);
    const debtId = createDebt.data.investment.id;

    // Record invalid transaction (negative amount)
    const badTx = await apiRequest('/transactions', {
      method: 'POST',
      token: token1,
      body: {
        clientId,
        investmentId: eqId,
        transactionType: 'PURCHASE',
        transactionDate: '2026-10-01',
        amount: '-500',
        units: '10',
        pricePerUnit: '50',
      },
    });
    assert.equal(badTx.status, 400);

    // Purchase 1000 units @ 100 = 100,000
    const tx1 = await apiRequest('/transactions', {
      method: 'POST',
      token: token1,
      body: {
        clientId,
        investmentId: eqId,
        transactionType: 'PURCHASE',
        transactionDate: '2026-10-01',
        amount: '100000.00',
        units: '1000.000000',
        pricePerUnit: '100.0000',
      },
    });
    assert.equal(tx1.status, 201);

    // SIP 200 units @ 125 = 25,000 -> total 1200 units, cost 125,000, current price 125 -> value 150,000, gain 25,000
    const tx2 = await apiRequest(`/investments/${eqId}/transactions`, {
      method: 'POST',
      token: token1,
      body: {
        transactionType: 'SIP',
        transactionDate: '2026-11-01',
        amount: '25000.00',
        units: '200.000000',
        pricePerUnit: '125.0000',
      },
    });
    assert.equal(tx2.status, 201);
    assert.equal(tx2.data.investment.totalUnits, 1200);
    assert.equal(tx2.data.investment.totalInvestedAmount, 125000);
    assert.equal(tx2.data.investment.currentValue, 150000);
    assert.equal(tx2.data.investment.gainLoss, 25000);

    // Reject over-redemption (1500 > 1200 available)
    const overRedeem = await apiRequest('/transactions', {
      method: 'POST',
      token: token1,
      body: {
        clientId,
        investmentId: eqId,
        transactionType: 'REDEMPTION',
        transactionDate: '2026-12-01',
        amount: '195000.00',
        units: '1500.000000',
        pricePerUnit: '130.0000',
      },
    });
    assert.equal(overRedeem.status, 400);

    // Redeem 300 units @ 130 = 39,000 -> remaining 900 units, cost basis = 900 * (125000/1200) = 93,750
    // currentValue = 900 * 130 = 117,000, gainLoss = 23,250
    const tx3 = await apiRequest('/transactions', {
      method: 'POST',
      token: token1,
      body: {
        clientId,
        investmentId: eqId,
        transactionType: 'REDEMPTION',
        transactionDate: '2026-12-01',
        amount: '39000.00',
        units: '300.000000',
        pricePerUnit: '130.0000',
      },
    });
    assert.equal(tx3.status, 201);
    assert.equal(tx3.data.investment.totalUnits, 900);
    assert.equal(tx3.data.investment.totalInvestedAmount, 93750);
    assert.equal(tx3.data.investment.currentValue, 117000);
    assert.equal(tx3.data.investment.gainLoss, 23250);

    // Update investment metadata without touching historical transactions
    const updateRes = await apiRequest(`/investments/${eqId}`, {
      method: 'PUT',
      token: token1,
      body: {
        investmentName: uniqueEquityName,
        category: 'EQUITY',
        assetType: 'Flexi Cap Mutual Fund',
        folioNumber: 'EQ-1001-UPDATED',
      },
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.data.investment.folioNumber, 'EQ-1001-UPDATED');
    assert.equal(updateRes.data.investment.transactionCount, 3);

    // View individual investment & verify transaction history preserved
    const detailRes = await apiRequest(`/investments/${eqId}`, { token: token1 });
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.data.transactions.length, 3);

    // Cross-advisor isolation
    const crossGet = await apiRequest(`/investments/${eqId}`, { token: token2 });
    assert.equal(crossGet.status, 404);

    // Filter & sort investments
    const eqOnly = await apiRequest('/investments?category=EQUITY&sortBy=currentValue&sortOrder=desc', {
      token: token1,
    });
    assert.equal(eqOnly.status, 200);
    assert.equal(eqOnly.data.investments.length, 1);
    assert.equal(eqOnly.data.investments[0].id, eqId);

    const searchDebt = await apiRequest(`/investments?search=${encodeURIComponent(uniqueDebtName)}`, {
      token: token1,
    });
    assert.equal(searchDebt.data.investments.length, 1);
    assert.equal(searchDebt.data.investments[0].id, debtId);

    // Filter & sort transactions
    const sipOnly = await apiRequest('/transactions?transactionType=SIP&sortBy=amount&sortOrder=asc', {
      token: token1,
    });
    assert.equal(sipOnly.status, 200);
    assert.equal(sipOnly.data.transactions.length, 1);
    assert.equal(sipOnly.data.transactions[0].amount, 25000);

    // Verify historical transactions cannot be deleted or overwritten via API
    const txId = sipOnly.data.transactions[0].id;
    const deleteTxRes = await apiRequest(`/transactions/${txId}`, {
      method: 'DELETE',
      token: token1,
    });
    assert.equal(deleteTxRes.status, 404);
  });
});
