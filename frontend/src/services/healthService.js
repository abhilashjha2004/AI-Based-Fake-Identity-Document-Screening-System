import { API_BASE_URL } from './apiClient';

const HEALTH_TIMEOUT_MS = 45000;

export const healthService = {
  async checkHealth() {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);
    try {
      const res = await fetch(`${API_BASE_URL}/health`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      let data = null;
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        data = await res.json().catch(() => null);
      }
      if (!res.ok || !data) {
        return {
          online: false,
          status: data?.status || 'degraded',
          database: data?.database || null,
        };
      }
      return {
        online: data.status === 'healthy' && data.connected !== false,
        status: data.status || 'unknown',
        database: data.database || null,
      };
    } catch {
      clearTimeout(timeoutId);
      return { online: false, status: 'offline', database: null };
    }
  },
};
