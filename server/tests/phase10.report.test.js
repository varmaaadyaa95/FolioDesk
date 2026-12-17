const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const app = require('../src/app');
const { prisma, disconnectDatabase } = require('../src/config/db');
const reportService = require('../src/services/report.service');

let server;
let baseUrl;
const createdAdvisorEmails = [];

function extractTextFromPdfBuffer(buffer) {
  return execFileSync('/opt/homebrew/bin/pdftotext', ['-', '-'], {
    input: buffer,
    encoding: 'utf8',
  });
}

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

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/pdf')) {
    const arrayBuffer = await response.arrayBuffer();
    return {
      status: response.status,
      headers: response.headers,
      buffer: Buffer.from(arrayBuffer),
    };
  }

  const data = await response.json();
  return { status: response.status, headers: response.headers, data };
}

describe('Phase 10: PDF Report Generation', () => {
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

  it('requires authentication and enforces advisor isolation on GET /api/clients/:id/report', async () => {
    const unauth = await apiRequest('/clients/1/report');
    assert.equal(unauth.status, 401);

    const loginRes = await apiRequest('/auth/login', {
      method: 'POST',
      body: {
        email: 'ananya.sharma@wealthbridge.in',
        password: process.env.SEED_ADVISOR_PASSWORD || 'Advisor@2026!',
      },
    });
    const token1 = loginRes.data.token;
    const clientsRes = await apiRequest('/clients?search=Rohan', { token: token1 });
    const rohanId = clientsRes.data.clients[0].id;

    // Advisor 2 cannot generate report for Advisor 1's client
    const otherEmail = `phase10.adv.${Date.now()}@example.com`;
    createdAdvisorEmails.push(otherEmail);
    const otherReg = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name: 'Other Report Advisor', email: otherEmail, password: 'Password123' },
    });

    const crossReport = await apiRequest(`/clients/${rohanId}/report`, {
      token: otherReg.data.token,
    });
    assert.equal(crossReport.status, 404);
  });

  it('generates a valid PDF containing accurate client data, INR formatting, page numbers, and disclosures', async () => {
    const loginRes = await apiRequest('/auth/login', {
      method: 'POST',
      body: {
        email: 'ananya.sharma@wealthbridge.in',
        password: process.env.SEED_ADVISOR_PASSWORD || 'Advisor@2026!',
      },
    });
    const token = loginRes.data.token;
    const advisorId = loginRes.data.advisor.id;

    const clientsRes = await apiRequest('/clients?search=Rohan', { token });
    const rohanId = clientsRes.data.clients[0].id;

    // Invalid custom date range returns 400
    const badPeriod = await apiRequest(
      `/clients/${rohanId}/report?startDate=2026-12-15&endDate=2026-11-01`,
      { token }
    );
    assert.equal(badPeriod.status, 400);

    // Full PDF download via HTTP API
    const pdfRes = await apiRequest(
      `/clients/${rohanId}/report?range=ALL&valuationDate=2026-12-15`,
      { token }
    );
    assert.equal(pdfRes.status, 200);
    assert.equal(pdfRes.headers.get('content-type'), 'application/pdf');
    assert.match(
      pdfRes.headers.get('content-disposition') || '',
      /attachment; filename="portfolio-report-rohan-verma-\d{4}-\d{2}-\d{2}\.pdf"/
    );

    const pdfHeader = pdfRes.buffer.subarray(0, 5).toString('latin1');
    const pdfTail = pdfRes.buffer.subarray(pdfRes.buffer.length - 10).toString('latin1');
    assert.equal(pdfHeader, '%PDF-');
    assert.ok(pdfTail.includes('%%EOF'));

    const pdfContent = extractTextFromPdfBuffer(pdfRes.buffer);
    assert.ok(pdfContent.includes('Multi-Asset Portfolio & SIP Tracker'));
    assert.ok(pdfContent.includes('Rohan Verma'));
    assert.ok(pdfContent.includes('rohan.verma@example.com'));
    assert.ok(pdfContent.includes('Parag Parikh Flexi Cap'));
    assert.ok(pdfContent.includes('HDFC Corporate Bond'));
    assert.ok(pdfContent.includes('INR '));
    assert.ok(pdfContent.includes('Equity vs Debt Allocation'));
    assert.ok(pdfContent.includes('Valuation Methodology & Data Limitations'));
    assert.ok(pdfContent.includes('Page 1 of'));

    // Verify custom reporting period filters transaction count cleanly
    const customReport = await reportService.generateClientPdfReport(advisorId, rohanId, {
      startDate: '2026-11-01',
      endDate: '2026-12-15',
      valuationDate: new Date('2026-12-15T00:00:00Z'),
    });
    assert.equal(customReport.meta.transactionCount, 3);
    assert.equal(customReport.pdfBuffer.subarray(0, 5).toString('latin1'), '%PDF-');
  });

  it('generates a clean PDF for a client with an empty portfolio', async () => {
    const emptyEmail = `phase10.empty.${Date.now()}@example.com`;
    createdAdvisorEmails.push(emptyEmail);
    const reg = await apiRequest('/auth/register', {
      method: 'POST',
      body: { name: 'Empty Report Advisor', email: emptyEmail, password: 'Password123' },
    });
    const token = reg.data.token;

    const newClient = await apiRequest('/clients', {
      method: 'POST',
      token,
      body: {
        name: 'Fresh Client',
        email: 'fresh.client@example.com',
        phone: '+91-9898989898',
        dateOfBirth: '1995-01-20',
      },
    });

    const pdfRes = await apiRequest(`/clients/${newClient.data.client.id}/report`, { token });
    assert.equal(pdfRes.status, 200);
    assert.equal(pdfRes.buffer.subarray(0, 5).toString('latin1'), '%PDF-');
    const text = extractTextFromPdfBuffer(pdfRes.buffer);
    assert.ok(text.includes('Fresh Client'));
    assert.ok(text.includes('No investments recorded for this client.'));
  });
});
