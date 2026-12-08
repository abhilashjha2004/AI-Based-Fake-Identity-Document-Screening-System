import React from 'react';
import {
  LayoutDashboard,
  FilePlus2,
  History,
  BookOpen,
  BarChart3,
  ClipboardList,
  Settings,
  ShieldAlert,
  HelpCircle,
  LogOut,
  LogIn,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { useAuth } from '../../store/AuthContext';

export const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'verify', label: 'Verify Document', icon: FilePlus2 },
  { id: 'history', label: 'Verification History', icon: History },
  { id: 'standards', label: 'Document Standards', icon: BookOpen },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'audit-logs', label: 'Audit Logs', icon: ClipboardList },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function BrandLogo() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

export default function Sidebar({
  currentRoute,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) {
  const { user, isAuthenticated, isAdmin, logout, openAuthModal } = useAuth();

  const handleNavClick = (id) => {
    onNavigate(id);
    if (onCloseMobile) onCloseMobile();
  };

  const sidebarContent = (isMobile = false) => {
    const isCompact = !isMobile && collapsed;

    return (
      <aside
        aria-label="Primary Sidebar"
        style={{
          width: isCompact ? 'var(--sidebar-collapsed-width)' : 'var(--sidebar-width)',
          height: '100%',
          backgroundColor: 'var(--color-primary)',
          color: '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          borderRight: '1px solid rgba(255, 255, 255, 0.08)',
          transition: 'width 0.18s ease',
        }}
      >
        {/* Brand Area */}
        <div
          style={{
            height: 'var(--topbar-height)',
            padding: isCompact ? '0 16px' : '0 16px 0 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: isCompact ? 'center' : 'space-between',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            flexShrink: 0,
          }}
        >
          <button
            type="button"
            onClick={() => handleNavClick('overview')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              background: 'transparent',
              border: 'none',
              color: '#FFFFFF',
              cursor: 'pointer',
              textAlign: 'left',
              padding: 0,
            }}
          >
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-blue)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <BrandLogo />
            </div>
            {!isCompact && (
              <div>
                <div style={{ fontSize: '15px', fontWeight: 700, letterSpacing: '-0.01em', lineHeight: 1.2 }}>
                  VerifAI
                </div>
                <div style={{ fontSize: '11px', color: '#94A3B8', lineHeight: 1.2 }}>
                  Identity Verification Platform
                </div>
              </div>
            )}
          </button>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              style={iconControlStyle}
            >
              <X size={18} />
            </button>
          ) : (
            !isCompact && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                style={iconControlStyle}
              >
                <ChevronLeft size={16} />
              </button>
            )
          )}
        </div>

        {/* Expand button when collapsed */}
        {isCompact && (
          <div style={{ padding: '12px 16px 4px', display: 'flex', justifyContent: 'center' }}>
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              style={iconControlStyle}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}

        {/* Navigation Links */}
        <nav style={{ flex: 1, padding: '16px 12px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {[
            ...NAV_ITEMS,
            ...(isAdmin ? [{ id: 'admin', label: 'Admin Console', icon: ShieldAlert }] : []),
          ].map((item) => {
            const Icon = item.icon;
            const active =
              currentRoute === item.id ||
              (item.id === 'history' && currentRoute === 'result');

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                title={isCompact ? item.label : undefined}
                aria-current={active ? 'page' : undefined}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: isCompact ? 'center' : 'flex-start',
                  gap: '12px',
                  width: '100%',
                  padding: isCompact ? '10px' : '9px 12px',
                  borderRadius: 'var(--radius-md)',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: active ? 600 : 500,
                  backgroundColor: active ? 'var(--color-blue)' : 'transparent',
                  color: active ? '#FFFFFF' : '#CBD5E1',
                  transition: 'background-color 0.12s ease, color 0.12s ease',
                  textAlign: 'left',
                }}
              >
                <Icon size={17} style={{ flexShrink: 0 }} />
                {!isCompact && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Bottom Support & User Profile */}
        <div
          style={{
            padding: '12px',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <button
            type="button"
            onClick={() => handleNavClick('support')}
            title={isCompact ? 'Help & Support' : undefined}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: isCompact ? 'center' : 'flex-start',
              gap: '12px',
              width: '100%',
              padding: isCompact ? '10px' : '8px 12px',
              borderRadius: 'var(--radius-md)',
              border: 'none',
              cursor: 'pointer',
              fontSize: '13px',
              fontWeight: 500,
              backgroundColor: currentRoute === 'support' ? 'rgba(255,255,255,0.12)' : 'transparent',
              color: '#CBD5E1',
            }}
          >
            <HelpCircle size={17} style={{ flexShrink: 0 }} />
            {!isCompact && <span>Help & Support</span>}
          </button>

          {isAuthenticated ? (
            <div
              style={{
                padding: isCompact ? '8px' : '10px 12px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'rgba(255, 255, 255, 0.06)',
                display: 'flex',
                flexDirection: isCompact ? 'column' : 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '999px',
                    backgroundColor: '#2563EB',
                    color: '#FFFFFF',
                    fontSize: '12px',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {(user?.full_name || user?.username || 'U').slice(0, 2).toUpperCase()}
                </div>
                {!isCompact && (
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '12px',
                        fontWeight: 600,
                        color: '#FFFFFF',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {user?.full_name || user?.username}
                    </div>
                    <span
                      style={{
                        display: 'inline-block',
                        fontSize: '10px',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        padding: '1px 6px',
                        borderRadius: '4px',
                        backgroundColor: 'rgba(255, 255, 255, 0.14)',
                        color: '#E2E8F0',
                        marginTop: '2px',
                      }}
                    >
                      {user?.role || 'user'}
                    </span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={logout}
                title="Logout"
                aria-label="Logout"
                style={iconControlStyle}
              >
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                openAuthModal('login');
                if (onCloseMobile) onCloseMobile();
              }}
              className="btn btn-primary btn-sm"
              style={{ width: '100%' }}
            >
              <LogIn size={14} />
              {!isCompact && <span>Sign In</span>}
            </button>
          )}
        </div>
      </aside>
    );
  };

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <div
        className="desktop-only no-print"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          bottom: 0,
          zIndex: 100,
        }}
      >
        {sidebarContent(false)}
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1500,
            backgroundColor: 'rgba(15, 23, 42, 0.5)',
            display: 'flex',
          }}
          onClick={onCloseMobile}
        >
          <div style={{ height: '100%' }} onClick={(e) => e.stopPropagation()}>
            {sidebarContent(true)}
          </div>
        </div>
      )}
    </>
  );
}

const iconControlStyle = {
  background: 'transparent',
  border: 'none',
  color: '#CBD5E1',
  cursor: 'pointer',
  padding: '6px',
  borderRadius: '4px',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};
