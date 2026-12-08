import { apiRequest } from './apiClient';

export const screeningService = {
  async analyzeDocument(docId, { signal } = {}) {
    return apiRequest(
      `/api/v1/screening/analyze?doc_id=${encodeURIComponent(docId)}`,
      {
        method: 'POST',
        signal,
      }
    );
  },

  async getScreeningResult(resultId) {
    return apiRequest(`/api/v1/screening/result/${encodeURIComponent(resultId)}`, {
      method: 'GET',
    });
  },

  async getScreeningHistory(page = 1, limit = 50) {
    return apiRequest(`/api/v1/screening/history?page=${page}&limit=${limit}`, {
      method: 'GET',
    });
  },

  async getScreeningStats() {
    return apiRequest('/api/v1/screening/stats', {
      method: 'GET',
    });
  },
};

export const adminService = {
  async getSystemStats() {
    return apiRequest('/api/v1/admin/stats', { method: 'GET' });
  },

  async listUsers(page = 1, limit = 20) {
    return apiRequest(`/api/v1/admin/users?page=${page}&limit=${limit}`, { method: 'GET' });
  },

  async updateUser(userId, payload) {
    return apiRequest(`/api/v1/admin/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },

  async listAllDocuments(page = 1, limit = 50) {
    return apiRequest(`/api/v1/admin/documents?page=${page}&limit=${limit}`, { method: 'GET' });
  },

  async listFlaggedDocuments() {
    return apiRequest('/api/v1/admin/documents/flagged', { method: 'GET' });
  },
};
