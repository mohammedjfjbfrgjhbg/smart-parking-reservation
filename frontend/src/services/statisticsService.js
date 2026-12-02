import { api, extractData } from './api.js';

export const statisticsService = {
  async get(params = {}) {
    const response = await api.get('/statistics', { params });
    return extractData(response);
  },
};
