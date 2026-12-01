import React from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';

export default function FindingsPanel({ record }) {
  if (!record) return null;

  const indicators = Array.isArray(record.fraud_indicators) ? record.fraud_indicators : [];
  const errors = Array.isArray(record.validation_errors) ? record.validation_errors : [];
  const flaggedIndicators = indicators.filter((ind) => ind.detected);

  return (
    <div className="surface-card" style={{ padding: '20px' }}>
      <h2 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--color-text)', marginBottom: '4px' }}>
        Findings & Warnings
      </h2>
      <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginBottom: '12px' }}>
        Suspicious manipulation indicators and validation errors reported by the screening pipeline.
      </p>

      {!record.has_screening_result ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
            padding: '14px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-surface-muted)',
            border: '1px solid var(--color-border)',
            fontSize: '13px',
            color: 'var(--color-text-secondary)',
          }}
        >
          <Info size={16} color="var(--color-blue)" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>
            This document is currently stored with status <strong>{record.status || 'pending'}</strong>.
            No automated ML findings have been recorded yet because the backend ML inference pipeline
            has not produced a screening result for this document.
          </span>
        </div>
      ) : flaggedIndicators.length === 0 && errors.length === 0 ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '14px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-success-bg)',
            border: '1px solid var(--color-success-border)',
            fontSize: '13px',
            color: 'var(--color-success)',
          }}
        >
          <CheckCircle2 size={16} />
          <span>No suspicious tampering indicators or validation errors were reported.</span>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {flaggedIndicators.map((ind, idx) => (
            <div
              key={`ind-${idx}`}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                padding: '12px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-warning-bg)',
                border: '1px solid var(--color-warning-border)',
              }}
            >
              <AlertTriangle size={16} color="var(--color-warning)" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)', textTransform: 'capitalize' }}>
                    {String(ind.type || 'Indicator').replace(/_/g, ' ')}
                  </span>
                  {typeof ind.score === 'number' && (
                    <span className="font-mono" style={{ fontSize: '11px', color: 'var(--color-warning)', fontWeight: 600 }}>
                      Score: {(ind.score * 100).toFixed(0)}%
                    </span>
                  )}
                </div>
                {ind.description && (
                  <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
                    {ind.description}
                  </p>
                )}
              </div>
            </div>
          ))}

          {errors.map((err, idx) => (
            <div
              key={`err-${idx}`}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                padding: '12px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-error-bg)',
                border: '1px solid var(--color-error-border)',
              }}
            >
              <AlertTriangle size={16} color="var(--color-error)" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-error)', textTransform: 'capitalize' }}>
                  {String(err.field || 'Validation Error').replace(/_/g, ' ')}
                </div>
                <p style={{ fontSize: '12px', color: 'var(--color-text)', marginTop: '2px' }}>
                  {err.error || JSON.stringify(err)}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
