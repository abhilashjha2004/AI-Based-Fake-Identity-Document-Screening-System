import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/authService';
import { getStoredTokens, clearStoredTokens } from '../services/apiClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState('login');

  const refreshProfile = useCallback(async () => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setUser(null);
      setIsLoading(false);
      return null;
    }

    try {
      const profile = await authService.getMe();
      setUser(profile);
      return profile;
    } catch (err) {
      if (err?.status === 401 || err?.status === 403) {
        clearStoredTokens();
        setUser(null);
      }
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = useCallback(async (email, password) => {
    const { user: profile } = await authService.login(email, password);
    setUser(profile);
    setAuthModalOpen(false);
    return profile;
  }, []);

  const demoLogin = useCallback(async (role = 'user') => {
    const { user: profile } = await authService.demoLogin(role);
    setUser(profile);
    setAuthModalOpen(false);
    return profile;
  }, []);

  const register = useCallback(async (payload) => {
    const created = await authService.register(payload);
    // Automatically sign in after registration
    const { user: profile } = await authService.login(payload.email, payload.password);
    setUser(profile || created);
    setAuthModalOpen(false);
    return profile || created;
  }, []);

  const logout = useCallback(() => {
    authService.logout();
    setUser(null);
  }, []);

  const openAuthModal = useCallback((mode = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        isLoading,
        authModalOpen,
        authModalMode,
        setAuthModalMode,
        openAuthModal,
        closeAuthModal,
        login,
        demoLogin,
        register,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
