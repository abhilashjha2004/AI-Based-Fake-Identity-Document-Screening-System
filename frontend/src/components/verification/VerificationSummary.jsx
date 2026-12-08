import React from 'react';
import StatusBadge from '../common/StatusBadge';
import RiskBadge from '../common/RiskBadge';
import {
  formatDateTime,
  resolveVerificationStatus,
  resolveRiskLevel,
  resolveRiskScore,
} from '../../utils/formatters';
import { getDocumentDisplayName } from '../../constants/documents';

export default function VerificationSummary({ record }) {
  if (!record) return null;

  const statusKey = resolveVerificationStatus(record);
  const riskKey = resolveRiskLevel(record);
  const effectiveRisk = resolveRiskScore(record);
  const hasRiskScore = typeof effectiveRisk === 'number';
  const riskPercent = hasRiskScore ? Math.round(effectiveRisk * 100) : null;

  const summary = record.assessment_summary || null;
  const overallLabelMap = {
    verified: 'Authentic-Looking (Low Risk)',
    suspicious: 'Suspicious (High Risk)',
    review_required: summary?.outcome_label || 'Flagged for Manual Review',
    failed: 'Processing Failed',
    processing: 'Processing',
    pending: 'Pending Screening',
  };
  const overallLabel = summary?.outcome_label || overallLabelMap[statusKey] || 'Unknown';

  return (
    <div className="surface-card" style={{ padding: '20px 24px', marginBottom: '24px' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '16px',
          alignItems: 'start',
        }}
      >
        <div>
          <div style={metaLabel}>Verification / Document ID</div>
          <div className="font-mono" style={{ ...metaValue, fontSize: '12px', wordBreak: 'break-all' }}>
            {record.id}
          </div>
        </div>

        <div>
          <div style={metaLabel}>Document Type</div>
          <div style={metaValue}>{getDocumentDisplayName(record.document_type)}</div>
        </div>

        <div>
          <div style={metaLabel}>Date & Time</div>
          <div style={metaValue}>{formatDateTime(record.created_at)}</div>
        </div>

        <div>
          <div style={metaLabel}>Overall Result</div>
          <div style={{ marginTop: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <StatusBadge statusKey={statusKey} />
            <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
              {overallLabel}
            </span>
          </div>
        </div>

        <div>
          <div style={metaLabel}>Risk Score</div>
          <div style={{ marginTop: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <RiskBadge riskKey={riskKey} />
            {riskPercent !== null && (
              <span className="font-mono" style={{ fontSize: '13px', fontWeight: 600 }}>
                {riskPercent}/100
              </span>
            )}
          </div>
        </div>

        <div>
          <div style={metaLabel}>Review Status</div>
          <div style={metaValue}>
            {record.has_screening_result
              ? summary?.manual_review_recommended
                ? statusKey === 'review_required'
                  ? 'Manual Review Recommended'
                  : 'Flagged for Manual Review'
                : statusKey === 'verified'
                ? 'Automated Screening Complete'
                : 'Flagged for Review'
              : 'Awaiting ML Worker Execution'}
          </div>
          {record.has_screening_result && (summary?.ocr_confidence ?? record.ocr_confidence) != null && (
            <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
              OCR Confidence: <strong className="font-mono">{Math.round((summary?.ocr_confidence ?? record.ocr_confidence) * 100)}%</strong>
            </div>
          )}
        </div>
      </div>

      {/* Risk Legend */}
      <div
        style={{
          marginTop: '16px',
          paddingTop: '12px',
          borderTop: '1px solid var(--color-border)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          fontSize: '12px',
          color: 'var(--color-text-secondary)',
        }}
      >
        <span>
          <strong>Automated Indicator Notice:</strong> Risk scores and OCR checks are automated
          screening indicators only and do not constitute an official government determination of
          document authenticity.
        </span>
        <div style={{ display: 'flex', gap: '12px', fontSize: '11px' }}>
          <span>Low Risk: &lt; 25%</span>
          <span>Medium Risk: 25%–59%</span>
          <span>High Risk: ≥ 60%</span>
        </div>
      </div>
    </div>
  );
}

const metaLabel = {
  fontSize: '11px',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  color: 'var(--color-text-secondary)',
};

const metaValue = {
  fontSize: '14px',
  fontWeight: 600,
  color: 'var(--color-text)',
  marginTop: '4px',
};
