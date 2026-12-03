import React, { useState } from 'react';
import { ChevronDown, ChevronRight, CheckCircle2, XCircle, AlertTriangle, MinusCircle } from 'lucide-react';

function buildChecklistRows(record) {
  if (!record) return [];

  const hasResult = Boolean(record.has_screening_result);
  const hasOcr = Boolean(record.ocr_fields && Object.keys(record.ocr_fields).length > 0);
  const validationErrors = Array.isArray(record.validation_errors) ? record.validation_errors : [];
  const fraudIndicators = Array.isArray(record.fraud_indicators) ? record.fraud_indicators : [];

  const tamperingTypes = new Set([
    'metadata_software_anomaly',
    'ela_compression_anomaly',
    'low_resolution_recapture',
    'deep_visual_tampering',
    'forensic_feature_classifier',
  ]);
  const tamperingDetected = fraudIndicators.some(
    (f) => f.detected && tamperingTypes.has(String(f.type || '').toLowerCase())
  );

  const rows = [
    {
      id: 'ocr',
      check: 'OCR Extraction',
      result: !hasResult ? 'Not Executed' : hasOcr ? 'Pass' : 'Fail',
      tone: !hasResult ? 'neutral' : hasOcr ? 'success' : 'error',
      summary: !hasResult
        ? 'OCR extraction has not been executed by the backend worker.'
        : hasOcr
        ? `Extracted ${Object.keys(record.ocr_fields).length} fields from document.`
        : 'OCR extraction did not return readable fields.',
      details: hasResult
        ? `OCR validation score: ${
            typeof record.ocr_validation_score === 'number'
              ? `${(record.ocr_validation_score * 100).toFixed(1)}%`
              : 'Not provided'
          }`
        : 'Requires ML OCR worker execution via /api/v1/screening/analyze.',
    },
    {
      id: 'format',
      check: 'Format Validation',
      result: !hasResult || !hasOcr
        ? 'Not Executed'
        : validationErrors.length === 0
        ? 'Pass'
        : 'Fail',
      tone: !hasResult || !hasOcr ? 'neutral' : validationErrors.length === 0 ? 'success' : 'error',
      summary: !hasResult || !hasOcr
        ? 'Awaiting readable OCR fields for format validation.'
        : validationErrors.length === 0
        ? 'No field format or pattern violations recorded.'
        : `${validationErrors.length} format or validation error(s) detected.`,
      details:
        !hasOcr
          ? 'Format rules require at least one extracted OCR field.'
          : validationErrors.length > 0
          ? validationErrors.map((e) => `${e.field || 'Field'}: ${e.error || JSON.stringify(e)}`).join(' | ')
          : 'Matches pattern rules defined for this document category.',
    },
    {
      id: 'tampering',
      check: 'Tampering Analysis',
      result: !hasResult
        ? 'Not Executed'
        : tamperingDetected
        ? 'Review'
        : 'Pass',
      tone: !hasResult
        ? 'neutral'
        : tamperingDetected
        ? 'warning'
        : 'success',
      summary: !hasResult
        ? 'Forgery detection model has not yet scored this document.'
        : tamperingDetected
        ? 'Potential visual or metadata manipulation indicators flagged during forensic analysis.'
        : 'No visual or metadata tampering indicators flagged.',
      details:
        typeof record.forgery_score === 'number'
          ? `Automated forgery risk score: ${(record.forgery_score * 100).toFixed(1)}%`
          : 'No numeric forgery score returned.',
    },
  ];

  // Include checksum row only if relevant or returned
  if (record.document_type === 'aadhaar' || record.document_type === 'passport' || record.document_type === 'pan') {
    const checksumIndicator = fraudIndicators.find((f) =>
      String(f.type || '').toLowerCase().includes('checksum') ||
      String(f.type || '').toLowerCase().includes('mrz')
    );
    rows.push({
      id: 'checksum',
      check: 'Algorithmic Checksum',
      result: checksumIndicator
        ? checksumIndicator.detected
          ? 'Fail'
          : 'Pass'
        : hasResult && hasOcr
        ? 'Not Applicable'
        : 'Not Executed',
      tone: checksumIndicator
        ? checksumIndicator.detected
          ? 'error'
          : 'success'
        : 'neutral',
      summary: checksumIndicator
        ? checksumIndicator.description || 'Checksum rule evaluated.'
        : 'No dedicated checksum output returned for this screening record.',
      details: 'Evaluated independently of visual tampering analysis.',
    });
  }

  return rows;
}

export default function ValidationChecklist({ record }) {
  const [expandedId, setExpandedId] = useState(null);
  const rows = buildChecklistRows(record);

  const renderBadge = (result, tone) => {
    const palette = {
      success: { bg: 'var(--color-success-bg)', color: 'var(--color-success)', Icon: CheckCircle2 },
      error: { bg: 'var(--color-error-bg)', color: 'var(--color-error)', Icon: XCircle },
      warning: { bg: 'var(--color-warning-bg)', color: 'var(--color-warning)', Icon: AlertTriangle },
      neutral: { bg: '#F8FAFC', color: 'var(--color-text-secondary)', Icon: MinusCircle },
    }[tone] || { bg: '#F8FAFC', color: 'var(--color-text-secondary)', Icon: MinusCircle };

    const Icon = palette.Icon;
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          padding: '2px 8px',
          borderRadius: '999px',
          fontSize: '12px',
          fontWeight: 500,
          backgroundColor: palette.bg,
          color: palette.color,
        }}
      >
        <Icon size={12} />
        <span>{result}</span>
      </span>
    );
  };

  return (
    <div className="surface-card" style={{ padding: '20px' }}>
      <h2 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--color-text)', marginBottom: '4px' }}>
        Validation Checks
      </h2>
      <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginBottom: '12px' }}>
        Click any row to inspect execution details. Format validation and OCR extraction are tracked
        separately from tampering analysis.
      </p>

      <div style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ backgroundColor: 'var(--color-surface-muted)', borderBottom: '1px solid var(--color-border)' }}>
              <th style={thStyle}>Check</th>
              <th style={thStyle}>Result</th>
              <th style={thStyle}>Details</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const isOpen = expandedId === row.id;
              return (
                <React.Fragment key={row.id}>
                  <tr
                    onClick={() => setExpandedId(isOpen ? null : row.id)}
                    style={{
                      borderBottom: '1px solid var(--color-border)',
                      cursor: 'pointer',
                    }}
                  >
                    <td style={tdStyle}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 500 }}>
                        {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        <span>{row.check}</span>
                      </div>
                    </td>
                    <td style={tdStyle}>{renderBadge(row.result, row.tone)}</td>
                    <td style={{ ...tdStyle, color: 'var(--color-text-secondary)' }}>{row.summary}</td>
                  </tr>
                  {isOpen && (
                    <tr style={{ backgroundColor: 'var(--color-surface-muted)', borderBottom: '1px solid var(--color-border)' }}>
                      <td colSpan={3} style={{ padding: '10px 16px 10px 36px', fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                        {row.details}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const thStyle = {
  padding: '10px 12px',
  fontSize: '12px',
  fontWeight: 600,
  color: 'var(--color-text-secondary)',
};

const tdStyle = {
  padding: '10px 12px',
  fontSize: '13px',
  verticalAlign: 'middle',
};
