import { apiRequest, uploadFileWithProgress } from './apiClient';

export const documentService = {
  async uploadDocument(file, { onProgress, onRegisterCancel } = {}) {
    const formData = new FormData();
    formData.append('file', file);
    return uploadFileWithProgress('/api/v1/documents/upload', formData, {
      onProgress,
      onRegisterCancel,
    });
  },

  async listDocuments(page = 1, limit = 50) {
    return apiRequest(`/api/v1/documents/?page=${page}&limit=${limit}`, {
      method: 'GET',
    });
  },

  async getDocument(docId) {
    return apiRequest(`/api/v1/documents/${encodeURIComponent(docId)}`, {
      method: 'GET',
    });
  },

  async deleteDocument(docId) {
    return apiRequest(`/api/v1/documents/${encodeURIComponent(docId)}`, {
      method: 'DELETE',
    });
  },
};
