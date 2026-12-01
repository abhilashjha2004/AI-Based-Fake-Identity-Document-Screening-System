import React from 'react';
import StatusBadge from './StatusBadge';
import {
  X,
  Download,
  Printer,
  ShieldCheck,
  FileText,
  Layers,
  AlertTriangle,
  Clock,
  Calendar,
  CreditCard,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { documentService } from '../../services/documentService';

export default function HistoryDetailModal({ item, onClose }) {
  if (!item) return null;

  const isAuthentic = item.verdict === 'authentic';
  const isFake = item.verdict === 'fake';

  const handleExportCSV = () => {
    documentService.exportToCSV([item]);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()} className="animate-fade-in">
        {/* Modal Header */}
        <div style={headerStyle}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.35rem' }}>
              <span className="font-mono" style={{ fontSize: '0.95rem', fontWeight: 800, color: '#fff' }}>
                {item.id}
              </span>
              <StatusBadge verdict={item.verdict} />
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>
              Uploaded on {new Date(item.created_at).toLocaleString()} · {item.original_filename} ({(item.file_size / 1024).toFixed(1)} KB)
            </p>
          </div>

          <button onClick={onClose} style={closeBtnStyle}>
            <X size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <div style={bodyStyle}>
          {/* Key Metrics Row */}
          <div className="grid-4" style={{ marginBottom: '1.5rem' }}>
            <div style={metricBox}>
              <span style={metricLabel}>Document Class</span>
              <span style={{ ...metricVal, textTransform: 'uppercase', color: 'var(--primary)' }}>
                {item.document_type.replace(/_/g, ' ')}
              </span>
            </div>
            <div style={metricBox}>
              <span style={metricLabel}>Confidence</span>
              <span className="font-mono" style={{ ...metricVal, color: 'var(--primary)' }}>
                {(item.confidence_score * 100).toFixed(1)}%
              </span>
            </div>
            <div style={metricBox}>
              <span style={metricLabel}>Forgery Probability</span>
              <span
                className="font-mono"
                style={{
                  ...metricVal,
                  color: isFake ? 'var(--color-fake)' : isAuthentic ? 'var(--color-authentic)' : 'var(--color-suspicious)',
                }}
              >
                {((item.forgery_score || 0) * 100).toFixed(1)}%
              </span>
            </div>
            <div style={metricBox}>
              <span style={metricLabel}>OCR Match Rate</span>
              <span className="font-mono" style={{ ...metricVal, color: 'var(--color-authentic)' }}>
                {((item.ocr_validation_score || 0) * 100).toFixed(1)}%
              </span>
            </div>
          </div>

          {/* Validation Errors Notice if present */}
          {item.validation_errors && item.validation_errors.length > 0 && (
            <div style={errorNoticeBox}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                <AlertTriangle size={18} color="var(--color-fake)" />
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--color-fake)' }}>
                  SYNTAX & CHECKSUM DISCREPANCIES DETECTED
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                {item.validation_errors.map((err, idx) => (
                  <div key={idx} style={{ fontSize: '0.78rem', color: 'var(--text-main)' }}>
                    • <strong style={{ color: 'var(--color-fake)' }}>{err.field.toUpperCase()}:</strong> {err.error}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Grid: Extracted OCR fields vs Neural Indicators */}
          <div className="grid-2">
            {/* Extracted Fields */}
            <div style={cardSectionStyle}>
              <div style={sectionTitleStyle}>
                <FileText size={16} color="var(--primary)" />
                <span>EXTRACTED IDENTITY ATTRIBUTES</span>
              </div>

              <div style={fieldsTableStyle}>
                {item.ocr_fields &&
                  Object.entries(item.ocr_fields).map(([k, v]) => (
                    <div key={k} style={fieldRowStyle}>
                      <span style={fieldKeyStyle}>{k.replace(/_/g, ' ').toUpperCase()}:</span>
                      <span className="font-mono" style={fieldValStyle}>
                        {typeof v === 'string' ? v : JSON.stringify(v)}
                      </span>
                    </div>
                  ))}
              </div>
            </div>

            {/* Neural Fraud Indicators */}
            <div style={cardSectionStyle}>
              <div style={sectionTitleStyle}>
                <Layers size={16} color="var(--accent-purple)" />
                <span>NEURAL FORGERY INDICATORS</span>
              </div>

              <div style={indicatorsListStyle}>
                {item.fraud_indicators && item.fraud_indicators.length > 0 ? (
                  item.fraud_indicators.map((ind, idx) => (
                    <div
                      key={idx}
                      style={{
                        ...indRowStyle,
                        borderColor: ind.detected ? 'var(--color-fake-border)' : 'var(--border-subtle)',
                        background: ind.detected ? 'rgba(239, 68, 68, 0.08)' : 'rgba(255, 255, 255, 0.02)',
                      }}
                    >
                      <div style={{ flexShrink: 0, marginTop: '2px' }}>
                        {ind.detected ? (
                          <XCircle size={16} color="var(--color-fake)" />
                        ) : (
                          <CheckCircle2 size={16} color="var(--color-authentic)" />
                        )}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#fff' }}>
                            {ind.type.replace(/_/g, ' ').toUpperCase()}
                          </span>
                          <span
                            className="font-mono"
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              color: ind.detected ? 'var(--color-fake)' : 'var(--color-authentic)',
                            }}
                          >
                            Score: {((ind.score || 0) * 100).toFixed(0)}%
                          </span>
                        </div>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px', lineHeight: 1.4 }}>
                          {ind.description}
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', padding: '1rem', textAlign: 'center' }}>
                    No specific fraud indicators triggered.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div style={footerStyle}>
          <button className="btn btn-secondary" onClick={handleExportCSV}>
            <Download size={16} />
            <span>Download Audit Record (CSV)</span>
          </button>

          <button className="btn btn-secondary" onClick={handlePrint}>
            <Printer size={16} />
            <span>Print Report</span>
          </button>
        </div>
      </div>
    </div>
  );
}

const overlayStyle = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: 'rgba(4, 7, 15, 0.88)',
  backdropFilter: 'blur(16px)',
  zIndex: 2000,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '1.5rem',
  overflowY: 'auto',
};

const modalStyle = {
  width: '100%',
  maxWidth: '850px',
  background: 'rgba(11, 16, 31, 0.98)',
  border: '1px solid var(--border-medium)',
  borderRadius: 'var(--radius-xl)',
  overflow: 'hidden',
  boxShadow: '0 24px 60px rgba(0, 0, 0, 0.8)',
};

const headerStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  padding: '1.5rem 2rem',
  borderBottom: '1px solid var(--border-subtle)',
  background: 'rgba(6, 9, 18, 0.7)',
};

const closeBtnStyle = {
  background: 'transparent',
  border: 'none',
  color: 'var(--text-dim)',
  cursor: 'pointer',
  padding: '0.4rem',
  borderRadius: 'var(--radius-sm)',
};

const bodyStyle = {
  padding: '1.75rem 2rem',
  maxHeight: '68vh',
  overflowY: 'auto',
};

const metricBox = {
  background: 'rgba(255, 255, 255, 0.03)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-md)',
  padding: '0.85rem',
  display: 'flex',
  flexDirection: 'column',
};

const metricLabel = {
  fontSize: '0.7rem',
  color: 'var(--text-dim)',
};

const metricVal = {
  fontSize: '1.25rem',
  fontWeight: 700,
  marginTop: '2px',
};

const errorNoticeBox = {
  background: 'rgba(239, 68, 68, 0.08)',
  border: '1px solid var(--color-fake-border)',
  borderRadius: 'var(--radius-md)',
  padding: '1rem',
  marginBottom: '1.5rem',
};

const cardSectionStyle = {
  background: 'rgba(6, 9, 18, 0.6)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-lg)',
  padding: '1.25rem',
};

const sectionTitleStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.5rem',
  fontSize: '0.75rem',
  fontWeight: 700,
  color: 'var(--text-muted)',
  letterSpacing: '0.05em',
  marginBottom: '1rem',
};

const fieldsTableStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.65rem',
};

const fieldRowStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  padding: '0.45rem 0',
  borderBottom: '1px solid var(--border-subtle)',
  fontSize: '0.8rem',
  gap: '1rem',
};

const fieldKeyStyle = {
  color: 'var(--text-dim)',
  fontSize: '0.72rem',
  fontWeight: 600,
  flexShrink: 0,
};

const fieldValStyle = {
  color: '#fff',
  fontWeight: 600,
  textAlign: 'right',
  wordBreak: 'break-word',
};

const indicatorsListStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.65rem',
};

const indRowStyle = {
  display: 'flex',
  gap: '0.75rem',
  padding: '0.75rem',
  borderRadius: 'var(--radius-md)',
  border: '1px solid',
};

const footerStyle = {
  display: 'flex',
  justifyContent: 'flex-end',
  gap: '0.75rem',
  padding: '1.25rem 2rem',
  background: 'rgba(6, 9, 18, 0.95)',
  borderTop: '1px solid var(--border-subtle)',
};
