import api from './api';

export async function fetchAdvisorAllocation(clientId = '') {
  const params = clientId ? { clientId } : {};
  const response = await api.get('/allocation', { params });
  return response.data;
}

export async function fetchClientAllocation(clientId) {
  const response = await api.get(`/clients/${clientId}/allocation`);
  return response.data;
}
