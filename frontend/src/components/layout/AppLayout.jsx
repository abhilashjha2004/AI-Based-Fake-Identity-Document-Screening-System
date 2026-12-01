import React, { useState } from 'react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';

export default function AppLayout({
  currentRoute,
  onNavigate,
  onGlobalSearch,
  children,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: 'var(--color-bg)' }}>
      <Sidebar
        currentRoute={currentRoute}
        onNavigate={onNavigate}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div
        className="print-full-width main-shell"
        style={{
          flex: 1,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          marginLeft: collapsed ? 'var(--sidebar-collapsed-width)' : 'var(--sidebar-width)',
          transition: 'margin-left 0.18s ease',
        }}
      >
        <Topbar
          currentRoute={currentRoute}
          onNavigate={onNavigate}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onGlobalSearch={onGlobalSearch}
        />

        <main
          style={{
            flex: 1,
            padding: '24px',
            maxWidth: '1360px',
            width: '100%',
            margin: '0 auto',
          }}
        >
          {children}
        </main>
      </div>

      <style>{`
        @media (max-width: 960px) {
          .main-shell {
            margin-left: 0 !important;
          }
        }
        @media (max-width: 640px) {
          .main-shell main {
            padding: 16px !important;
          }
        }
      `}</style>
    </div>
  );
}
