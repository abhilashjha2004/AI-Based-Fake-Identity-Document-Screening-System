import { API_BASE_URL } from './apiClient';

export const healthService = {
  async checkHealth() {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);
    try {
      const res = await fetch(`${API_BASE_URL}/health`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (!res.ok) {
        return { online: false, status: 'degraded', database: null };
      }
      const data = await res.json();
      return {
        online: data?.status === 'healthy',
        status: data?.status || 'unknown',
        database: data?.database || null,
      };
    } catch {
      clearTimeout(timeoutId);
      return { online: false, status: 'offline', database: null };
    }
  },
};
