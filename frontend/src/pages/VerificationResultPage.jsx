import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Download,
  Printer,
  Eye,
  RefreshCw,
  X,
  FileText,
} from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import VerificationSummary from '../components/verification/VerificationSummary';
import ExtractedFields from '../components/verification/ExtractedFields';
import ValidationChecklist from '../components/verification/ValidationChecklist';
import FindingsPanel from '../components/verification/FindingsPanel';
import EmptyState from '../components/common/EmptyState';
import { useApp } from '../store/AppContext';
import { useToast } from '../components/common/Toast';
import { documentService } from '../services/documentService';
import { screeningService } from '../services/screeningService';
import { downloadCSVReport, downloadJSONReport } from '../utils/formatters';

export default function VerificationResultPage({
  record: initialRecord,
  onNavigate,
  onUpdateRecord,
}) {
  const { sessionPreviewUrls, fetchRecords, logSessionEvent } = useApp();
  const { showToast } = useToast();

  const [record, setRecord] = useState(initialRecord);
  const [rescreening, setRescreening] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [remotePreview, setRemotePreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState('');

  useEffect(() => {
    setRecord(initialRecord);
    setRemotePreview((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    setPreviewError('');
  }, [initialRecord]);

  useEffect(() => {
    if (record?.id) {
      logSessionEvent('Verification Report Viewed', record.id, `Viewed report for ${record.original_filename || record.id}`);
    }
  }, [record?.id, logSessionEvent]);

  const targetDocId = record?.document_id || record?.id;
  const sessionPreview = targetDocId ? sessionPreviewUrls[targetDocId] : null;
  const activePreview = sessionPreview || remotePreview;

  useEffect(() => {
    if (!previewModalOpen || !targetDocId || sessionPreview || remotePreview) {
      return;
    }

    const controller = new AbortController();
    setLoadingPreview(true);
    setPreviewError('');

    documentService
      .getDocumentFileUrl(targetDocId, { signal: controller.signal })
      .then((data) => {
        setRemotePreview(data);
      })
      .catch((err) => {
        if (err.code !== 'ABORTED') {
          setPreviewError(err.message || 'Unable to load original document from backend storage.');
        }
      })
      .finally(() => {
        setLoadingPreview(false);
      });

    return () => controller.abort();
  }, [previewModalOpen, targetDocId, sessionPreview, remotePreview]);

  useEffect(() => {
    return () => {
      if (remotePreview?.url) {
        URL.revokeObjectURL(remotePreview.url);
      }
    };
  }, [remotePreview]);

  if (!record) {
    return (
      <EmptyState
        icon={FileText}
        title="No verification record selected"
        description="Select a record from Verification History or submit a new document to inspect its verification report."
        action={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate('history')}
          >
            Back to History
          </button>
        }
      />
    );
  }

  const handleDownloadJSON = () => {
    downloadJSONReport(record);
    logSessionEvent('Report Downloaded', record.id, 'Exported JSON verification report (sensitive fields masked)');
    showToast({
      type: 'success',
      title: 'Report Downloaded',
      message: 'Verification report saved as JSON with sensitive fields masked.',
    });
  };

  const handleDownloadCSV = () => {
    downloadCSVReport([record], `verifai_report_${record.id}`);
    logSessionEvent('Report Downloaded', record.id, 'Exported CSV verification summary');
    showToast({
      type: 'success',
      title: 'CSV Exported',
      message: 'Verification summary saved as CSV.',
    });
  };

  const handlePrint = () => {
    window.print();
  };

  const handleRescreen = async () => {
    setRescreening(true);
    try {
      const targetDocId = record.document_id || record.id;
      const res = await screeningService.analyzeDocument(targetDocId);
      logSessionEvent('Screening Started', targetDocId, res?.message || 'Re-screening triggered');
      await fetchRecords();
      if (res?.verdict) {
        const updated = { ...record, ...res, has_screening_result: true };
        setRecord(updated);
        if (onUpdateRecord) onUpdateRecord(updated);
      }
      showToast({
        type: 'info',
        title: 'Re-screening Requested',
        message: res?.message || 'Document queued for screening.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Re-screening Failed',
        message: err.message || 'Unable to trigger screening.',
      });
    } finally {
      setRescreening(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Verification Report"
        subtitle={`Detailed screening assessment for ${record.original_filename || record.id}`}
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate('history')}
            >
              <ArrowLeft size={14} />
              <span>Back to History</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setPreviewModalOpen(true)}
            >
              <Eye size={14} />
              <span>View Original Document</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handlePrint}
            >
              <Printer size={14} />
              <span>Print Report</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleDownloadCSV}
            >
              <Download size={14} />
              <span>CSV</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleDownloadJSON}
            >
              <Download size={14} />
              <span>Download Report</span>
            </button>

            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleRescreen}
              disabled={rescreening}
            >
              <RefreshCw size={14} className={rescreening ? 'animate-spin' : undefined} />
              <span>{rescreening ? 'Queuing...' : 'Re-screen'}</span>
            </button>
          </>
        }
      />

      <VerificationSummary record={record} />

      <div className="grid-2" style={{ marginBottom: '24px' }}>
        <ExtractedFields ocrFields={record.ocr_fields} />
        <FindingsPanel record={record} />
      </div>

      <ValidationChecklist record={record} />

      {/* Original Document Viewer Modal */}
      {previewModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Original Document Preview"
          className="no-print"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 3000,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
          onClick={() => setPreviewModalOpen(false)}
        >
          <div
            className="surface-card"
            style={{
              width: '100%',
              maxWidth: '720px',
              padding: '20px',
              maxHeight: '85vh',
              overflowY: 'auto',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', gap: '12px' }}>
              <div>
                <h3 style={{ fontSize: '15px', fontWeight: 600 }}>Original Document</h3>
                <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                  {record.original_filename || record.id}
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {activePreview?.url && (
                  <a
                    href={activePreview.url}
                    download={record.original_filename || `document_${targetDocId}`}
                    className="btn btn-secondary btn-sm"
                    style={{ textDecoration: 'none' }}
                  >
                    <Download size={13} />
                    <span>Download File</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewModalOpen(false)}
                  aria-label="Close document preview"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--color-text-secondary)',
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {loadingPreview ? (
              <div
                style={{
                  padding: '48px 20px',
                  textAlign: 'center',
                  backgroundColor: 'var(--color-surface-muted)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '13px',
                  color: 'var(--color-text-secondary)',
                }}
              >
                Loading original document from backend storage...
              </div>
            ) : activePreview?.url ? (
              (activePreview.mimeType === 'application/pdf' || record.mime_type === 'application/pdf') ? (
                <iframe
                  src={activePreview.url}
                  title="Uploaded PDF document"
                  style={{ width: '100%', height: '500px', border: '1px solid var(--color-border)', borderRadius: '6px' }}
                />
              ) : (
                <img
                  src={activePreview.url}
                  alt="Uploaded identity document"
                  style={{
                    width: '100%',
                    maxHeight: '520px',
                    objectFit: 'contain',
                    borderRadius: '6px',
                    border: '1px solid var(--color-border)',
                    backgroundColor: 'var(--color-surface-muted)',
                  }}
                />
              )
            ) : (
              <div
                style={{
                  padding: '32px 20px',
                  textAlign: 'center',
                  backgroundColor: 'var(--color-surface-muted)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '13px',
                  color: 'var(--color-text-secondary)',
                }}
              >
                {previewError || 'Original document file is unavailable.'}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
