import React from 'react';
import { Loader2, X } from 'lucide-react';

export default function ScreeningProgress({
  stage,
  uploadPercent,
  message,
  onCancel,
  canCancel = false,
}) {
  return (
    <div
      className="surface-card"
      role="status"
      aria-live="polite"
      style={{
        padding: '16px 20px',
        borderColor: 'var(--color-blue-border)',
        backgroundColor: 'var(--color-blue-soft)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Loader2 size={18} color="var(--color-blue)" className="animate-spin" />
          <div>
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)' }}>
              {message || 'Submitting document to VerifAI backend...'}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
              {stage === 'uploading'
                ? `Uploading file payload (${uploadPercent}%)`
                : 'Submitting screening request to /api/v1/screening/analyze'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {stage === 'uploading' && (
            <span className="font-mono" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-blue)' }}>
              {uploadPercent}%
            </span>
          )}
          {canCancel && onCancel && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onCancel}>
              <X size={13} />
              <span>Cancel</span>
            </button>
          )}
        </div>
      </div>

      {stage === 'uploading' && (
        <div
          style={{
            marginTop: '12px',
            height: '6px',
            width: '100%',
            backgroundColor: '#DBEAFE',
            borderRadius: '999px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${uploadPercent}%`,
              backgroundColor: 'var(--color-blue)',
              transition: 'width 0.15s ease',
            }}
          />
        </div>
      )}
    </div>
  );
}
