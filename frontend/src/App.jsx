import React, { useState, useEffect } from 'react';
import Navbar from './components/common/Navbar';
import Footer from './components/common/Footer';
import HomePage from './pages/HomePage';
import UploadPage from './pages/UploadPage';
import HistoryPage from './pages/HistoryPage';
import { ToastProvider } from './components/common/Toast';

export default function App() {
  const [currentRoute, setCurrentRoute] = useState(() => {
    const hash = window.location.hash.replace('#/', '').replace('#', '');
    if (['home', 'upload', 'history'].includes(hash)) {
      return hash;
    }
    const path = window.location.pathname.replace('/', '');
    if (['upload', 'history'].includes(path)) {
      return path;
    }
    return 'home';
  });

  // Keep route synced with hash / pushState
  useEffect(() => {
    const handlePopState = () => {
      const hash = window.location.hash.replace('#/', '').replace('#', '');
      if (['home', 'upload', 'history'].includes(hash)) {
        setCurrentRoute(hash);
      } else {
        const path = window.location.pathname.replace('/', '');
        if (['upload', 'history'].includes(path)) {
          setCurrentRoute(path);
        } else {
          setCurrentRoute('home');
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = (route) => {
    setCurrentRoute(route);
    window.location.hash = `#/${route}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderCurrentPage = () => {
    switch (currentRoute) {
      case 'upload':
        return <UploadPage onNavigate={navigateTo} />;
      case 'history':
        return <HistoryPage onNavigate={navigateTo} />;
      case 'home':
      default:
        return <HomePage onNavigate={navigateTo} />;
    }
  };

  return (
    <ToastProvider>
      <div style={appLayout}>
        <Navbar currentRoute={currentRoute} onNavigate={navigateTo} />
        <main style={mainContentStyle}>
          {renderCurrentPage()}
        </main>
        <Footer onNavigate={navigateTo} />
      </div>
    </ToastProvider>
  );
}

const appLayout = {
  display: 'flex',
  flexDirection: 'column',
  minHeight: '100vh',
};

const mainContentStyle = {
  flex: 1,
};
