import { api, extractData } from './api.js';

export const authService = {
  async register(payload) {
    const response = await api.post('/auth/register', payload);
    return extractData(response);
  },
  async login(payload) {
    const response = await api.post('/auth/login', payload);
    return extractData(response);
  },
  async me() {
    const response = await api.get('/auth/me');
    return extractData(response).user;
  },
  async updateProfile(payload) {
    const response = await api.put('/profile/me', payload);
    return extractData(response).user;
  },
};
