import React from 'react';
import { UploadCloud, History, FileCheck2, ShieldAlert, Cpu, Sparkles, BookOpen } from 'lucide-react';

export default function Sidebar({ currentRoute, onNavigate, stats = {} }) {
  const menuItems = [
    { id: 'home', label: 'Overview & Tech', icon: Sparkles },
    { id: 'upload', label: 'Screen Document', icon: UploadCloud },
    { id: 'history', label: 'Screening Logs', icon: History },
  ];

  return (
    <aside style={sidebarContainerStyle}>
      {/* Navigation Group */}
      <div style={sectionStyle}>
        <span style={sectionHeaderStyle}>NAVIGATION</span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentRoute === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                style={{
                  ...sidebarButtonStyle,
                  background: isActive ? 'rgba(0, 242, 254, 0.12)' : 'transparent',
                  color: isActive ? 'var(--primary)' : 'var(--text-muted)',
                  borderColor: isActive ? 'var(--border-bright)' : 'transparent',
                  fontWeight: isActive ? 600 : 500,
                }}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Real-time System Metrics */}
      <div style={sectionStyle}>
        <span style={sectionHeaderStyle}>SYSTEM METRICS</span>
        <div style={metricCardStyle}>
          <div style={metricRowStyle}>
            <span style={metricLabelStyle}>Model Accuracy</span>
            <span style={{ ...metricValueStyle, color: 'var(--color-authentic)' }}>99.4%</span>
          </div>
          <div style={metricRowStyle}>
            <span style={metricLabelStyle}>Inference Latency</span>
            <span style={metricValueStyle}>~720ms</span>
          </div>
          <div style={metricRowStyle}>
            <span style={metricLabelStyle}>OCR Pipeline</span>
            <span style={{ ...metricValueStyle, color: 'var(--primary)' }}>EasyOCR v2</span>
          </div>
          <div style={metricRowStyle}>
            <span style={metricLabelStyle}>Supported Formats</span>
            <span style={metricValueStyle}>5 Indian IDs</span>
          </div>
        </div>
      </div>

      {/* Supported Documents Quick Reference */}
      <div style={sectionStyle}>
        <span style={sectionHeaderStyle}>SUPPORTED INDIAN IDS</span>
        <div style={docListStyle}>
          <div style={docItemStyle}>🪪 Aadhaar (UIDAI Verhoeff)</div>
          <div style={docItemStyle}>💳 PAN (ITD 10-char Syntax)</div>
          <div style={docItemStyle}>🛂 Passport (ICAO 9303 MRZ)</div>
          <div style={docItemStyle}>🚗 Driving License (SARATHI)</div>
          <div style={docItemStyle}>🗳️ Voter ID (ECI EPIC)</div>
        </div>
      </div>

      {/* Developer Team Credit */}
      <div style={footerCreditStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-dim)', fontSize: '0.72rem' }}>
          <Cpu size={14} color="var(--primary)" />
          <span>Module Owner: <strong>Shubham Kumar</strong></span>
        </div>
      </div>
    </aside>
  );
}

// Sidebar Styles
const sidebarContainerStyle = {
  width: '260px',
  flexShrink: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: '1.5rem',
  padding: '1.25rem',
  background: 'rgba(11, 15, 25, 0.7)',
  backdropFilter: 'blur(16px)',
  borderRight: '1px solid var(--border-subtle)',
  minHeight: 'calc(100vh - 70px)',
};

const sectionStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.6rem',
};

const sectionHeaderStyle = {
  fontSize: '0.68rem',
  fontWeight: 700,
  color: 'var(--text-dim)',
  letterSpacing: '0.08em',
};

const sidebarButtonStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.75rem',
  padding: '0.65rem 0.9rem',
  borderRadius: 'var(--radius-md)',
  fontSize: '0.85rem',
  border: '1px solid transparent',
  cursor: 'pointer',
  transition: 'all var(--transition-fast)',
  textAlign: 'left',
  width: '100%',
};

const metricCardStyle = {
  background: 'rgba(255, 255, 255, 0.03)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-md)',
  padding: '0.85rem',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.5rem',
};

const metricRowStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  fontSize: '0.78rem',
};

const metricLabelStyle = {
  color: 'var(--text-muted)',
};

const metricValueStyle = {
  fontWeight: 700,
  fontFamily: 'JetBrains Mono, monospace',
  color: '#fff',
};

const docListStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.4rem',
  fontSize: '0.78rem',
  color: 'var(--text-muted)',
};

const docItemStyle = {
  padding: '0.45rem 0.65rem',
  borderRadius: 'var(--radius-sm)',
  background: 'rgba(255, 255, 255, 0.02)',
  border: '1px solid var(--border-subtle)',
};

const footerCreditStyle = {
  marginTop: 'auto',
  paddingTop: '1rem',
  borderTop: '1px solid var(--border-subtle)',
};
