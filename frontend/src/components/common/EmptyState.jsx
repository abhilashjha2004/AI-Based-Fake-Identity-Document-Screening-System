import React from 'react';
import { FileSearch } from 'lucide-react';

export default function EmptyState({
  icon: Icon = FileSearch,
  title = 'No data available',
  description,
  action,
}) {
  return (
    <div
      className="surface-card"
      style={{
        padding: '40px 24px',
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '12px',
      }}
    >
      <div
        style={{
          width: '44px',
          height: '44px',
          borderRadius: 'var(--radius-lg)',
          backgroundColor: 'var(--color-surface-muted)',
          border: '1px solid var(--color-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--color-text-secondary)',
        }}
      >
        <Icon size={20} />
      </div>
      <div>
        <h3 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--color-text)' }}>
          {title}
        </h3>
        {description && (
          <p
            style={{
              fontSize: '13px',
              color: 'var(--color-text-secondary)',
              marginTop: '4px',
              maxWidth: '460px',
            }}
          >
            {description}
          </p>
        )}
      </div>
      {action && <div style={{ marginTop: '4px' }}>{action}</div>}
    </div>
  );
}
