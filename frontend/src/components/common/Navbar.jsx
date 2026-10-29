import React, { useState, useEffect } from 'react';
import { Shield, Sparkles, UploadCloud, History, Radio, Menu, X, CheckCircle, Database } from 'lucide-react';
import { documentService } from '../../services/documentService';

export default function Navbar({ currentRoute, onNavigate }) {
  const [isBackendLive, setIsBackendLive] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    const check = async () => {
      const live = await documentService.checkBackendHealth();
      if (mounted) setIsBackendLive(live);
    };
    check();
    const interval = setInterval(check, 10000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  const navLinks = [
    { id: 'home', label: 'Home', icon: Sparkles },
    { id: 'upload', label: 'Upload & Screen', icon: UploadCloud },
    { id: 'history', label: 'Audit History', icon: History },
  ];

  const handleNavClick = (route) => {
    onNavigate(route);
    setMobileMenuOpen(false);
  };

  return (
    <header style={headerStyle}>
      <div className="container" style={headerContainerStyle}>
        {/* Brand Logo */}
        <div style={brandStyle} onClick={() => handleNavClick('home')}>
          <div style={logoIconWrapperStyle}>
            <Shield size={24} color="#00f2fe" />
            <div style={logoPulseDot} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span style={brandNameStyle}>AEGIS</span>
              <span style={brandSubStyle}>// ID</span>
            </div>
            <span style={taglineStyle}>AI Identity Forgery Screener</span>
          </div>
        </div>

        {/* Desktop Navigation Links */}
        <nav style={desktopNavStyle}>
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = currentRoute === link.id;
            return (
              <button
                key={link.id}
                onClick={() => handleNavClick(link.id)}
                style={{
                  ...navButtonStyle,
                  color: isActive ? 'var(--primary)' : 'var(--text-muted)',
                  background: isActive ? 'rgba(0, 242, 254, 0.08)' : 'transparent',
                  borderColor: isActive ? 'var(--border-bright)' : 'transparent',
                }}
              >
                <Icon size={16} />
                <span>{link.label}</span>
                {isActive && <div style={activeUnderlineStyle} />}
              </button>
            );
          })}
        </nav>

        {/* Right Action & Status Badge */}
        <div style={rightActionsStyle}>
          {/* Engine Status */}
          <div style={statusBadgeStyle} title={isBackendLive ? "Connected to FastAPI Backend at :8000" : "Running on Edge AI Simulator Engine"}>
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: isBackendLive ? 'var(--color-authentic)' : 'var(--primary)',
                boxShadow: isBackendLive ? '0 0 8px var(--color-authentic)' : '0 0 8px var(--primary)',
                display: 'inline-block',
              }}
            />
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
              {isBackendLive ? 'FastAPI Backend Live' : 'AI Neural Engine Ready'}
            </span>
          </div>

          <button
            className="btn btn-primary btn-sm"
            onClick={() => handleNavClick('upload')}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <UploadCloud size={16} />
            <span>Screen Document</span>
          </button>

          {/* Mobile Menu Toggle */}
          <button
            style={mobileToggleStyle}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div style={mobileDrawerStyle}>
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = currentRoute === link.id;
            return (
              <button
                key={link.id}
                onClick={() => handleNavClick(link.id)}
                style={{
                  ...mobileNavButtonStyle,
                  color: isActive ? 'var(--primary)' : 'var(--text-main)',
                  background: isActive ? 'rgba(0, 242, 254, 0.1)' : 'transparent',
                }}
              >
                <Icon size={18} />
                <span>{link.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}

// Inline Styles for Navbar
const headerStyle = {
  position: 'sticky',
  top: 0,
  zIndex: 1000,
  backgroundColor: 'rgba(6, 9, 19, 0.85)',
  backdropFilter: 'blur(20px)',
  WebkitBackdropFilter: 'blur(20px)',
  borderBottom: '1px solid var(--border-subtle)',
};

const headerContainerStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  height: '70px',
};

const brandStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.75rem',
  cursor: 'pointer',
  userSelect: 'none',
};

const logoIconWrapperStyle = {
  position: 'relative',
  width: '40px',
  height: '40px',
  borderRadius: '10px',
  background: 'linear-gradient(135deg, rgba(0, 242, 254, 0.15) 0%, rgba(139, 92, 246, 0.15) 100%)',
  border: '1px solid var(--border-bright)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  boxShadow: '0 0 15px var(--primary-glow)',
};

const logoPulseDot = {
  position: 'absolute',
  top: '4px',
  right: '4px',
  width: '6px',
  height: '6px',
  borderRadius: '50%',
  backgroundColor: 'var(--primary)',
  boxShadow: '0 0 6px var(--primary)',
};

const brandNameStyle = {
  fontSize: '1.25rem',
  fontWeight: 800,
  letterSpacing: '0.05em',
  color: '#fff',
};

const brandSubStyle = {
  fontSize: '0.9rem',
  fontWeight: 700,
  color: 'var(--primary)',
  fontFamily: 'JetBrains Mono, monospace',
};

const taglineStyle = {
  fontSize: '0.68rem',
  color: 'var(--text-dim)',
  letterSpacing: '0.02em',
  marginTop: '-2px',
};

const desktopNavStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.5rem',
};

const navButtonStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.5rem',
  padding: '0.55rem 1rem',
  borderRadius: 'var(--radius-md)',
  fontSize: '0.875rem',
  fontWeight: 600,
  border: '1px solid transparent',
  cursor: 'pointer',
  transition: 'all var(--transition-fast)',
  position: 'relative',
};

const activeUnderlineStyle = {
  position: 'absolute',
  bottom: '-1px',
  left: '20%',
  right: '20%',
  height: '2px',
  backgroundColor: 'var(--primary)',
  borderRadius: '2px',
  boxShadow: '0 0 8px var(--primary)',
};

const rightActionsStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '1rem',
};

const statusBadgeStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.5rem',
  padding: '0.4rem 0.8rem',
  borderRadius: 'var(--radius-pill)',
  background: 'rgba(255, 255, 255, 0.04)',
  border: '1px solid var(--border-subtle)',
};

const mobileToggleStyle = {
  display: 'none',
  background: 'transparent',
  border: 'none',
  color: 'var(--text-main)',
  cursor: 'pointer',
};

const mobileDrawerStyle = {
  padding: '1rem',
  background: 'var(--bg-card-active)',
  borderBottom: '1px solid var(--border-subtle)',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.5rem',
};

const mobileNavButtonStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.75rem',
  padding: '0.75rem 1rem',
  borderRadius: 'var(--radius-md)',
  border: 'none',
  fontSize: '0.95rem',
  fontWeight: 600,
  textAlign: 'left',
  cursor: 'pointer',
};
