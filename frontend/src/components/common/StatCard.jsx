import React from 'react';

export default function StatCard({ label, value, icon: Icon, helperText, tone = 'default' }) {
  const toneColors = {
    default: { bg: '#F8FAFC', color: 'var(--color-primary)' },
    blue: { bg: 'var(--color-blue-soft)', color: 'var(--color-blue)' },
    success: { bg: 'var(--color-success-bg)', color: 'var(--color-success)' },
    warning: { bg: 'var(--color-warning-bg)', color: 'var(--color-warning)' },
    error: { bg: 'var(--color-error-bg)', color: 'var(--color-error)' },
  };
  const palette = toneColors[tone] || toneColors.default;

  return (
    <div
      className="surface-card"
      style={{
        padding: '16px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text-secondary)' }}>
          {label}
        </span>
        {Icon && (
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: palette.bg,
              color: palette.color,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Icon size={16} />
          </div>
        )}
      </div>

      <div>
        <div
          className="font-mono"
          style={{
            fontSize: '26px',
            fontWeight: 600,
            color: 'var(--color-text)',
            lineHeight: 1.1,
          }}
        >
          {value}
        </div>
        {helperText && (
          <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '6px' }}>
            {helperText}
          </div>
        )}
      </div>
    </div>
  );
}
