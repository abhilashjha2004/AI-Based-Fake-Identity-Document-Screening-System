import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  ShieldCheck,
  AlertTriangle,
  AlertOctagon,
  Download,
  History,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Clock,
  Layers,
  FileText
} from 'lucide-react';
import { documentService } from '../../services/documentService';

export default function ScreeningResultModal({ result, onClose, onReset, onNavigate }) {
  if (!result) return null;

  const isAuthentic = result.verdict === 'authentic';
  const isFake = result.verdict === 'fake';
  const isSuspicious = result.verdict === 'suspicious';

  useEffect(() => {
    if (isAuthentic) {
      confetti({
        particleCount: 90,
        spread: 60,
        origin: { y: 0.6 },
        colors: ['#00f2fe', '#10b981', '#38bdf8', '#ffffff'],
      });
    }
  }, [isAuthentic]);

  const getVerdictDetails = () => {
    if (isAuthentic) {
      return {
        title: 'VERIFIED AUTHENTIC',
        subtitle: 'No digital alteration or mathematical checksum failure detected',
        icon: ShieldCheck,
        color: 'var(--color-authentic)',
        bg: 'var(--color-authentic-bg)',
        border: 'var(--color-authentic-border)',
      };
    }
    if (isFake) {
      return {
        title: 'FRAUDULENT / FAKE DETECTED',
        subtitle: 'Critical tampering, facial splicing, or invalid checksum flagged',
        icon: AlertOctagon,
        color: 'var(--color-fake)',
        bg: 'var(--color-fake-bg)',
        border: 'var(--color-fake-border)',
      };
    }
    return {
      title: 'SUSPICIOUS / MANUAL REVIEW',
      subtitle: 'Low confidence, blur, or anomalous reflection detected',
      icon: AlertTriangle,
      color: 'var(--color-suspicious)',
      bg: 'var(--color-suspicious-bg)',
      border: 'var(--color-suspicious-border)',
    };
  };

  const v = getVerdictDetails();
  const Icon = v.icon;

  const handleExportCSV = () => {
    documentService.exportToCSV([result]);
  };

  return (
    <div style={overlayStyle}>
      <div style={modalStyle} className="animate-fade-in">
        {/* Modal Header */}
        <div style={{ ...headerBannerStyle, backgroundColor: v.bg, borderColor: v.border }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ ...iconCircleStyle, borderColor: v.border, color: v.color }}>
              <Icon size={32} />
            </div>
            <div>
              <span className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                AUDIT ID: {result.id} · {result.document_type.toUpperCase()}
              </span>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: v.color, letterSpacing: '0.03em' }}>
                {v.title}
              </h2>
              <p style={{ fontSize: '0.825rem', color: 'var(--text-muted)' }}>{v.subtitle}</p>
            </div>
          </div>

          <button onClick={onClose} style={closeBtnStyle}>
            ✕
          </button>
        </div>

        {/* Modal Body */}
        <div style={modalBodyStyle}>
          {/* Key Metrics Grid */}
          <div className="grid-4" style={{ marginBottom: '1.5rem' }}>
            <div style={metricBoxStyle}>
              <span style={metricLabelStyle}>Overall Confidence</span>
              <span className="font-mono" style={{ ...metricValStyle, color: 'var(--primary)' }}>
                {(result.confidence_score * 100).toFixed(1)}%
              </span>
            </div>
            <div style={metricBoxStyle}>
              <span style={metricLabelStyle}>Forgery Risk Score</span>
              <span className="font-mono" style={{ ...metricValStyle, color: isFake ? 'var(--color-fake)' : isSuspicious ? 'var(--color-suspicious)' : 'var(--color-authentic)' }}>
                {((result.forgery_score || 0) * 100).toFixed(1)}%
              </span>
            </div>
            <div style={metricBoxStyle}>
              <span style={metricLabelStyle}>OCR Field Accuracy</span>
              <span className="font-mono" style={{ ...metricValStyle, color: 'var(--color-authentic)' }}>
                {((result.ocr_validation_score || 0) * 100).toFixed(1)}%
              </span>
            </div>
            <div style={metricBoxStyle}>
              <span style={metricLabelStyle}>Inference Latency</span>
              <span className="font-mono" style={metricValStyle}>
                {result.processing_time_ms || 720} ms
              </span>
            </div>
          </div>

          {/* Side by Side: OCR Extracted Fields vs Fraud Flags */}
          <div className="grid-2">
            {/* Extracted Fields */}
            <div style={cardSectionStyle}>
              <div style={sectionTitleStyle}>
                <FileText size={16} color="var(--primary)" />
                <span>OCR EXTRACTED IDENTITY ATTRIBUTES</span>
              </div>

              <div style={fieldsTableStyle}>
                {result.ocr_fields &&
                  Object.entries(result.ocr_fields).map(([key, val]) => (
                    <div key={key} style={fieldRowStyle}>
                      <span style={fieldKeyStyle}>{key.replace(/_/g, ' ').toUpperCase()}:</span>
                      <span className="font-mono" style={fieldValueStyle}>
                        {typeof val === 'string' ? val : JSON.stringify(val)}
                      </span>
                    </div>
                  ))}
              </div>
            </div>

            {/* Neural Fraud Indicators */}
            <div style={cardSectionStyle}>
              <div style={sectionTitleStyle}>
                <Layers size={16} color={v.color} />
                <span>NEURAL FORGERY INDICATORS & FLAGS</span>
              </div>

              <div style={indicatorsListStyle}>
                {result.fraud_indicators && result.fraud_indicators.length > 0 ? (
                  result.fraud_indicators.map((ind, idx) => (
                    <div
                      key={idx}
                      style={{
                        ...indicatorRowStyle,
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
                          <span style={{ fontSize: '0.825rem', fontWeight: 700, color: '#fff' }}>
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
                            Risk: {((ind.score || 0) * 100).toFixed(0)}%
                          </span>
                        </div>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px', lineHeight: 1.4 }}>
                          {ind.description}
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.825rem', padding: '1rem', textAlign: 'center' }}>
                    No fraud indicators flagged. Document layout conforms to template.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div style={modalFooterStyle}>
          <button className="btn btn-secondary" onClick={handleExportCSV}>
            <Download size={16} />
            <span>Export Audit Evidence CSV</span>
          </button>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button
              className="btn btn-secondary"
              onClick={() => {
                onClose();
                onNavigate('history');
              }}
            >
              <History size={16} />
              <span>View in History</span>
            </button>

            <button className="btn btn-primary" onClick={onReset}>
              <RotateCcw size={16} />
              <span>Screen Another Document</span>
            </button>
          </div>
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
  maxWidth: '880px',
  background: 'rgba(11, 16, 31, 0.98)',
  border: '1px solid var(--border-medium)',
  borderRadius: 'var(--radius-xl)',
  overflow: 'hidden',
  boxShadow: '0 24px 60px rgba(0, 0, 0, 0.8)',
};

const headerBannerStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '1.5rem 2rem',
  borderBottom: '1px solid',
};

const iconCircleStyle = {
  width: '54px',
  height: '54px',
  borderRadius: '50%',
  border: '1px solid',
  background: 'rgba(0, 0, 0, 0.3)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

const closeBtnStyle = {
  background: 'transparent',
  border: 'none',
  color: 'var(--text-dim)',
  fontSize: '1.25rem',
  cursor: 'pointer',
  padding: '0.5rem',
};

const modalBodyStyle = {
  padding: '1.75rem 2rem',
  maxHeight: '68vh',
  overflowY: 'auto',
};

const metricBoxStyle = {
  background: 'rgba(255, 255, 255, 0.03)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-md)',
  padding: '0.85rem',
  display: 'flex',
  flexDirection: 'column',
};

const metricLabelStyle = {
  fontSize: '0.72rem',
  color: 'var(--text-dim)',
};

const metricValStyle = {
  fontSize: '1.35rem',
  fontWeight: 700,
  marginTop: '3px',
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
  alignItems: 'flex-start',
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

const fieldValueStyle = {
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

const indicatorRowStyle = {
  display: 'flex',
  gap: '0.75rem',
  padding: '0.75rem',
  borderRadius: 'var(--radius-md)',
  border: '1px solid',
};

const modalFooterStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '1.25rem 2rem',
  background: 'rgba(6, 9, 18, 0.95)',
  borderTop: '1px solid var(--border-subtle)',
  flexWrap: 'wrap',
  gap: '1rem',
};
