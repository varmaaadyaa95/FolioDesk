import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'mapt_token';
export const ADVISOR_STORAGE_KEY = 'mapt_advisor';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url || '';
    const isAuthAttempt =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');

    if (error.response?.status === 401 && !isAuthAttempt) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(ADVISOR_STORAGE_KEY);
      window.dispatchEvent(new Event('auth:unauthorized'));
    }

    const normalizedError = new Error(
      error.response?.data?.message ||
        error.response?.data?.database?.error ||
        error.message ||
        'Unable to reach backend API'
    );
    normalizedError.status = error.response?.status;
    normalizedError.data = error.response?.data;
    normalizedError.details = error.response?.data?.details || null;
    return Promise.reject(normalizedError);
  }
);

export default api;
