import api from './api';

export async function fetchInvestments(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );
  const response = await api.get('/investments', { params: cleanParams });
  return response.data.investments;
}

export async function fetchInvestmentById(investmentId) {
  const response = await api.get(`/investments/${investmentId}`);
  return response.data;
}

export async function createInvestment(payload) {
  const response = await api.post('/investments', payload);
  return response.data.investment;
}

export async function updateInvestment(investmentId, payload) {
  const response = await api.put(`/investments/${investmentId}`, payload);
  return response.data.investment;
}

export async function deleteInvestment(investmentId) {
  const response = await api.delete(`/investments/${investmentId}`);
  return response.data;
}

export async function fetchTransactions(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );
  const response = await api.get('/transactions', { params: cleanParams });
  return response.data.transactions;
}

export async function createTransaction(payload) {
  const response = await api.post('/transactions', payload);
  return response.data;
}
