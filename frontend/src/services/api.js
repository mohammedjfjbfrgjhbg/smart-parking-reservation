import axios from 'axios';

function resolveApiBaseUrl() {
  const raw = (import.meta.env.VITE_API_URL || '/api').trim();
  const isRemoteClient =
    typeof window !== 'undefined' &&
    !['localhost', '127.0.0.1'].includes(window.location.hostname);
  // When accessed from a phone (LAN IP or HTTPS tunnel), route through same-origin Vite proxy
  if (isRemoteClient && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(raw)) {
    return '/api';
  }
  return raw.endsWith('/') ? raw.slice(0, -1) : raw;
}

const baseURL = resolveApiBaseUrl();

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
