import { api, extractData } from './api.js';

export const parkingService = {
  async list(params = {}) {
    const response = await api.get('/parkings', { params });
    return extractData(response);
  },

  async getOne(id, params = {}) {
    const response = await api.get(`/parkings/${id}`, { params });
    return extractData(response);
  },

  async getLiveBoard(id) {
    const response = await api.get(`/parkings/${id}/live`);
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

  async updateFloors(id, floors) {
    const response = await api.put(`/parkings/${id}/floors`, { floors });
    return extractData(response);
  },

  async uploadLogo(id, file) {
    const formData = new FormData();
    formData.append('logo', file);
    const response = await api.post(`/parkings/${id}/logo`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return extractData(response);
  },

  async uploadImages(id, files, caption = '') {
    const formData = new FormData();
    for (const file of files) {
      formData.append('images', file);
    }
    if (caption) formData.append('caption', caption);
    const response = await api.post(`/parkings/${id}/images`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return extractData(response);
  },

  async setCoverImage(id, url) {
    const response = await api.patch(`/parkings/${id}/images/cover`, { url });
    return extractData(response);
  },

  async deleteImage(id, url) {
    const response = await api.delete(`/parkings/${id}/images`, { data: { url } });
    return extractData(response);
  },

  async deactivate(id) {
    const response = await api.delete(`/parkings/${id}`);
    return extractData(response);
  },

  async setSpotStatus(spotId, status) {
    const response = await api.patch(`/spots/${spotId}/status`, { status });
    return extractData(response);
  },
};
