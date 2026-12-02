import { api, extractData } from './api.js';

export const parkingService = {
  async list(params = {}) {
    const response = await api.get('/parkings', { params });
    return extractData(response);
  },
  async get(id) {
    const response = await api.get(`/parkings/${id}`);
    return extractData(response);
  },
  async availability(id, params) {
    const response = await api.get(`/parkings/${id}/availability`, { params });
    return extractData(response);
  },
  async create(payload) {
    const response = await api.post('/parkings', payload);
    return extractData(response);
  },
  async update(id, payload) {
    const response = await api.put(`/parkings/${id}`, payload);
    return extractData(response);
  },
  async deactivate(id) {
    const response = await api.delete(`/parkings/${id}`);
    return extractData(response);
  },
  async spots(id) {
    const response = await api.get(`/parkings/${id}/spots`);
    return extractData(response);
  },
  async createSpot(parkingId, payload) {
    const response = await api.post(`/parkings/${parkingId}/spots`, payload);
    return extractData(response);
  },
  async updateSpot(id, payload) {
    const response = await api.put(`/spots/${id}`, payload);
    return extractData(response);
  },
  async deactivateSpot(id) {
    const response = await api.delete(`/spots/${id}`);
    return extractData(response);
  },
};
