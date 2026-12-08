import React, { useState, useRef, useEffect } from 'react';
import { Menu, Search, ChevronDown, User, Settings, LogOut, LogIn } from 'lucide-react';
import { useAuth } from '../../store/AuthContext';
import { useApp } from '../../store/AppContext';

const ROUTE_TITLES = {
  overview: { section: 'Dashboard', title: 'Identity Verification Overview' },
  verify: { section: 'Screening', title: 'Verify Document' },
  history: { section: 'Records', title: 'Verification History' },
  result: { section: 'Records', title: 'Verification Report' },
  standards: { section: 'Compliance', title: 'Document Standards' },
  analytics: { section: 'Insights', title: 'Analytics' },
  'audit-logs': { section: 'Compliance', title: 'Audit Logs' },
  admin: { section: 'Administration', title: 'Admin Console' },
  settings: { section: 'System', title: 'Settings' },
  support: { section: 'Resources', title: 'Help & Support' },
};

export default function Topbar({ currentRoute, onNavigate, onOpenMobileMenu, onGlobalSearch }) {
  const { user, isAuthenticated, logout, openAuthModal } = useAuth();
  const { health } = useApp();

  const [searchValue, setSearchValue] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  const meta = ROUTE_TITLES[currentRoute] || ROUTE_TITLES.overview;

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (onGlobalSearch) {
      onGlobalSearch(searchValue.trim());
    }
  };

  const statusColor =
    health.status === 'checking'
      ? 'var(--color-text-muted)'
      : health.online
      ? 'var(--color-success)'
      : 'var(--color-warning)';

  const statusText =
    health.status === 'checking'
      ? 'Checking API...'
      : health.online
      ? `API Online${health.database ? ` · ${health.database}` : ''}`
      : 'Backend Offline';

  return (
    <header
      className="no-print"
      style={{
        height: 'var(--topbar-height)',
        backgroundColor: 'var(--color-surface)',
        borderBottom: '1px solid var(--color-border)',
        padding: '0 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '16px',
        position: 'sticky',
        top: 0,
        zIndex: 50,
      }}
    >
      {/* Left: Mobile Trigger + Breadcrumb */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
        <button
          type="button"
          className="mobile-only btn btn-ghost btn-sm"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          style={{ padding: '6px' }}
        >
          <Menu size={20} />
        </button>

        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--color-text-secondary)' }}>
            <span>VerifAI</span>
            <span>/</span>
            <span>{meta.section}</span>
          </div>
          <div
            style={{
              fontSize: '15px',
              fontWeight: 600,
              color: 'var(--color-text)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {meta.title}
          </div>
        </div>
      </div>

      {/* Right: Search, System Status, User Menu */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <form
          onSubmit={handleSearchSubmit}
          className="desktop-only"
          style={{ position: 'relative', width: '240px' }}
        >
          <Search
            size={14}
            color="var(--color-text-secondary)"
            style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            type="text"
            className="input-control"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder="Search verification ID..."
            style={{ paddingLeft: '30px', height: '34px', fontSize: '12px' }}
            aria-label="Search verification history"
          />
        </form>

        {/* Real Backend Status */}
        <div
          title={
            health.online
              ? 'FastAPI backend health endpoint responded healthy'
              : 'FastAPI backend /health endpoint is currently unreachable'
          }
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '5px 10px',
            borderRadius: '999px',
            border: '1px solid var(--color-border)',
            backgroundColor: 'var(--color-surface-muted)',
            fontSize: '12px',
            fontWeight: 500,
            color: 'var(--color-text-secondary)',
            whiteSpace: 'nowrap',
          }}
        >
          <span
            style={{
              width: '7px',
              height: '7px',
              borderRadius: '50%',
              backgroundColor: statusColor,
            }}
          />
          <span>{statusText}</span>
        </div>

        {/* Profile Dropdown */}
        {isAuthenticated ? (
          <div ref={dropdownRef} style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setDropdownOpen((o) => !o)}
              className="btn btn-secondary btn-sm"
              style={{ gap: '8px', height: '34px' }}
              aria-expanded={dropdownOpen}
            >
              <User size={14} />
              <span className="desktop-only" style={{ fontSize: '12px', fontWeight: 500 }}>
                {user?.username || user?.full_name}
              </span>
              <ChevronDown size={13} color="var(--color-text-secondary)" />
            </button>

            {dropdownOpen && (
              <div
                className="surface-card"
                style={{
                  position: 'absolute',
                  right: 0,
                  top: 'calc(100% + 6px)',
                  width: '220px',
                  padding: '6px',
                  boxShadow: 'var(--shadow-md)',
                  zIndex: 200,
                }}
              >
                <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--color-border)', marginBottom: '4px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)' }}>
                    {user?.full_name}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                    {user?.email}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    onNavigate('settings');
                  }}
                  style={dropdownItemStyle}
                >
                  <Settings size={14} />
                  <span>Account & Settings</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    logout();
                  }}
                  style={{ ...dropdownItemStyle, color: 'var(--color-error)' }}
                >
                  <LogOut size={14} />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => openAuthModal('login')}
            style={{ height: '34px' }}
          >
            <LogIn size={14} />
            <span>Sign In</span>
          </button>
        )}
      </div>
    </header>
  );
}

const dropdownItemStyle = {
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '8px 10px',
  fontSize: '12px',
  fontWeight: 500,
  color: 'var(--color-text)',
  background: 'transparent',
  border: 'none',
  borderRadius: 'var(--radius-sm)',
  cursor: 'pointer',
  textAlign: 'left',
};
