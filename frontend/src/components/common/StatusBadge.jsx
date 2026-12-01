import React from 'react';
import { getStatusMeta } from '../../utils/formatters';

const TONE_STYLES = {
  success: {
    bg: 'var(--color-success-bg)',
    color: 'var(--color-success)',
    border: 'var(--color-success-border)',
    dot: 'var(--color-success)',
  },
  warning: {
    bg: 'var(--color-warning-bg)',
    color: 'var(--color-warning)',
    border: 'var(--color-warning-border)',
    dot: 'var(--color-warning)',
  },
  error: {
    bg: 'var(--color-error-bg)',
    color: 'var(--color-error)',
    border: 'var(--color-error-border)',
    dot: 'var(--color-error)',
  },
  info: {
    bg: 'var(--color-info-bg)',
    color: 'var(--color-info)',
    border: 'var(--color-info-border)',
    dot: 'var(--color-info)',
  },
  neutral: {
    bg: '#F8FAFC',
    color: 'var(--color-text-secondary)',
    border: 'var(--color-border)',
    dot: 'var(--color-text-muted)',
  },
};

export default function StatusBadge({ statusKey }) {
  const meta = getStatusMeta(statusKey);
  const style = TONE_STYLES[meta.tone] || TONE_STYLES.neutral;

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '2px 8px',
        borderRadius: '999px',
        fontSize: '12px',
        fontWeight: 500,
        backgroundColor: style.bg,
        color: style.color,
        border: `1px solid ${style.border}`,
        whiteSpace: 'nowrap',
      }}
    >
      <span
        style={{
          width: '6px',
          height: '6px',
          borderRadius: '50%',
          backgroundColor: style.dot,
        }}
      />
      {meta.label}
    </span>
  );
}
