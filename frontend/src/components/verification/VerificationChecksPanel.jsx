import React from 'react';
import { Info, CheckCircle2, Clock } from 'lucide-react';

export default function VerificationChecksPanel({ standard }) {
  if (!standard) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '8px',
          padding: '10px 12px',
          backgroundColor: 'var(--color-info-bg)',
          border: '1px solid var(--color-info-border)',
          borderRadius: 'var(--radius-md)',
          fontSize: '12px',
          color: 'var(--color-text)',
        }}
      >
        <Info size={15} color="var(--color-blue)" style={{ flexShrink: 0, marginTop: '2px' }} />
        <span>
          Checks listed below reflect the actual modules configured for{' '}
          <strong>{standard.name}</strong>. File upload and persistence are live; automated OCR
          and CNN/ViT inference run once the backend ML worker is connected.
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
        {standard.checks.map((check) => {
          const isRuleReady = check.status === 'supported_rule';
          return (
            <div
              key={check.id}
              style={{
                padding: '12px 14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-border)',
                backgroundColor: 'var(--color-surface-muted)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)' }}>
                  {check.name}
                </span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '11px',
                    fontWeight: 500,
                    padding: '2px 7px',
                    borderRadius: '4px',
                    backgroundColor: isRuleReady ? 'var(--color-success-bg)' : '#F1F5F9',
                    color: isRuleReady ? 'var(--color-success)' : 'var(--color-text-secondary)',
                    border: `1px solid ${isRuleReady ? 'var(--color-success-border)' : 'var(--color-border)'}`,
                  }}
                >
                  {isRuleReady ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                  <span>{isRuleReady ? 'Rule Defined' : 'Pipeline Pending'}</span>
                </span>
              </div>
              <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', lineHeight: 1.45 }}>
                {check.description}
              </p>
              <div style={{ fontSize: '11px', color: 'var(--color-text-muted)' }}>{check.detail}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
