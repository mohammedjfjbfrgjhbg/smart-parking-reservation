import axios from 'axios';

const raw = (import.meta.env.VITE_API_URL || '/api').trim();
const baseURL = raw.endsWith('/') ? raw.slice(0, -1) : raw;

export const api = axios.create({
  baseURL,
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('smart_parking_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    const isAuthRequest =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');

    if (status === 401 && !isAuthRequest) {
      localStorage.removeItem('smart_parking_token');
      localStorage.removeItem('smart_parking_user');
      if (!window.location.pathname.startsWith('/login')) {
        window.location.assign('/login?reason=session');
      }
    }

    const message =
      error.response?.data?.message ||
      (error.code === 'ERR_NETWORK'
        ? 'Impossible de joindre le serveur. Vérifiez votre connexion.'
        : 'Une erreur est survenue.');
    error.friendlyMessage = message;
    return Promise.reject(error);
  },
);

export function extractData(response) {
  return response.data?.data ?? response.data;
}

export function apiError(error, fallback = 'Une erreur est survenue.') {
  return error?.friendlyMessage || error?.response?.data?.message || fallback;
}
