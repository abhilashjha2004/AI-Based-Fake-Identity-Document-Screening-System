import React, { useState } from 'react';
import DocTypeSelector from '../components/upload/DocTypeSelector';
import FileDropzone from '../components/upload/FileDropzone';
import ImagePreview from '../components/upload/ImagePreview';
import ScreeningResultModal from '../components/upload/ScreeningResultModal';
import { documentService } from '../services/documentService';
import { useToast } from '../components/common/Toast';
import { Sparkles, Shield, AlertTriangle, CheckCircle2, History } from 'lucide-react';

export default function UploadPage({ onNavigate }) {
  const [selectedType, setSelectedType] = useState('auto');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isScreening, setIsScreening] = useState(false);
  const [screeningProgress, setScreeningProgress] = useState({ step: 1, message: '', progress: 0 });
  const [screeningResult, setScreeningResult] = useState(null);
  const { showToast } = useToast();

  const handleFileSelected = (file) => {
    setSelectedFile(file);
    setScreeningResult(null);
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setScreeningResult(null);
    setIsScreening(false);
  };

  const handleStartScreening = async () => {
    if (!selectedFile) {
      showToast({
        type: 'warning',
        title: 'No Document Loaded',
        message: 'Please drag & drop or select an identity document before screening.',
      });
      return;
    }

    try {
      setIsScreening(true);
      const result = await documentService.screenDocument(
        selectedFile,
        selectedType,
        (progressUpdate) => {
          setScreeningProgress(progressUpdate);
        }
      );

      setScreeningResult(result);
      setIsScreening(false);

      if (result.verdict === 'authentic') {
        showToast({
          type: 'success',
          title: 'Authenticity Confirmed',
          message: `${result.applicant_name} · No forgery or tampering detected.`,
        });
      } else if (result.verdict === 'fake') {
        showToast({
          type: 'error',
          title: 'Document Forgery Flagged',
          message: `High risk: ${result.fraud_indicators?.[0]?.description || 'Facial or text splice detected'}`,
        });
      } else {
        showToast({
          type: 'warning',
          title: 'Manual Review Recommended',
          message: 'Anomalies detected in document structure.',
        });
      }
    } catch (err) {
      console.error('Screening failed:', err);
      setIsScreening(false);
      showToast({
        type: 'error',
        title: 'Screening Error',
        message: 'Failed to process document. Please try again.',
      });
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setScreeningResult(null);
    setIsScreening(false);
  };

  return (
    <div style={pageContainerStyle}>
      <div className="container">
        {/* Page Header */}
        <div style={headerStyle}>
          <div>
            <div className="badge badge-glow" style={badgeStyle}>
              <Shield size={14} color="var(--primary)" />
              <span>IDENTITY SCREENING TERMINAL</span>
            </div>
            <h1 style={titleStyle}>
              Upload & Screen <span className="text-gradient">Identity Document</span>
            </h1>
            <p style={subtitleStyle}>
              Screen Aadhaar, PAN, Passport, Driving License, or Voter ID for photo splicing, font forgery, and algorithmic checksum validity.
            </p>
          </div>

          <button
            className="btn btn-secondary"
            onClick={() => onNavigate('history')}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <History size={16} />
            <span>Audit History Log</span>
          </button>
        </div>

        {/* Document Type Selector */}
        <DocTypeSelector selectedType={selectedType} onSelectType={setSelectedType} />

        {/* Dropzone or Preview */}
        {!selectedFile ? (
          <FileDropzone onFileSelected={handleFileSelected} />
        ) : (
          <ImagePreview
            file={selectedFile}
            onRemove={handleRemoveFile}
            onStartScreening={handleStartScreening}
            isScreening={isScreening}
          />
        )}

        {/* Screening Progress Bar Overlay (when active) */}
        {isScreening && (
          <div style={progressCardStyle} className="card card-glow animate-fade-in">
            <div style={progressHeaderStyle}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <div className="animate-spin" style={progressSpinner} />
                <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#fff' }}>
                  {screeningProgress.message || 'Initializing Neural Pipeline...'}
                </span>
              </div>
              <span className="font-mono" style={{ fontSize: '0.85rem', color: 'var(--primary)', fontWeight: 700 }}>
                {screeningProgress.progress}%
              </span>
            </div>

            <div style={progressBarTrack}>
              <div style={{ ...progressBarFill, width: `${screeningProgress.progress}%` }} />
            </div>

            <div style={progressStepsRow}>
              <span style={{ ...stepLabel, color: screeningProgress.step >= 1 ? 'var(--primary)' : 'var(--text-dim)' }}>
                1. Orientation & Preprocess
              </span>
              <span style={{ ...stepLabel, color: screeningProgress.step >= 2 ? 'var(--primary)' : 'var(--text-dim)' }}>
                2. Classification
              </span>
              <span style={{ ...stepLabel, color: screeningProgress.step >= 3 ? 'var(--primary)' : 'var(--text-dim)' }}>
                3. OCR & Checksum
              </span>
              <span style={{ ...stepLabel, color: screeningProgress.step >= 4 ? 'var(--primary)' : 'var(--text-dim)' }}>
                4. CNN/ViT Forgery Model
              </span>
            </div>
          </div>
        )}

        {/* Screening Result Modal */}
        {screeningResult && (
          <ScreeningResultModal
            result={screeningResult}
            onClose={() => setScreeningResult(null)}
            onReset={handleReset}
            onNavigate={onNavigate}
          />
        )}
      </div>
    </div>
  );
}

const pageContainerStyle = {
  padding: '2.5rem 0 4rem',
  minHeight: '80vh',
};

const headerStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  marginBottom: '2rem',
  flexWrap: 'wrap',
  gap: '1rem',
};

const badgeStyle = {
  background: 'rgba(0, 242, 254, 0.08)',
  color: 'var(--primary)',
  border: '1px solid var(--border-bright)',
  marginBottom: '0.6rem',
};

const titleStyle = {
  fontSize: '2.4rem',
  fontWeight: 800,
  lineHeight: 1.2,
  color: '#fff',
  marginBottom: '0.5rem',
};

const subtitleStyle = {
  fontSize: '0.95rem',
  color: 'var(--text-muted)',
  maxWidth: '650px',
};

const progressCardStyle = {
  background: 'rgba(11, 17, 33, 0.95)',
  border: '1px solid var(--border-bright)',
  borderRadius: 'var(--radius-lg)',
  padding: '1.5rem',
  marginBottom: '2rem',
};

const progressHeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '0.85rem',
};

const progressSpinner = {
  width: '18px',
  height: '18px',
  border: '2px solid rgba(0, 242, 254, 0.2)',
  borderTop: '2px solid var(--primary)',
  borderRadius: '50%',
};

const progressBarTrack = {
  width: '100%',
  height: '8px',
  borderRadius: 'var(--radius-pill)',
  background: 'rgba(255, 255, 255, 0.06)',
  overflow: 'hidden',
  marginBottom: '1rem',
};

const progressBarFill = {
  height: '100%',
  background: 'var(--primary-gradient)',
  boxShadow: '0 0 12px var(--primary-glow)',
  transition: 'width 0.3s ease-out',
};

const progressStepsRow = {
  display: 'flex',
  justifyContent: 'space-between',
  flexWrap: 'wrap',
  gap: '0.5rem',
};

const stepLabel = {
  fontSize: '0.72rem',
  fontWeight: 600,
};
