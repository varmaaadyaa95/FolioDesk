import api from './api';

export async function fetchDashboardOverview() {
  const response = await api.get('/dashboard');
  return response.data;
}
