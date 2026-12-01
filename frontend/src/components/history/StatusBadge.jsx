import React from 'react';
import { CheckCircle2, AlertTriangle, AlertOctagon, Clock } from 'lucide-react';

export default function StatusBadge({ verdict, size = 'normal' }) {
  const getBadgeConfig = () => {
    switch (verdict?.toLowerCase()) {
      case 'authentic':
        return {
          label: 'AUTHENTIC',
          icon: CheckCircle2,
          color: 'var(--color-authentic)',
          bg: 'var(--color-authentic-bg)',
          border: 'var(--color-authentic-border)',
        };
      case 'fake':
        return {
          label: 'FAKE / FORGED',
          icon: AlertOctagon,
          color: 'var(--color-fake)',
          bg: 'var(--color-fake-bg)',
          border: 'var(--color-fake-border)',
        };
      case 'suspicious':
        return {
          label: 'SUSPICIOUS',
          icon: AlertTriangle,
          color: 'var(--color-suspicious)',
          bg: 'var(--color-suspicious-bg)',
          border: 'var(--color-suspicious-border)',
        };
      case 'processing':
      case 'pending':
        return {
          label: 'PROCESSING',
          icon: Clock,
          color: 'var(--primary)',
          bg: 'rgba(0, 242, 254, 0.1)',
          border: 'var(--border-bright)',
        };
      default:
        return {
          label: 'UNKNOWN',
          icon: Clock,
          color: 'var(--text-dim)',
          bg: 'rgba(255, 255, 255, 0.05)',
          border: 'var(--border-subtle)',
        };
    }
  };

  const config = getBadgeConfig();
  const Icon = config.icon;

  const isSmall = size === 'small';

  return (
    <span
      className="badge"
      style={{
        backgroundColor: config.bg,
        borderColor: config.border,
        color: config.color,
        border: '1px solid',
        fontSize: isSmall ? '0.65rem' : '0.72rem',
        padding: isSmall ? '0.15rem 0.5rem' : '0.25rem 0.65rem',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.35rem',
      }}
    >
      <Icon size={isSmall ? 12 : 14} color={config.color} />
      <span>{config.label}</span>
    </span>
  );
}
