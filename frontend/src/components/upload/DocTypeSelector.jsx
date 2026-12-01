import React from 'react';
import { DOCUMENT_TYPES } from '../../services/mockData';
import { Sparkles, CreditCard, FileCheck, Compass, Car, Vote } from 'lucide-react';

const iconMap = {
  Sparkles,
  CreditCard,
  FileCheck,
  Compass,
  Car,
  Vote
};

export default function DocTypeSelector({ selectedType, onSelectType }) {
  return (
    <div style={containerStyle}>
      <div style={headerStyle}>
        <span style={labelStyle}>STEP 1: SELECT DOCUMENT TYPE (OR USE AUTO-DETECT)</span>
        <span style={hintStyle}>MobileNetV3 will automatically identify the format if Auto-Detect is enabled</span>
      </div>

      <div style={gridStyle}>
        {DOCUMENT_TYPES.map((type) => {
          const Icon = iconMap[type.icon] || CreditCard;
          const isSelected = selectedType === type.id;
          return (
            <div
              key={type.id}
              onClick={() => onSelectType(type.id)}
              style={{
                ...cardStyle,
                borderColor: isSelected ? 'var(--primary)' : 'var(--border-subtle)',
                background: isSelected ? 'rgba(0, 242, 254, 0.08)' : 'rgba(15, 23, 42, 0.65)',
                boxShadow: isSelected ? '0 0 16px var(--primary-glow)' : 'none',
              }}
            >
              <div style={topRowStyle}>
                <div
                  style={{
                    ...iconBoxStyle,
                    borderColor: isSelected ? 'var(--primary)' : 'var(--border-subtle)',
                    background: isSelected ? 'rgba(0, 242, 254, 0.15)' : 'rgba(255, 255, 255, 0.03)',
                  }}
                >
                  <Icon size={18} color={isSelected ? 'var(--primary)' : 'var(--text-muted)'} />
                </div>
                <span
                  className="badge"
                  style={{
                    fontSize: '0.62rem',
                    background: 'rgba(255, 255, 255, 0.04)',
                    color: isSelected ? 'var(--primary)' : 'var(--text-dim)',
                  }}
                >
                  {type.badge}
                </span>
              </div>

              <div>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#fff', marginBottom: '3px' }}>
                  {type.name}
                </h4>
                <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                  {type.description}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const containerStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.85rem',
  marginBottom: '1.5rem',
};

const headerStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '0.5rem',
};

const labelStyle = {
  fontSize: '0.72rem',
  fontWeight: 700,
  letterSpacing: '0.06em',
  color: 'var(--text-dim)',
};

const hintStyle = {
  fontSize: '0.75rem',
  color: 'var(--text-dim)',
};

const gridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(3, 1fr)',
  gap: '0.85rem',
};

const cardStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.75rem',
  padding: '1rem',
  borderRadius: 'var(--radius-lg)',
  border: '1px solid',
  cursor: 'pointer',
  transition: 'all var(--transition-fast)',
};

const topRowStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};

const iconBoxStyle = {
  width: '32px',
  height: '32px',
  borderRadius: 'var(--radius-sm)',
  border: '1px solid',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};
