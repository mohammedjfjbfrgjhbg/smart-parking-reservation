import { api, extractData } from './api.js';

export const reservationService = {
  async create(payload) {
    const response = await api.post('/reservations', payload);
    return extractData(response).reservation;
  },
  async mine(params = {}) {
    const response = await api.get('/reservations/me', { params });
    return extractData(response);
  },
  async all(params = {}) {
    const response = await api.get('/reservations', { params });
    return response.data;
  },
  async cancel(id) {
    const response = await api.patch(`/reservations/${id}/cancel`);
    return extractData(response).reservation;
  },
};
