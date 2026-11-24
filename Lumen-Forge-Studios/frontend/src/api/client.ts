import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// ─── Request interceptor: attach JWT ─────────────────────────
apiClient.interceptors.request.use((config) => {
  const token =
    localStorage.getItem('lumen_token') ||
    localStorage.getItem('lf_token') ||
    localStorage.getItem('pulsecast_token');
  if (token && token !== 'undefined' && token !== 'null') {
    config.headers['Authorization'] = `Bearer ${token}`;
  }
  return config;
});

// ─── Response interceptor: handle 401 ────────────────────────
apiClient.interceptors.response.use(
  (res) => res,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('lf_token');
      localStorage.removeItem('lumen_token');
      localStorage.removeItem('pulsecast_token');
      localStorage.removeItem('lf_user');
      localStorage.removeItem('lumen_user');
      const path = window.location.pathname;
      if (
        path.startsWith('/dashboard') ||
        (path.startsWith('/admin') && path !== '/console') ||
        (path.startsWith('/console') && path !== '/console')
      ) {
        window.location.href = (path.startsWith('/admin') || path.startsWith('/console')) ? '/console' : '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
