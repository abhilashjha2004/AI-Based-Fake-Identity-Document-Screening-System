import { apiFetchBlob, apiRequest, uploadFileWithProgress } from './apiClient';

export const documentService = {
  async uploadDocument(file, { documentType = 'unknown', onProgress, onRegisterCancel } = {}) {
    const formData = new FormData();
    formData.append('file', file);
    if (documentType) {
      formData.append('document_type', documentType);
    }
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

  async getDocumentFileUrl(docId, { signal } = {}) {
    return apiFetchBlob(`/api/v1/documents/${encodeURIComponent(docId)}/file`, { signal });
  },

  async deleteDocument(docId) {
    return apiRequest(`/api/v1/documents/${encodeURIComponent(docId)}`, {
      method: 'DELETE',
    });
  },
};
