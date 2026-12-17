import api from './api';

export async function registerAdvisor(payload) {
  const response = await api.post('/auth/register', payload);
  return response.data;
}

export async function loginAdvisor(payload) {
  const response = await api.post('/auth/login', payload);
  return response.data;
}

export async function logoutAdvisor() {
  const response = await api.post('/auth/logout');
  return response.data;
}

export async function fetchCurrentAdvisor() {
  const response = await api.get('/auth/me');
  return response.data;
}
