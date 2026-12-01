import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

export default function ErrorState({
  title = 'Unable to load data',
  message,
  onRetry,
}) {
  return (
    <div
      className="surface-card"
      role="alert"
      style={{
        padding: '24px',
        borderColor: 'var(--color-error-border)',
        backgroundColor: 'var(--color-error-bg)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: '16px',
        flexWrap: 'wrap',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
        <AlertCircle size={20} color="var(--color-error)" style={{ marginTop: '2px', flexShrink: 0 }} />
        <div>
          <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-error)' }}>
            {title}
          </h3>
          {message && (
            <p style={{ fontSize: '13px', color: 'var(--color-text)', marginTop: '4px' }}>
              {message}
            </p>
          )}
        </div>
      </div>

      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          <RefreshCw size={14} />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}
