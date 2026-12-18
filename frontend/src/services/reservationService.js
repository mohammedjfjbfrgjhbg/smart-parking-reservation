import { api, extractData } from './api.js';

export const reservationService = {
  async create({ parkingId, floor, spotId, userLat, userLng, etaMinutes }) {
    const payload = { parkingId, floor };
    if (spotId) payload.spotId = spotId;
    if (Number.isFinite(userLat) && Number.isFinite(userLng)) {
      payload.userLat = userLat;
      payload.userLng = userLng;
    }
    if (Number.isFinite(etaMinutes)) {
      payload.etaMinutes = etaMinutes;
    }
    const response = await api.post('/reservations', payload);
    return extractData(response).reservation;
  },

  async pingGps(id, { lat, lng, trafficDelay = false, remainingEtaMinutes, forceEvaluateExpiry = false }) {
    const payload = { lat, lng, trafficDelay, forceEvaluateExpiry };
    if (Number.isFinite(remainingEtaMinutes)) {
      payload.remainingEtaMinutes = remainingEtaMinutes;
    }
    const response = await api.post(`/reservations/${id}/gps-ping`, payload);
    return extractData(response);
  },

  async listMine(params = {}) {
    const response = await api.get('/reservations/me', { params });
    return extractData(response);
  },

  async mine(params = {}) {
    return this.listMine(params);
  },

  async listAll(params = {}) {
    const response = await api.get('/reservations', { params });
    return response.data;
  },

  async all(params = {}) {
    return this.listAll(params);
  },

  async cancel(id) {
    const response = await api.patch(`/reservations/${id}/cancel`);
    return extractData(response).reservation;
  },

  async checkIn(id) {
    const response = await api.patch(`/reservations/${id}/check-in`);
    return extractData(response).reservation;
  },

  async reassign(id, spotId) {
    const response = await api.patch(`/reservations/${id}/reassign`, { spotId });
    return extractData(response).reservation;
  },

  async checkOut(id) {
    const response = await api.patch(`/reservations/${id}/check-out`);
    return extractData(response).reservation;
  },

  async scanQr(code) {
    const response = await api.post('/reservations/scan', { code });
    return extractData(response);
  },
};
