import React, { useState, useRef } from 'react';
import { ArrowRight, Play, ShieldAlert, CheckCircle2, Info } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import DocumentTypeCard from '../components/verification/DocumentTypeCard';
import FileUpload from '../components/verification/FileUpload';
import VerificationChecksPanel from '../components/verification/VerificationChecksPanel';
import ScreeningProgress from '../components/verification/ScreeningProgress';
import { DOCUMENT_STANDARDS, DOCUMENT_STANDARD_MAP } from '../constants/documents';
import { documentService } from '../services/documentService';
import { screeningService } from '../services/screeningService';
import { useAuth } from '../store/AuthContext';
import { useApp } from '../store/AppContext';
import { useToast } from '../components/common/Toast';

export default function VerifyDocumentPage({ onNavigate, onOpenResult }) {
  const { isAuthenticated, openAuthModal } = useAuth();
  const {
    health,
    fetchRecords,
    setDocumentTypeHint,
    registerSessionPreview,
    logSessionEvent,
  } = useApp();
  const { showToast } = useToast();

  const [selectedType, setSelectedType] = useState('aadhaar');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stage, setStage] = useState('idle'); // idle | uploading | analyzing
  const [uploadPercent, setUploadPercent] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [submitError, setSubmitError] = useState('');

  const cancelUploadRef = useRef(null);
  const abortControllerRef = useRef(null);

  const selectedStandard = DOCUMENT_STANDARD_MAP[selectedType] || DOCUMENT_STANDARDS[0];

  const handleCancel = () => {
    if (cancelUploadRef.current) {
      cancelUploadRef.current();
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setIsSubmitting(false);
    setStage('idle');
    setUploadPercent(0);
    setProgressMessage('');
    showToast({
      type: 'info',
      title: 'Verification Cancelled',
      message: 'Document upload/screening request was cancelled.',
    });
  };

  const handleAnalyzeDocument = async () => {
    if (isSubmitting) return;
    setSubmitError('');

    if (!selectedFile) {
      setSubmitError('Please select or drop a document file before starting verification.');
      return;
    }

    if (!isAuthenticated) {
      openAuthModal('login');
      showToast({
        type: 'warning',
        title: 'Authentication Required',
        message: 'Please sign in to upload and analyze identity documents.',
      });
      return;
    }

    setIsSubmitting(true);
    setStage('uploading');
    setUploadPercent(0);
    setProgressMessage('Uploading document to VerifAI backend...');

    try {
      const uploadedDoc = await documentService.uploadDocument(selectedFile, {
        documentType: selectedType,
        onProgress: (pct) => setUploadPercent(pct),
        onRegisterCancel: (cancelFn) => {
          cancelUploadRef.current = cancelFn;
        },
      });
      cancelUploadRef.current = null;

      setDocumentTypeHint(uploadedDoc.id, selectedType);
      registerSessionPreview(uploadedDoc.id, selectedFile);
      logSessionEvent(
        'Document Uploaded',
        uploadedDoc.id,
        `Uploaded ${uploadedDoc.original_filename} (${selectedStandard.name})`
      );

      setStage('analyzing');
      setProgressMessage('Dispatching screening request to /api/v1/screening/analyze...');

      abortControllerRef.current = new AbortController();
      const screeningResponse = await screeningService.analyzeDocument(uploadedDoc.id, {
        signal: abortControllerRef.current.signal,
      });
      abortControllerRef.current = null;

      logSessionEvent(
        screeningResponse?.verdict ? 'Screening Completed' : 'Screening Started',
        screeningResponse?.id || uploadedDoc.id,
        screeningResponse?.message || 'Screening request submitted'
      );

      const refreshed = await fetchRecords();
      const matchedRecord =
        refreshed.find((r) => r.document_id === uploadedDoc.id || r.id === uploadedDoc.id) || {
          ...uploadedDoc,
          document_id: uploadedDoc.id,
          document_type: selectedType,
          has_screening_result: Boolean(screeningResponse?.verdict),
          verdict: screeningResponse?.verdict || null,
          confidence_score: screeningResponse?.confidence_score ?? null,
          forgery_score: screeningResponse?.forgery_score ?? null,
          ocr_validation_score: screeningResponse?.ocr_validation_score ?? null,
          ocr_fields: screeningResponse?.ocr_fields || null,
          fraud_indicators: screeningResponse?.fraud_indicators || null,
          validation_errors: screeningResponse?.validation_errors || null,
        };

      if (screeningResponse?.verdict) {
        const verdict = screeningResponse.verdict;
        showToast({
          type: verdict === 'authentic' ? 'success' : verdict === 'fake' ? 'error' : 'warning',
          title:
            verdict === 'authentic'
              ? 'Screening Complete — Authentic'
              : verdict === 'fake'
              ? 'Screening Complete — Potential Forgery Flagged'
              : 'Screening Complete — Review Recommended',
          message: `Verification report ready for ${uploadedDoc.original_filename}.`,
        });
      } else {
        showToast({
          type: 'info',
          title: 'Document Uploaded & Queued',
          message:
            screeningResponse?.message ||
            'Document persisted to storage. Automated screening result has not been generated yet.',
        });
      }

      onOpenResult(matchedRecord);
    } catch (err) {
      if (err.code === 'ABORTED') return;
      const msg = err.message || 'Failed to upload or analyze the document.';
      setSubmitError(msg);
      logSessionEvent('Failed Screening', '—', msg);
      showToast({
        type: 'error',
        title: 'Verification Request Failed',
        message: msg,
      });
    } finally {
      setIsSubmitting(false);
      setStage('idle');
      cancelUploadRef.current = null;
      abortControllerRef.current = null;
    }
  };

  return (
    <div>
      <PageHeader
        title="Verify Document"
        subtitle="Select an identity document category, upload a scanned image or PDF, review configured checks, and submit to the backend."
        actions={
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onNavigate('standards')}
          >
            <span>Document Standards</span>
            <ArrowRight size={14} />
          </button>
        }
      />

      {!health.online && health.status !== 'checking' && (
        <div
          className="surface-card"
          style={{
            padding: '12px 16px',
            marginBottom: '20px',
            backgroundColor: 'var(--color-warning-bg)',
            borderColor: 'var(--color-warning-border)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontSize: '13px',
          }}
        >
          <ShieldAlert size={16} color="var(--color-warning)" />
          <span>
            {health.status === 'degraded'
              ? `Backend database is currently unavailable (${health.database || 'disconnected'}). Document submission requires an active MongoDB connection.`
              : 'Backend server is offline. Submitting a document requires the FastAPI server and MongoDB to be running.'}
          </span>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        {/* Step 1 — Select Document Type */}
        <section className="surface-card" style={{ padding: '20px 24px' }}>
          <div style={stepHeaderStyle}>
            <span style={stepNumberStyle}>Step 1</span>
            <div>
              <h2 style={stepTitleStyle}>Select Document Type</h2>
              <p style={stepSubtitleStyle}>
                Choose one of the five supported Indian identity document categories.
              </p>
            </div>
          </div>

          <div className="doc-grid">
            {DOCUMENT_STANDARDS.map((std) => (
              <DocumentTypeCard
                key={std.id}
                standard={std}
                selected={selectedType === std.id}
                onSelect={(id) => {
                  if (!isSubmitting) setSelectedType(id);
                }}
              />
            ))}
          </div>
        </section>

        {/* Step 2 — Upload Document */}
        <section className="surface-card" style={{ padding: '20px 24px' }}>
          <div style={stepHeaderStyle}>
            <span style={stepNumberStyle}>Step 2</span>
            <div>
              <h2 style={stepTitleStyle}>Upload Document</h2>
              <p style={stepSubtitleStyle}>
                Upload a clear JPEG, PNG, or PDF copy of the {selectedStandard.name} (maximum 10 MB).
              </p>
            </div>
          </div>

          <FileUpload
            file={selectedFile}
            selectedStandard={selectedStandard}
            disabled={isSubmitting}
            onFileSelect={(file) => {
              setSelectedFile(file);
              setSubmitError('');
            }}
            onRemoveFile={() => {
              setSelectedFile(null);
              setSubmitError('');
            }}
          />
        </section>

        {/* Step 3 — Verification Options */}
        <section className="surface-card" style={{ padding: '20px 24px' }}>
          <div style={stepHeaderStyle}>
            <span style={stepNumberStyle}>Step 3</span>
            <div>
              <h2 style={stepTitleStyle}>Verification Checks</h2>
              <p style={stepSubtitleStyle}>
                Checks associated with {selectedStandard.name} based on the current backend configuration.
              </p>
            </div>
          </div>

          <VerificationChecksPanel standard={selectedStandard} />
        </section>

        {/* Step 4 — Start Screening */}
        <section className="surface-card" style={{ padding: '20px 24px' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '16px',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={stepNumberStyle}>Step 4</span>
                <h2 style={stepTitleStyle}>Start Screening</h2>
              </div>
              <p style={{ ...stepSubtitleStyle, marginTop: '4px' }}>
                Uploads the document securely via <code className="font-mono">/api/v1/documents/upload</code> and invokes{' '}
                <code className="font-mono">/api/v1/screening/analyze</code>.
              </p>
            </div>

            <button
              type="button"
              className="btn btn-primary btn-lg"
              disabled={!selectedFile || isSubmitting}
              onClick={handleAnalyzeDocument}
            >
              <Play size={15} />
              <span>{isSubmitting ? 'Processing...' : 'Analyze Document'}</span>
            </button>
          </div>

          {!isAuthenticated && (
            <div
              style={{
                marginTop: '14px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '12px',
                color: 'var(--color-text-secondary)',
              }}
            >
              <Info size={14} color="var(--color-blue)" />
              <span>
                You will be prompted to sign in before the file is transmitted to the backend.
              </span>
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              style={{
                marginTop: '14px',
                padding: '10px 12px',
                backgroundColor: 'var(--color-error-bg)',
                border: '1px solid var(--color-error-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--color-error)',
                fontSize: '13px',
              }}
            >
              {submitError}
            </div>
          )}

          {isSubmitting && (
            <div style={{ marginTop: '16px' }}>
              <ScreeningProgress
                stage={stage}
                uploadPercent={uploadPercent}
                message={progressMessage}
                canCancel
                onCancel={handleCancel}
              />
            </div>
          )}

          {selectedFile && !isSubmitting && !submitError && (
            <div
              style={{
                marginTop: '14px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px',
                color: 'var(--color-success)',
              }}
            >
              <CheckCircle2 size={14} />
              <span>
                Ready to submit <strong>{selectedFile.name}</strong> as{' '}
                <strong>{selectedStandard.name}</strong>.
              </span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

const stepHeaderStyle = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: '12px',
  marginBottom: '16px',
};

const stepNumberStyle = {
  display: 'inline-block',
  padding: '2px 8px',
  borderRadius: 'var(--radius-sm)',
  backgroundColor: 'var(--color-blue-soft)',
  color: 'var(--color-blue)',
  border: '1px solid var(--color-blue-border)',
  fontSize: '11px',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  flexShrink: 0,
};

const stepTitleStyle = {
  fontSize: '15px',
  fontWeight: 600,
  color: 'var(--color-text)',
};

const stepSubtitleStyle = {
  fontSize: '12px',
  color: 'var(--color-text-secondary)',
  marginTop: '2px',
};
