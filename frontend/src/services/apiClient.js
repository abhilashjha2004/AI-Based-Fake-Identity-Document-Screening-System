// Centralized HTTP Client for VerifAI Backend APIs

const ACCESS_TOKEN_KEY = 'verifai_access_token';
const REFRESH_TOKEN_KEY = 'verifai_refresh_token';

export const API_BASE_URL = (
  import.meta.env?.VITE_API_URL ||
  import.meta.env?.VITE_API_BASE_URL ||
  ''
)
  .trim()
  .replace(/\/+$/, '');

export function getStoredTokens() {
  try {
    return {
      accessToken: sessionStorage.getItem(ACCESS_TOKEN_KEY) || localStorage.getItem(ACCESS_TOKEN_KEY),
      refreshToken: sessionStorage.getItem(REFRESH_TOKEN_KEY) || localStorage.getItem(REFRESH_TOKEN_KEY),
    };
  } catch {
    return { accessToken: null, refreshToken: null };
  }
}

export function setStoredTokens(accessToken, refreshToken) {
  try {
    if (accessToken) {
      sessionStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
      localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    }
    if (refreshToken) {
      sessionStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
      localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredTokens() {
  try {
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
    sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

export class ApiError extends Error {
  constructor(message, status = 0, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

function sanitizeErrorMessage(status, detail) {
  if (status === 401) return detail || 'Authentication required. Please sign in to continue.';
  if (status === 403) return detail || 'You do not have permission to perform this action.';
  if (status === 404) return detail || 'The requested resource could not be found.';
  if (status === 409) return detail || 'A conflicting record already exists.';
  if (status === 413) return detail || 'Uploaded file exceeds the 10 MB maximum size limit.';
  if (status === 415) return detail || 'Unsupported file format. Accepted formats: JPEG, PNG, PDF.';
  if (status === 502 || status === 503 || status === 504 || status === 520) {
    return detail || 'The verification server restarted or timed out while handling the request. Please retry.';
  }
  if (status >= 500) return 'The verification server encountered an internal error. Please try again.';
  if (typeof detail === 'string' && detail.trim()) return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
  return 'Unable to complete the request.';
}

let refreshPromise = null;

async function attemptTokenRefresh() {
  const { refreshToken } = getStoredTokens();
  if (!refreshToken) return null;

  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
    })
      .then(async (res) => {
        if (!res.ok) {
          clearStoredTokens();
          return null;
        }
        const data = await res.json();
        setStoredTokens(data.access_token, data.refresh_token);
        return data.access_token;
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    headers = {},
    body,
    auth = true,
    retryOnUnauthorized = true,
    signal,
  } = options;

  const requestHeaders = { ...headers };

  if (auth) {
    const { accessToken } = getStoredTokens();
    if (accessToken) {
      requestHeaders.Authorization = `Bearer ${accessToken}`;
    }
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: requestHeaders,
      body,
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new ApiError('Request was cancelled.', 0, 'ABORTED');
    }
    throw new ApiError('Backend service is unreachable. Verify the API server is running.', 0, 'NETWORK_ERROR');
  }

  if (response.status === 401 && auth && retryOnUnauthorized) {
    const newToken = await attemptTokenRefresh();
    if (newToken) {
      return apiRequest(path, { ...options, retryOnUnauthorized: false });
    }
  }

  if (response.status === 204) {
    return null;
  }

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const message = sanitizeErrorMessage(response.status, payload?.detail);
    throw new ApiError(message, response.status);
  }

  return payload;
}

export async function apiFetchBlob(path, options = {}) {
  const { retryOnUnauthorized = true, signal } = options;
  const headers = {};
  const { accessToken } = getStoredTokens();
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'GET',
      headers,
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new ApiError('Request was cancelled.', 0, 'ABORTED');
    }
    throw new ApiError('Backend service is unreachable. Verify the API server is running.', 0, 'NETWORK_ERROR');
  }

  if (response.status === 401 && retryOnUnauthorized) {
    const newToken = await attemptTokenRefresh();
    if (newToken) {
      return apiFetchBlob(path, { retryOnUnauthorized: false, signal });
    }
  }

  if (!response.ok) {
    let detail = null;
    try {
      const data = await response.json();
      detail = data?.detail;
    } catch {
      detail = null;
    }
    throw new ApiError(sanitizeErrorMessage(response.status, detail), response.status);
  }

  const blob = await response.blob();
  return {
    url: URL.createObjectURL(blob),
    mimeType: blob.type || response.headers.get('content-type') || 'application/octet-stream',
  };
}

/**
 * Performs multipart file upload with real browser XHR progress, 401 token refresh, and cancellation.
 */
export async function uploadFileWithProgress(
  path,
  formData,
  { onProgress, onRegisterCancel, retryOnUnauthorized = true } = {}
) {
  const sendOnce = () =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE_URL}${path}`);
      xhr.timeout = 120000;

      const { accessToken } = getStoredTokens();
      if (accessToken) {
        xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
      }

      if (typeof onRegisterCancel === 'function') {
        onRegisterCancel(() => xhr.abort());
      }

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && typeof onProgress === 'function') {
          const percent = Math.round((event.loaded / event.total) * 100);
          onProgress(percent);
        }
      };

      xhr.onload = () => {
        let data = null;
        try {
          data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
        } catch {
          data = null;
        }

        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(data);
        } else {
          reject(new ApiError(sanitizeErrorMessage(xhr.status, data?.detail), xhr.status));
        }
      };

      xhr.ontimeout = () => {
        reject(
          new ApiError(
            'Upload timed out while waiting for the verification server. Please retry.',
            0,
            'TIMEOUT_ERROR'
          )
        );
      };

      xhr.onerror = () => {
        reject(
          new ApiError(
            'Unable to reach the upload server. Check backend connectivity.',
            0,
            'NETWORK_ERROR'
          )
        );
      };

      xhr.onabort = () => {
        reject(new ApiError('Upload cancelled by user.', 0, 'ABORTED'));
      };

      xhr.send(formData);
    });

  try {
    return await sendOnce();
  } catch (err) {
    if (err instanceof ApiError && err.status === 401 && retryOnUnauthorized) {
      const newToken = await attemptTokenRefresh();
      if (newToken) {
        return uploadFileWithProgress(path, formData, {
          onProgress,
          onRegisterCancel,
          retryOnUnauthorized: false,
        });
      }
    }
    throw err;
  }
}
