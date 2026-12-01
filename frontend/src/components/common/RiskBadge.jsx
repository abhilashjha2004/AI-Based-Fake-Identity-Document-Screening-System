import React from 'react';
import { getRiskMeta } from '../../utils/formatters';

const RISK_STYLES = {
  success: {
    bg: 'var(--color-success-bg)',
    color: 'var(--color-success)',
    border: 'var(--color-success-border)',
  },
  warning: {
    bg: 'var(--color-warning-bg)',
    color: 'var(--color-warning)',
    border: 'var(--color-warning-border)',
  },
  error: {
    bg: 'var(--color-error-bg)',
    color: 'var(--color-error)',
    border: 'var(--color-error-border)',
  },
  neutral: {
    bg: '#F8FAFC',
    color: 'var(--color-text-secondary)',
    border: 'var(--color-border)',
  },
};

export default function RiskBadge({ riskKey }) {
  const meta = getRiskMeta(riskKey);
  const style = RISK_STYLES[meta.tone] || RISK_STYLES.neutral;

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 8px',
        borderRadius: 'var(--radius-sm)',
        fontSize: '12px',
        fontWeight: 500,
        backgroundColor: style.bg,
        color: style.color,
        border: `1px solid ${style.border}`,
        whiteSpace: 'nowrap',
      }}
    >
      {meta.label}
    </span>
  );
}
