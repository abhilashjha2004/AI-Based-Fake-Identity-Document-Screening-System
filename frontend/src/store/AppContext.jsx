import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { healthService } from '../services/healthService';
import { documentService } from '../services/documentService';
import { screeningService } from '../services/screeningService';
import { mergeVerificationRecords } from '../utils/analytics';
import { useAuth } from './AuthContext';

const AppContext = createContext(null);

const TYPE_HINTS_KEY = 'verifai_doc_type_hints_v1';
const PREFS_KEY = 'verifai_preferences_v1';

function readJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function AppProvider({ children }) {
  const { isAuthenticated, user } = useAuth();

  const [health, setHealth] = useState({
    online: false,
    status: 'checking',
    database: null,
    checkedAt: null,
  });

  const [records, setRecords] = useState([]);
  const [isLoadingRecords, setIsLoadingRecords] = useState(false);
  const [recordsError, setRecordsError] = useState(null);

  const [typeHints, setTypeHints] = useState(() => readJsonStorage(TYPE_HINTS_KEY, {}));
  const [preferences, setPreferences] = useState(() =>
    readJsonStorage(PREFS_KEY, {
      maskSensitiveByDefault: true,
      compactTableDensity: false,
    })
  );

  // In-memory preview object URLs for files uploaded in the current browser session
  const [sessionPreviewUrls, setSessionPreviewUrls] = useState({});

  // Current-session activity events (never persisted as fake backend audit logs)
  const [sessionEvents, setSessionEvents] = useState([]);

  const logSessionEvent = useCallback(
    (eventType, verificationId, details) => {
      setSessionEvents((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: new Date().toISOString(),
          event: eventType,
          verificationId: verificationId || '—',
          user: user?.email || 'Current Session',
          details,
        },
        ...prev,
      ]);
    },
    [user?.email]
  );

  const refreshHealth = useCallback(async () => {
    const status = await healthService.checkHealth();
    setHealth({
      ...status,
      checkedAt: new Date().toISOString(),
    });
    return status;
  }, []);

  useEffect(() => {
    refreshHealth();
    const interval = setInterval(refreshHealth, 30000);
    return () => clearInterval(interval);
  }, [refreshHealth]);

  const setDocumentTypeHint = useCallback((docId, docType) => {
    if (!docId || !docType) return;
    setTypeHints((prev) => {
      const next = { ...prev, [docId]: docType };
      try {
        localStorage.setItem(TYPE_HINTS_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  }, []);

  const registerSessionPreview = useCallback((docId, file) => {
    if (!docId || !file) return;
    const url = URL.createObjectURL(file);
    setSessionPreviewUrls((prev) => ({
      ...prev,
      [docId]: { url, mimeType: file.type, name: file.name },
    }));
  }, []);

  const updatePreferences = useCallback((partial) => {
    setPreferences((prev) => {
      const next = { ...prev, ...partial };
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const fetchRecords = useCallback(async () => {
    if (!isAuthenticated) {
      setRecords([]);
      setRecordsError(null);
      setIsLoadingRecords(false);
      return [];
    }

    setIsLoadingRecords(true);
    setRecordsError(null);

    try {
      const [docsRes, screeningRes] = await Promise.all([
        documentService.listDocuments(1, 100),
        screeningService.getScreeningHistory(1, 100).catch(() => ({ items: [] })),
      ]);

      const merged = mergeVerificationRecords(
        docsRes?.items || [],
        screeningRes?.items || [],
        typeHints
      );
      setRecords(merged);
      return merged;
    } catch (err) {
      setRecordsError(err.message || 'Failed to load verification records.');
      return [];
    } finally {
      setIsLoadingRecords(false);
    }
  }, [isAuthenticated, typeHints]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  return (
    <AppContext.Provider
      value={{
        health,
        refreshHealth,
        records,
        isLoadingRecords,
        recordsError,
        fetchRecords,
        setDocumentTypeHint,
        sessionPreviewUrls,
        registerSessionPreview,
        preferences,
        updatePreferences,
        sessionEvents,
        logSessionEvent,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within AppProvider');
  }
  return ctx;
}
