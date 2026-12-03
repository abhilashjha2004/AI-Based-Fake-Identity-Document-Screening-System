import { apiRequest, setStoredTokens, clearStoredTokens } from './apiClient';

export const authService = {
  async login(email, password) {
    const form = new URLSearchParams();
    form.append('username', email.trim());
    form.append('password', password);

    const tokens = await apiRequest('/api/v1/auth/login', {
      method: 'POST',
      auth: false,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });

    setStoredTokens(tokens.access_token, tokens.refresh_token);
    const user = await this.getMe();
    return { tokens, user };
  },

  async register({ email, username, full_name, password }) {
    const user = await apiRequest('/api/v1/auth/register', {
      method: 'POST',
      auth: false,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: email.trim(),
        username: username.trim(),
        full_name: full_name.trim(),
        password,
      }),
    });
    return user;
  },

  async demoLogin(role = 'user') {
    const tokens = await apiRequest('/api/v1/auth/demo', {
      method: 'POST',
      auth: false,
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role }),
    });

    setStoredTokens(tokens.access_token, tokens.refresh_token);
    const user = await this.getMe();
    return { tokens, user };
  },

  async getMe() {
    return apiRequest('/api/v1/auth/me', { method: 'GET' });
  },

  logout() {
    clearStoredTokens();
  },
};
