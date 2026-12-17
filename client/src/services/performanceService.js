import api from './api';

export async function fetchPerformanceAnalytics({ clientId = '', range = 'ALL' } = {}) {
  const params = { range };
  if (clientId) {
    params.clientId = clientId;
  }
  const response = await api.get('/performance', { params });
  return response.data;
}
