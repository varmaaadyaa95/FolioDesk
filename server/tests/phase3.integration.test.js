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

describe('Phase 3: Authentication and Client Management APIs', () => {
  before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    baseUrl = `http://127.0.0.1:${address.port}/api`;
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

  it('rejects unauthenticated access to protected endpoints', async () => {
    const clientsRes = await apiRequest('/clients');
    assert.equal(clientsRes.status, 401);

    const meRes = await apiRequest('/auth/me');
    assert.equal(meRes.status, 401);

    const logoutRes = await apiRequest('/auth/logout', { method: 'POST' });
    assert.equal(logoutRes.status, 401);
  });

  it('validates registration inputs and hashes password in PostgreSQL', async () => {
    const invalidRes = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name: 'A', email: 'not-an-email', password: 'short' },
    });
    assert.equal(invalidRes.status, 400);
    assert.ok(invalidRes.data.details.name);
    assert.ok(invalidRes.data.details.email);
    assert.ok(invalidRes.data.details.password);

    const testEmail = `phase3.advisor.${Date.now()}@example.com`;
    createdAdvisorEmails.push(testEmail);

    const regRes = await apiRequest('/auth/register', {
      method: 'POST',
      body: {
        name: 'Priya Menon',
        email: testEmail,
        password: 'Password123',
      },
    });
    assert.equal(regRes.status, 201);
    assert.ok(regRes.data.token);
    assert.equal(regRes.data.advisor.email, testEmail);
    assert.equal(regRes.data.advisor.passwordHash, undefined);

    const dbUser = await prisma.user.findUnique({ where: { email: testEmail } });
    assert.ok(dbUser.passwordHash.startsWith('$2b$'));
    assert.notEqual(dbUser.passwordHash, 'Password123');

    const dupRes = await apiRequest('/auth/register', {
      method: 'POST',
      body: {
        name: 'Duplicate Advisor',
        email: testEmail,
        password: 'Password123',
      },
    });
    assert.equal(dupRes.status, 409);
  });

  it('authenticates advisor login, enforces advisor isolation, and supports full client CRUD', async () => {
    const advisorOneEmail = `advisor1.${Date.now()}@example.com`;
    const advisorTwoEmail = `advisor2.${Date.now()}@example.com`;
    createdAdvisorEmails.push(advisorOneEmail, advisorTwoEmail);

    const reg1 = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name: 'Advisor One', email: advisorOneEmail, password: 'Password123' },
    });
    const reg2 = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name: 'Advisor Two', email: advisorTwoEmail, password: 'Password123' },
    });

    assert.equal(reg1.status, 201);
    assert.equal(reg2.status, 201);

    const wrongLogin = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: advisorOneEmail, password: 'WrongPassword1' },
    });
    assert.equal(wrongLogin.status, 401);

    const login1 = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: advisorOneEmail, password: 'Password123' },
    });
    assert.equal(login1.status, 200);
    const token1 = login1.data.token;
    const token2 = reg2.data.token;

    const meRes = await apiRequest('/auth/me', { token: token1 });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data.advisor.email, advisorOneEmail);

    const badClientRes = await apiRequest('/clients', {
      method: 'POST',
      token: token1,
      body: { name: 'X', email: 'bad', phone: '12', dateOfBirth: '2099-01-01' },
    });
    assert.equal(badClientRes.status, 400);

    const createClientRes = await apiRequest('/clients', {
      method: 'POST',
      token: token1,
      body: {
        name: 'Siddharth Rao',
        email: 'siddharth.rao@example.com',
        phone: '+91-9900112233',
        dateOfBirth: '1991-06-15',
      },
    });
    assert.equal(createClientRes.status, 201);
    const clientId = createClientRes.data.client.id;

    // Advisor 1 can search by name, email, or phone
    const searchByName = await apiRequest('/clients?search=Siddharth', { token: token1 });
    assert.equal(searchByName.status, 200);
    assert.equal(searchByName.data.clients.length, 1);

    const searchByPhone = await apiRequest('/clients?search=990011', { token: token1 });
    assert.equal(searchByPhone.data.clients.length, 1);

    // Advisor 2 cannot see, view, update, or delete Advisor 1's client
    const advisor2List = await apiRequest('/clients', { token: token2 });
    assert.equal(advisor2List.status, 200);
    assert.equal(advisor2List.data.clients.length, 0);

    const crossGet = await apiRequest(`/clients/${clientId}`, { token: token2 });
    assert.equal(crossGet.status, 404);

    const crossPut = await apiRequest(`/clients/${clientId}`, {
      method: 'PUT',
      token: token2,
      body: {
        name: 'Hijack Attempt',
        email: 'hijack@example.com',
        phone: '+91-9900112233',
        dateOfBirth: '1991-06-15',
      },
    });
    assert.equal(crossPut.status, 404);

    const crossDelete = await apiRequest(`/clients/${clientId}`, {
      method: 'DELETE',
      token: token2,
    });
    assert.equal(crossDelete.status, 404);

    // Advisor 1 updates client
    const updateRes = await apiRequest(`/clients/${clientId}`, {
      method: 'PUT',
      token: token1,
      body: {
        name: 'Siddharth K. Rao',
        email: 'siddharth.k@example.com',
        phone: '+91-9900112244',
        dateOfBirth: '1991-06-15',
      },
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.data.client.name, 'Siddharth K. Rao');

    // Advisor 1 deletes client
    const deleteRes = await apiRequest(`/clients/${clientId}`, {
      method: 'DELETE',
      token: token1,
    });
    assert.equal(deleteRes.status, 200);

    const afterDelete = await apiRequest(`/clients/${clientId}`, { token: token1 });
    assert.equal(afterDelete.status, 404);

    const logoutRes = await apiRequest('/auth/logout', { method: 'POST', token: token1 });
    assert.equal(logoutRes.status, 200);
  });

  it('computes real portfolio summary and investment history for seeded advisor clients', async () => {
    const loginRes = await apiRequest('/auth/login', {
      method: 'POST',
      body: {
        email: 'ananya.sharma@wealthbridge.in',
        password: process.env.SEED_ADVISOR_PASSWORD || 'Advisor@2026!',
      },
    });
    assert.equal(loginRes.status, 200);
    const token = loginRes.data.token;

    const listRes = await apiRequest('/clients?search=Rohan', { token });
    assert.equal(listRes.status, 200);
    assert.equal(listRes.data.clients.length, 1);

    const rohanId = listRes.data.clients[0].id;
    const detailsRes = await apiRequest(`/clients/${rohanId}`, { token });
    assert.equal(detailsRes.status, 200);
    assert.equal(detailsRes.data.summary.totalInvestments, 2);
    assert.equal(detailsRes.data.summary.activeSipCount, 2);
    assert.ok(detailsRes.data.summary.totalInvestedAmount > 0);
    assert.ok(detailsRes.data.summary.currentPortfolioValue > 0);
    assert.equal(detailsRes.data.investmentHistory.length, 8);
  });
});
