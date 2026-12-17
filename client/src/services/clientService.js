import api from './api';

export async function fetchClients(search = '') {
  const params = search.trim() ? { search: search.trim() } : {};
  const response = await api.get('/clients', { params });
  return response.data.clients;
}

export async function fetchClientById(clientId) {
  const response = await api.get(`/clients/${clientId}`);
  return response.data;
}

export async function createClient(payload) {
  const response = await api.post('/clients', payload);
  return response.data.client;
}

export async function updateClient(clientId, payload) {
  const response = await api.put(`/clients/${clientId}`, payload);
  return response.data.client;
}

export async function deleteClient(clientId) {
  const response = await api.delete(`/clients/${clientId}`);
  return response.data;
}
