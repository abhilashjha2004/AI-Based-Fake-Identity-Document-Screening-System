import React, { useState, useEffect, useCallback } from 'react';
import { AuthProvider, useAuth } from './store/AuthContext';
import { AppProvider } from './store/AppContext';
import { ToastProvider } from './components/common/Toast';
import AppLayout from './components/layout/AppLayout';
import AuthModal from './components/auth/AuthModal';

import OverviewPage from './pages/OverviewPage';
import VerifyDocumentPage from './pages/VerifyDocumentPage';
import VerificationResultPage from './pages/VerificationResultPage';
import HistoryPage from './pages/HistoryPage';
import DocumentStandardsPage from './pages/DocumentStandardsPage';
import AnalyticsPage from './pages/AnalyticsPage';
import AuditLogsPage from './pages/AuditLogsPage';
import SettingsPage from './pages/SettingsPage';
import SupportPage from './pages/SupportPage';
import AdminPage from './pages/AdminPage';

const VALID_ROUTES = [
  'overview',
  'verify',
  'history',
  'result',
  'standards',
  'analytics',
  'audit-logs',
  'admin',
  'settings',
  'support',
];

function parseRouteFromLocation() {
  const hash = window.location.hash.replace('#/', '').replace('#', '').split('?')[0];
  if (VALID_ROUTES.includes(hash)) return hash;

  const path = window.location.pathname.replace('/', '').split('/')[0];
  if (VALID_ROUTES.includes(path)) return path;

  return 'overview';
}

function VerifAIApp() {
  const { isAuthenticated } = useAuth();
  const [currentRoute, setCurrentRoute] = useState(parseRouteFromLocation);
  const [selectedResult, setSelectedResult] = useState(null);
  const [historySearchTerm, setHistorySearchTerm] = useState('');

  useEffect(() => {
    if (!isAuthenticated) {
      setSelectedResult(null);
      setHistorySearchTerm('');
    }
  }, [isAuthenticated]);

  useEffect(() => {
    const onHashOrPop = () => {
      setCurrentRoute(parseRouteFromLocation());
    };
    window.addEventListener('popstate', onHashOrPop);
    window.addEventListener('hashchange', onHashOrPop);
    return () => {
      window.removeEventListener('popstate', onHashOrPop);
      window.removeEventListener('hashchange', onHashOrPop);
    };
  }, []);

  const navigateTo = useCallback((route) => {
    const nextRoute = VALID_ROUTES.includes(route) ? route : 'overview';
    setCurrentRoute(nextRoute);
    window.location.hash = `#/${nextRoute}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openResult = useCallback(
    (record) => {
      setSelectedResult(record);
      navigateTo('result');
    },
    [navigateTo]
  );

  const handleGlobalSearch = useCallback(
    (term) => {
      setHistorySearchTerm(term);
      navigateTo('history');
    },
    [navigateTo]
  );

  const renderPage = () => {
    switch (currentRoute) {
      case 'verify':
        return <VerifyDocumentPage onNavigate={navigateTo} onOpenResult={openResult} />;
      case 'history':
        return (
          <HistoryPage
            initialSearch={historySearchTerm}
            onNavigate={navigateTo}
            onOpenResult={openResult}
          />
        );
      case 'result':
        return (
          <VerificationResultPage
            record={selectedResult}
            onNavigate={navigateTo}
            onUpdateRecord={setSelectedResult}
          />
        );
      case 'standards':
        return <DocumentStandardsPage onNavigate={navigateTo} />;
      case 'analytics':
        return <AnalyticsPage onNavigate={navigateTo} />;
      case 'audit-logs':
        return <AuditLogsPage />;
      case 'admin':
        return <AdminPage onNavigate={navigateTo} />;
      case 'settings':
        return <SettingsPage />;
      case 'support':
        return <SupportPage onNavigate={navigateTo} />;
      case 'overview':
      default:
        return <OverviewPage onNavigate={navigateTo} onOpenResult={openResult} />;
    }
  };

  return (
    <AppLayout
      currentRoute={currentRoute}
      onNavigate={navigateTo}
      onGlobalSearch={handleGlobalSearch}
    >
      {renderPage()}
      <AuthModal />
    </AppLayout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <AppProvider>
          <VerifAIApp />
        </AppProvider>
      </ToastProvider>
    </AuthProvider>
  );
}
