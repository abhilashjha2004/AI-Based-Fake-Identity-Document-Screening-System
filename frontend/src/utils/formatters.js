// Formatting, Masking, Status Mapping, and Safe Report Utilities

const SENSITIVE_FIELD_KEYS = [
  'id_number',
  'aadhaar_number',
  'pan_number',
  'passport_number',
  'dl_number',
  'voter_id_number',
  'mrz',
  'mrz_line1',
  'mrz_line2',
];

export function isSensitiveField(key) {
  if (!key) return false;
  const lower = String(key).toLowerCase();
  return SENSITIVE_FIELD_KEYS.some((k) => lower.includes(k));
}

/**
 * Masks sensitive identity numbers by default, showing at most the last 4 characters.
 */
export function maskSensitiveValue(value) {
  if (value === null || value === undefined) return '—';
  const str = String(value).trim();
  if (!str) return '—';
  if (str.length <= 4) return '••••';
  const visible = str.slice(-4);
  const maskedPart = str.slice(0, -4).replace(/[A-Za-z0-9]/g, '•');
  return `${maskedPart}${visible}`;
}

export function formatFileSize(bytes) {
  if (bytes === null || bytes === undefined || Number.isNaN(Number(bytes))) return '—';
  const n = Number(bytes);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateShort(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

/**
 * Maps backend document status / screening verdict to VerifAI UI status labels.
 */
export function resolveVerificationStatus(record) {
  if (!record) return 'pending';
  const verdict = record.verdict?.toLowerCase?.();
  const status = record.status?.toLowerCase?.();

  if (verdict === 'authentic') return 'verified';
  if (verdict === 'fake') return 'suspicious';
  if (verdict === 'suspicious' || verdict === 'inconclusive') return 'review_required';

  if (status === 'completed') return 'verified';
  if (status === 'processing') return 'processing';
  if (status === 'failed') return 'failed';
  return 'pending';
}

export function getStatusMeta(statusKey) {
  switch (statusKey) {
    case 'verified':
      return {
        label: 'Verified',
        tone: 'success',
      };
    case 'review_required':
      return {
        label: 'Review Required',
        tone: 'warning',
      };
    case 'suspicious':
      return {
        label: 'Suspicious',
        tone: 'error',
      };
    case 'processing':
      return {
        label: 'Processing',
        tone: 'info',
      };
    case 'failed':
      return {
        label: 'Failed',
        tone: 'error',
      };
    case 'pending':
    default:
      return {
        label: 'Pending',
        tone: 'neutral',
      };
  }
}

/**
 * Computes effective screening risk score in [0, 1] combining visual forgery_score
 * and overall confidence loss from checksum/validation/mismatch checks.
 */
export function resolveRiskScore(record) {
  if (!record) return null;
  if (typeof record.assessment_summary?.risk_score_percent === 'number') {
    return record.assessment_summary.risk_score_percent / 100;
  }
  const hasForgery = typeof record.forgery_score === 'number';
  const hasConfidence = typeof record.confidence_score === 'number';
  if (hasForgery && hasConfidence) {
    return Math.max(record.forgery_score, Math.max(0, 1 - record.confidence_score));
  }
  if (hasForgery) return record.forgery_score;
  if (hasConfidence) return Math.max(0, 1 - record.confidence_score);
  return null;
}

/**
 * Derives risk level from effective screening risk score or verdict.
 * Returns null if the backend has not returned a risk score yet.
 */
export function resolveRiskLevel(record) {
  if (!record) return null;
  const effectiveScore = resolveRiskScore(record);
  if (typeof effectiveScore === 'number') {
    if (effectiveScore >= 0.6) return 'high';
    if (effectiveScore >= 0.25) return 'medium';
    return 'low';
  }
  const verdict = record.verdict?.toLowerCase?.();
  if (verdict === 'fake') return 'high';
  if (verdict === 'suspicious' || verdict === 'inconclusive') return 'medium';
  if (verdict === 'authentic') return 'low';
  return null;
}

export function getRiskMeta(riskKey) {
  switch (riskKey) {
    case 'high':
      return { label: 'High', tone: 'error' };
    case 'medium':
      return { label: 'Medium', tone: 'warning' };
    case 'low':
      return { label: 'Low', tone: 'success' };
    default:
      return { label: 'Not Scored', tone: 'neutral' };
  }
}

/**
 * Exports verification records as CSV with sensitive ID numbers masked.
 */
export function downloadCSVReport(records, filenamePrefix = 'verifai_verification_report') {
  if (!records || records.length === 0) return;

  const headers = [
    'Verification ID',
    'Document ID',
    'Document Type',
    'Filename',
    'Status',
    'Risk Level',
    'Forgery Score',
    'Confidence Score',
    'OCR Validation Score',
    'Created At',
  ];

  const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

  const rows = records.map((item) => {
    const statusKey = resolveVerificationStatus(item);
    const riskKey = resolveRiskLevel(item);
    return [
      escapeCsv(item.id),
      escapeCsv(item.document_id || item.id),
      escapeCsv(item.document_type || 'unknown'),
      escapeCsv(item.original_filename || '—'),
      escapeCsv(getStatusMeta(statusKey).label),
      escapeCsv(getRiskMeta(riskKey).label),
      typeof item.forgery_score === 'number' ? `${(item.forgery_score * 100).toFixed(1)}%` : 'N/A',
      typeof item.confidence_score === 'number' ? `${(item.confidence_score * 100).toFixed(1)}%` : 'N/A',
      typeof item.ocr_validation_score === 'number'
        ? `${(item.ocr_validation_score * 100).toFixed(1)}%`
        : 'N/A',
      escapeCsv(item.created_at || ''),
    ].join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exports a single verification report as sanitized JSON (sensitive OCR identifiers masked).
 */
export function downloadJSONReport(record) {
  if (!record) return;
  const sanitizedFields = {};
  if (record.ocr_fields && typeof record.ocr_fields === 'object') {
    for (const [k, v] of Object.entries(record.ocr_fields)) {
      sanitizedFields[k] = isSensitiveField(k) ? maskSensitiveValue(v) : v;
    }
  }

  const payload = {
    platform: 'VerifAI',
    exported_at: new Date().toISOString(),
    verification_id: record.id,
    document_id: record.document_id || record.id,
    document_type: record.document_type || 'unknown',
    status: getStatusMeta(resolveVerificationStatus(record)).label,
    risk_level: getRiskMeta(resolveRiskLevel(record)).label,
    confidence_score: record.confidence_score ?? null,
    forgery_score: record.forgery_score ?? null,
    ocr_validation_score: record.ocr_validation_score ?? null,
    extracted_fields_masked: sanitizedFields,
    fraud_indicators: record.fraud_indicators || [],
    validation_errors: record.validation_errors || [],
    created_at: record.created_at || null,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `verifai_report_${record.id}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
