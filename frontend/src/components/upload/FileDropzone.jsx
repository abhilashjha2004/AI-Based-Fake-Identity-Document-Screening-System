import React, { useState, useRef } from 'react';
import { UploadCloud, File, Image, CheckCircle, AlertTriangle, Sparkles, FolderUp } from 'lucide-react';
import { useToast } from '../common/Toast';

export default function FileDropzone({ onFileSelected }) {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef(null);
  const { showToast } = useToast();

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const validateAndProcessFile = (file) => {
    if (!file) return;

    // Check size (Max 20MB)
    const maxSize = 20 * 1024 * 1024;
    if (file.size > maxSize) {
      showToast({
        type: 'error',
        title: 'File Too Large',
        message: `File size exceeds 20MB limit. Current: ${(file.size / (1024 * 1024)).toFixed(1)}MB`,
      });
      return;
    }

    // Check extension / mime type
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/tiff', 'application/pdf'];
    const validExts = ['.jpg', '.jpeg', '.png', '.webp', '.tiff', '.pdf'];
    const hasValidExt = validExts.some((ext) => file.name.toLowerCase().endsWith(ext));

    if (!validTypes.includes(file.type) && !hasValidExt) {
      showToast({
        type: 'error',
        title: 'Unsupported File Format',
        message: 'Please upload a JPEG, PNG, WEBP, or PDF identity document.',
      });
      return;
    }

    showToast({
      type: 'success',
      title: 'Document Loaded',
      message: `${file.name} ready for AI forgery screening.`,
    });

    onFileSelected(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndProcessFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInputChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      validateAndProcessFile(e.target.files[0]);
    }
  };

  // Quick Sample Loader
  const loadSampleDocument = (type, isTampered) => {
    // Generate simulated image file using an offscreen canvas
    const canvas = document.createElement('canvas');
    canvas.width = 856;
    canvas.height = 540;
    const ctx = canvas.getContext('2d');

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    if (type === 'aadhaar') {
      grad.addColorStop(0, '#f8fafc');
      grad.addColorStop(1, '#e2e8f0');
    } else if (type === 'pan') {
      grad.addColorStop(0, '#e0f2fe');
      grad.addColorStop(1, '#bae6fd');
    } else {
      grad.addColorStop(0, '#0f172a');
      grad.addColorStop(1, '#1e293b');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Border & Emblem
    ctx.strokeStyle = type === 'passport' ? '#38bdf8' : '#0284c7';
    ctx.lineWidth = 4;
    ctx.strokeRect(15, 15, canvas.width - 30, canvas.height - 30);

    // Title
    ctx.fillStyle = type === 'passport' ? '#ffffff' : '#0f172a';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(
      type === 'aadhaar' ? 'UNIQUE IDENTIFICATION AUTHORITY OF INDIA' :
      type === 'pan' ? 'INCOME TAX DEPARTMENT - GOVT. OF INDIA' : 'REPUBLIC OF INDIA - PASSPORT',
      50,
      60
    );

    // Photo Box
    ctx.fillStyle = isTampered ? '#fca5a5' : '#cbd5e1';
    ctx.fillRect(50, 110, 160, 200);
    ctx.strokeStyle = isTampered ? '#ef4444' : '#64748b';
    ctx.lineWidth = 2;
    ctx.strokeRect(50, 110, 160, 200);

    ctx.fillStyle = '#1e293b';
    ctx.font = '14px sans-serif';
    ctx.fillText(isTampered ? '[TAMPERED PHOTO]' : '[GENUINE PHOTO]', 60, 210);

    // Content Text
    ctx.fillStyle = type === 'passport' ? '#f1f5f9' : '#1e293b';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(isTampered ? 'Vikramaditya Verma' : 'Rahul Sharma', 240, 140);

    ctx.font = '16px monospace';
    ctx.fillText(
      type === 'aadhaar' ? 'DOB: 14/08/1992   Gender: MALE' :
      type === 'pan' ? 'DOB: 22/05/1988   FATHER: OMPRAKASH' : 'DOB: 03/11/1995   EXP: 02/11/2032',
      240,
      180
    );

    ctx.font = 'bold 24px monospace';
    ctx.fillStyle = isTampered ? '#b91c1c' : '#0369a1';
    ctx.fillText(
      type === 'aadhaar' ? (isTampered ? '9918 2038 0019 [INVALID]' : '4829 1049 8921') :
      type === 'pan' ? (isTampered ? 'ABCDE1234F [5th CHAR FAIL]' : 'ABCSH4920F') : 'Z9401823',
      240,
      240
    );

    if (isTampered) {
      // Draw visible red tamper boundary
      ctx.strokeStyle = '#ef4444';
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(40, 100, 180, 220);
      ctx.strokeRect(230, 210, 400, 45);
      ctx.setLineDash([]);
    }

    canvas.toBlob((blob) => {
      const fileName = isTampered
        ? `tampered_${type}_fraud_sample.png`
        : `genuine_${type}_verified_sample.png`;
      const sampleFile = new window.File([blob], fileName, { type: 'image/png' });
      validateAndProcessFile(sampleFile);
    }, 'image/png');
  };

  return (
    <div style={containerStyle}>
      <div style={headerStyle}>
        <span style={labelStyle}>STEP 2: DROP IDENTITY DOCUMENT FILE</span>
        <span style={hintStyle}>Max 20MB · JPG, PNG, WEBP, PDF</span>
      </div>

      {/* Drop Zone Box */}
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        style={{
          ...dropzoneStyle,
          borderColor: isDragOver ? 'var(--primary)' : 'var(--border-medium)',
          backgroundColor: isDragOver ? 'rgba(0, 242, 254, 0.08)' : 'rgba(12, 17, 32, 0.7)',
          boxShadow: isDragOver ? '0 0 30px var(--primary-glow)' : 'none',
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,.pdf,.tiff"
          onChange={handleFileInputChange}
          style={{ display: 'none' }}
        />

        <div style={iconCircleStyle}>
          <UploadCloud size={36} color="var(--primary)" />
        </div>

        <div style={{ textAlign: 'center' }}>
          <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#fff', marginBottom: '0.4rem' }}>
            Drag & drop document here, or <span className="text-gradient">browse file</span>
          </h3>
          <p style={{ fontSize: '0.825rem', color: 'var(--text-muted)' }}>
            Supports Aadhaar Card, PAN Card, Passport, Driving License & Voter ID
          </p>
        </div>

        <div style={badgesRow}>
          <span className="badge" style={badgeStyle}>JPEG / PNG</span>
          <span className="badge" style={badgeStyle}>WEBP</span>
          <span className="badge" style={badgeStyle}>PDF</span>
          <span className="badge" style={badgeStyle}>Max 20MB</span>
        </div>
      </div>

      {/* Instant Test Samples */}
      <div style={samplesBoxStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-dim)', fontSize: '0.78rem' }}>
          <Sparkles size={14} color="var(--primary)" />
          <span>Don't have a document on hand? Try our instant verified samples:</span>
        </div>

        <div style={sampleButtonsRow}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={(e) => { e.stopPropagation(); loadSampleDocument('aadhaar', false); }}
            style={sampleBtnStyle}
          >
            <CheckCircle size={14} color="var(--color-authentic)" />
            <span>Genuine Aadhaar Card</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={(e) => { e.stopPropagation(); loadSampleDocument('pan', true); }}
            style={sampleBtnStyle}
          >
            <AlertTriangle size={14} color="var(--color-fake)" />
            <span>Forged PAN Card (Splice + Font)</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={(e) => { e.stopPropagation(); loadSampleDocument('passport', false); }}
            style={sampleBtnStyle}
          >
            <CheckCircle size={14} color="var(--color-authentic)" />
            <span>Genuine Passport (MRZ 9303)</span>
          </button>
        </div>
      </div>
    </div>
  );
}

const containerStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.85rem',
  marginBottom: '1.5rem',
};

const headerStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  flexWrap: 'wrap',
};

const labelStyle = {
  fontSize: '0.72rem',
  fontWeight: 700,
  letterSpacing: '0.06em',
  color: 'var(--text-dim)',
};

const hintStyle = {
  fontSize: '0.75rem',
  color: 'var(--text-dim)',
};

const dropzoneStyle = {
  border: '2px dashed',
  borderRadius: 'var(--radius-xl)',
  padding: '3rem 2rem',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '1.25rem',
  cursor: 'pointer',
  transition: 'all var(--transition-normal)',
  minHeight: '230px',
};

const iconCircleStyle = {
  width: '70px',
  height: '70px',
  borderRadius: '50%',
  background: 'rgba(0, 242, 254, 0.1)',
  border: '1px solid var(--border-bright)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  boxShadow: '0 0 20px var(--primary-glow)',
};

const badgesRow = {
  display: 'flex',
  gap: '0.5rem',
  flexWrap: 'wrap',
};

const badgeStyle = {
  background: 'rgba(255, 255, 255, 0.04)',
  border: '1px solid var(--border-subtle)',
  color: 'var(--text-dim)',
  fontSize: '0.7rem',
};

const samplesBoxStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.65rem',
  padding: '0.9rem 1.15rem',
  borderRadius: 'var(--radius-md)',
  background: 'rgba(255, 255, 255, 0.02)',
  border: '1px solid var(--border-subtle)',
};

const sampleButtonsRow = {
  display: 'flex',
  gap: '0.65rem',
  flexWrap: 'wrap',
};

const sampleBtnStyle = {
  fontSize: '0.78rem',
  padding: '0.45rem 0.85rem',
};
