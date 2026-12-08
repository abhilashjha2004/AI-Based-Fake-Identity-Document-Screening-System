import { resolveVerificationStatus, resolveRiskLevel } from './formatters';
import { getDocumentDisplayName } from '../constants/documents';

/**
 * Merges uploaded document records with screening result records into unified verification items.
 */
export function mergeVerificationRecords(documents = [], screenings = [], selectedTypeHints = {}) {
  const screeningByDocId = new Map();
  for (const s of screenings) {
    if (s.document_id) {
      screeningByDocId.set(s.document_id, s);
    }
  }

  const seenDocIds = new Set();
  const merged = [];

  for (const doc of documents) {
    seenDocIds.add(doc.id);
    const screening = screeningByDocId.get(doc.id);
    const hintedType = selectedTypeHints[doc.id];
    const docType =
      doc.document_type && doc.document_type !== 'unknown'
        ? doc.document_type
        : hintedType || 'unknown';

    merged.push({
      id: screening?.id || doc.id,
      document_id: doc.id,
      user_id: doc.user_id || screening?.user_id || null,
      original_filename: doc.original_filename,
      file_size: doc.file_size,
      mime_type: doc.mime_type,
      document_type: docType,
      status: doc.status,
      verdict: screening?.verdict || null,
      confidence_score: screening?.confidence_score ?? null,
      forgery_score: screening?.forgery_score ?? null,
      ocr_validation_score: screening?.ocr_validation_score ?? null,
      ocr_confidence: screening?.ocr_confidence ?? screening?.assessment_summary?.ocr_confidence ?? null,
      ocr_fields: screening?.ocr_fields || null,
      fraud_indicators: screening?.fraud_indicators || null,
      validation_errors: screening?.validation_errors || null,
      assessment_summary: screening?.assessment_summary || null,
      processing_time_ms: screening?.processing_time_ms ?? null,
      error_message: screening?.error_message || null,
      created_at: screening?.created_at || doc.created_at,
      updated_at: doc.updated_at || doc.created_at,
      has_screening_result: Boolean(screening),
    });
  }

  // Include any screening results whose parent document wasn't returned in the page
  for (const s of screenings) {
    if (!seenDocIds.has(s.document_id)) {
      merged.push({
        id: s.id,
        document_id: s.document_id,
        user_id: s.user_id || null,
        original_filename: '—',
        document_type: selectedTypeHints[s.document_id] || 'unknown',
        status: 'completed',
        verdict: s.verdict,
        confidence_score: s.confidence_score ?? null,
        forgery_score: s.forgery_score ?? null,
        ocr_validation_score: s.ocr_validation_score ?? null,
        ocr_confidence: s.ocr_confidence ?? s.assessment_summary?.ocr_confidence ?? null,
        ocr_fields: s.ocr_fields || null,
        fraud_indicators: s.fraud_indicators || null,
        validation_errors: s.validation_errors || null,
        assessment_summary: s.assessment_summary || null,
        processing_time_ms: s.processing_time_ms ?? null,
        error_message: s.error_message || null,
        created_at: s.created_at,
        has_screening_result: true,
      });
    }
  }

  return merged.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
}

export function computeKpis(records = []) {
  let verified = 0;
  let flagged = 0;
  let pendingReviews = 0;

  for (const rec of records) {
    const status = resolveVerificationStatus(rec);
    if (status === 'verified') {
      verified += 1;
    } else if (status === 'suspicious') {
      flagged += 1;
    } else if (status === 'review_required' || status === 'pending' || status === 'processing') {
      pendingReviews += 1;
    }
  }

  return {
    total: records.length,
    verified,
    flagged,
    pendingReviews,
  };
}

export function filterRecordsByDays(records = [], days = 30) {
  if (!days || days === 'all') return records;
  const cutoff = Date.now() - Number(days) * 24 * 60 * 60 * 1000;
  return records.filter((rec) => {
    const t = new Date(rec.created_at).getTime();
    return !Number.isNaN(t) && t >= cutoff;
  });
}

export function computeAnalyticsData(records = []) {
  const volumeByDayMap = new Map();
  const docTypeMap = new Map();
  const outcomeMap = new Map([
    ['Verified', 0],
    ['Review Required', 0],
    ['Suspicious', 0],
    ['Processing', 0],
    ['Pending', 0],
    ['Failed', 0],
  ]);
  const riskMap = new Map([
    ['Low', 0],
    ['Medium', 0],
    ['High', 0],
    ['Not Scored', 0],
  ]);

  for (const rec of records) {
    // Volume by date (YYYY-MM-DD)
    if (rec.created_at) {
      const d = new Date(rec.created_at);
      if (!Number.isNaN(d.getTime())) {
        const key = d.toISOString().slice(0, 10);
        volumeByDayMap.set(key, (volumeByDayMap.get(key) || 0) + 1);
      }
    }

    // Document type distribution
    const typeLabel = getDocumentDisplayName(rec.document_type);
    docTypeMap.set(typeLabel, (docTypeMap.get(typeLabel) || 0) + 1);

    // Outcome distribution
    const status = resolveVerificationStatus(rec);
    if (status === 'verified') outcomeMap.set('Verified', outcomeMap.get('Verified') + 1);
    else if (status === 'review_required')
      outcomeMap.set('Review Required', outcomeMap.get('Review Required') + 1);
    else if (status === 'suspicious')
      outcomeMap.set('Suspicious', outcomeMap.get('Suspicious') + 1);
    else if (status === 'processing')
      outcomeMap.set('Processing', outcomeMap.get('Processing') + 1);
    else if (status === 'failed') outcomeMap.set('Failed', outcomeMap.get('Failed') + 1);
    else outcomeMap.set('Pending', outcomeMap.get('Pending') + 1);

    // Risk distribution
    const risk = resolveRiskLevel(rec);
    if (risk === 'low') riskMap.set('Low', riskMap.get('Low') + 1);
    else if (risk === 'medium') riskMap.set('Medium', riskMap.get('Medium') + 1);
    else if (risk === 'high') riskMap.set('High', riskMap.get('High') + 1);
    else riskMap.set('Not Scored', riskMap.get('Not Scored') + 1);
  }

  const volumeSeries = Array.from(volumeByDayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));

  const docTypeSeries = Array.from(docTypeMap.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);

  const outcomeSeries = Array.from(outcomeMap.entries())
    .filter(([, count]) => count > 0)
    .map(([label, count]) => ({ label, count }));

  const riskSeries = Array.from(riskMap.entries())
    .filter(([, count]) => count > 0)
    .map(([label, count]) => ({ label, count }));

  return {
    total: records.length,
    volumeSeries,
    docTypeSeries,
    outcomeSeries,
    riskSeries,
  };
}
