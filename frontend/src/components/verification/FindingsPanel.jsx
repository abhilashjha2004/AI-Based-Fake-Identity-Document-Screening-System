import React from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';

export default function FindingsPanel({ record }) {
  if (!record) return null;

  const indicators = Array.isArray(record.fraud_indicators) ? record.fraud_indicators : [];
  const errors = Array.isArray(record.validation_errors) ? record.validation_errors : [];
  const summary = record.assessment_summary || null;
  const uncertainties = Array.isArray(summary?.ocr_uncertainties) ? summary.ocr_uncertainties : [];
  const riskBreakdown = summary?.risk_breakdown || null;
  const flaggedIndicators = indicators.filter((ind) => ind.detected);

  return (
    <div className="surface-card" style={{ padding: '20px' }}>
      <h2 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--color-text)', marginBottom: '4px' }}>
        Findings, Risk Breakdown & Warnings
      </h2>
      <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginBottom: '12px' }}>
        Component-level assessment from OCR, format validation, algorithmic checksum, and tampering analysis.
      </p>

      {record.has_screening_result && summary?.verdict_reason && (
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
            padding: '12px 14px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: summary.manual_review_recommended ? 'var(--color-warning-bg)' : 'var(--color-surface-muted)',
            border: `1px solid ${summary.manual_review_recommended ? 'var(--color-warning-border)' : 'var(--color-border)'}`,
            fontSize: '12.5px',
            color: 'var(--color-text)',
            marginBottom: '12px',
          }}
        >
          <Info size={16} color={summary.manual_review_recommended ? 'var(--color-warning)' : 'var(--color-blue)'} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <div style={{ fontWeight: 600, marginBottom: '2px' }}>
              {summary.outcome_label || 'Automated Assessment'}
            </div>
            <div style={{ color: 'var(--color-text-secondary)' }}>{summary.verdict_reason}</div>
          </div>
        </div>
      )}

      {record.has_screening_result && riskBreakdown && (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-surface-muted)',
            border: '1px solid var(--color-border)',
            marginBottom: '12px',
          }}
        >
          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text)', marginBottom: '8px' }}>
            Risk Score Component Breakdown (Total: {riskBreakdown.total_risk_percent ?? 0}/100)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px', fontSize: '12px' }}>
            <div>Visual Tampering: <strong className="font-mono">+{riskBreakdown.tampering_component ?? 0}</strong></div>
            <div>Format Rules: <strong className="font-mono">+{riskBreakdown.format_component ?? 0}</strong></div>
            <div>Checksum Check: <strong className="font-mono">+{riskBreakdown.checksum_component ?? 0}</strong></div>
            <div>Layout Keywords: <strong className="font-mono">+{riskBreakdown.layout_mismatch_component ?? 0}</strong></div>
            <div>OCR Uncertainty: <strong className="font-mono">+{riskBreakdown.ocr_anomaly_component ?? 0}</strong></div>
          </div>
        </div>
      )}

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
      ) : flaggedIndicators.length === 0 && errors.length === 0 && uncertainties.length === 0 ? (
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
          <span>No suspicious tampering indicators, format errors, or OCR uncertainties were reported.</span>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {uncertainties.map((note, idx) => (
            <div
              key={`unc-${idx}`}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                padding: '12px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-surface-muted)',
                border: '1px solid var(--color-border)',
              }}
            >
              <Info size={16} color="var(--color-blue)" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)' }}>
                  OCR Uncertainty / Capture Notice
                </div>
                <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
                  {note}
                </p>
              </div>
            </div>
          ))}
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
