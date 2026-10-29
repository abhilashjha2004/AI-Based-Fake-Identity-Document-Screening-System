import React, { useState, useEffect } from 'react';
import { ZoomIn, ZoomOut, RotateCw, RefreshCw, Layers, ShieldAlert, Sparkles, X, CheckCircle2, AlertOctagon } from 'lucide-react';

export default function ImagePreview({ file, onRemove, onStartScreening, isScreening }) {
  const [previewUrl, setPreviewUrl] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showBoxes, setShowBoxes] = useState(true);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);

    // Calculate dimensions
    const img = new window.Image();
    img.src = url;
    img.onload = () => {
      setDimensions({ width: img.naturalWidth, height: img.naturalHeight });
    };

    return () => URL.revokeObjectURL(url);
  }, [file]);

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 0.25, 2.5));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 0.25, 0.75));
  const handleRotate = () => setRotation((prev) => (prev + 90) % 360);
  const handleReset = () => {
    setZoom(1);
    setRotation(0);
  };

  const isTamperedSim = file?.name?.toLowerCase().includes('tamper') || file?.name?.toLowerCase().includes('fake');

  return (
    <div style={containerStyle}>
      {/* Top Header & Controls */}
      <div style={controlsBarStyle}>
        {/* File Metadata */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#fff' }}>
            {file.name}
          </span>
          <span className="badge font-mono" style={badgeStyle}>
            {(file.size / 1024).toFixed(1)} KB
          </span>
          {dimensions.width > 0 && (
            <span className="badge font-mono" style={badgeStyle}>
              {dimensions.width} × {dimensions.height} px
            </span>
          )}
        </div>

        {/* Viewport Control Tools */}
        <div style={toolsGroupStyle}>
          <button
            onClick={handleZoomIn}
            className="btn btn-secondary btn-sm"
            title="Zoom In"
            style={toolBtnStyle}
          >
            <ZoomIn size={15} />
          </button>
          <button
            onClick={handleZoomOut}
            className="btn btn-secondary btn-sm"
            title="Zoom Out"
            style={toolBtnStyle}
          >
            <ZoomOut size={15} />
          </button>
          <button
            onClick={handleRotate}
            className="btn btn-secondary btn-sm"
            title="Rotate 90° Clockwise"
            style={toolBtnStyle}
          >
            <RotateCw size={15} />
          </button>
          <button
            onClick={handleReset}
            className="btn btn-secondary btn-sm"
            title="Reset Viewport"
            style={toolBtnStyle}
          >
            <RefreshCw size={15} />
          </button>

          <div style={dividerStyle} />

          {/* Tamper Heatmap Overlay Toggle */}
          <button
            onClick={() => setShowHeatmap(!showHeatmap)}
            className="btn btn-secondary btn-sm"
            style={{
              ...toolBtnStyle,
              background: showHeatmap ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255, 255, 255, 0.05)',
              color: showHeatmap ? 'var(--color-fake)' : 'var(--text-muted)',
              borderColor: showHeatmap ? 'var(--color-fake-border)' : 'var(--border-subtle)',
            }}
          >
            <ShieldAlert size={14} />
            <span>ELA Tamper Mask</span>
          </button>

          {/* OCR Bounding Boxes Toggle */}
          <button
            onClick={() => setShowBoxes(!showBoxes)}
            className="btn btn-secondary btn-sm"
            style={{
              ...toolBtnStyle,
              background: showBoxes ? 'rgba(0, 242, 254, 0.15)' : 'rgba(255, 255, 255, 0.05)',
              color: showBoxes ? 'var(--primary)' : 'var(--text-muted)',
              borderColor: showBoxes ? 'var(--border-bright)' : 'var(--border-subtle)',
            }}
          >
            <Layers size={14} />
            <span>OCR Zones</span>
          </button>

          <button
            onClick={onRemove}
            className="btn btn-secondary btn-sm"
            title="Remove Document"
            style={{ ...toolBtnStyle, color: 'var(--color-fake)' }}
          >
            <X size={15} />
            <span>Remove</span>
          </button>
        </div>
      </div>

      {/* Image Viewport Canvas */}
      <div style={viewportContainerStyle}>
        {/* Radar scan line when screening */}
        {isScreening && <div className="scanner-line" />}

        <div
          style={{
            position: 'relative',
            transform: `scale(${zoom}) rotate(${rotation}deg)`,
            transformOrigin: 'center center',
            transition: 'transform 0.2s ease-out',
            maxWidth: '100%',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          {previewUrl && (
            <img
              src={previewUrl}
              alt="Identity Document Preview"
              style={{
                maxWidth: '100%',
                maxHeight: '480px',
                borderRadius: 'var(--radius-md)',
                objectFit: 'contain',
                boxShadow: '0 8px 30px rgba(0, 0, 0, 0.7)',
                border: '1px solid var(--border-medium)',
              }}
            />
          )}

          {/* Simulated ELA / Tamper Heatmap Overlay */}
          {showHeatmap && (
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: isTamperedSim
                  ? 'radial-gradient(circle at 18% 45%, rgba(239, 68, 68, 0.75) 0%, rgba(245, 158, 11, 0.3) 25%, transparent 50%), radial-gradient(circle at 65% 55%, rgba(239, 68, 68, 0.6) 0%, transparent 35%)'
                  : 'radial-gradient(circle at 50% 50%, rgba(16, 185, 129, 0.15) 0%, transparent 60%)',
                mixBlendMode: 'screen',
                pointerEvents: 'none',
                borderRadius: 'var(--radius-md)',
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'flex-end',
                padding: '1rem',
              }}
            >
              <div
                style={{
                  background: 'rgba(0, 0, 0, 0.85)',
                  padding: '0.4rem 0.8rem',
                  borderRadius: 'var(--radius-sm)',
                  border: isTamperedSim ? '1px solid var(--color-fake)' : '1px solid var(--color-authentic)',
                  fontSize: '0.72rem',
                  color: isTamperedSim ? 'var(--color-fake)' : 'var(--color-authentic)',
                  fontWeight: 700,
                  fontFamily: 'JetBrains Mono, monospace',
                }}
              >
                {isTamperedSim ? '⚠️ RESAMPLING DISCREPANCY LOCATED' : '✓ HOMOGENEOUS NOISE DISTRIBUTION'}
              </div>
            </div>
          )}

          {/* Simulated OCR Bounding Boxes */}
          {showBoxes && (
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                pointerEvents: 'none',
                borderRadius: 'var(--radius-md)',
              }}
            >
              {/* Simulated boxes */}
              <div style={ocrBox(10, 4, 80, 10, 'var(--primary)')}>
                <span style={ocrBoxTag('var(--primary)')}>DOC_HEADER</span>
              </div>
              <div style={ocrBox(20, 5, 25, 45, 'var(--accent-purple)')}>
                <span style={ocrBoxTag('var(--accent-purple)')}>BIOMETRIC_PORTRAIT</span>
              </div>
              <div style={ocrBox(22, 35, 55, 12, 'var(--primary)')}>
                <span style={ocrBoxTag('var(--primary)')}>APPLICANT_NAME</span>
              </div>
              <div style={ocrBox(38, 35, 50, 10, 'var(--primary)')}>
                <span style={ocrBoxTag('var(--primary)')}>DOB / GENDER</span>
              </div>
              <div style={ocrBox(52, 35, 58, 14, isTamperedSim ? 'var(--color-fake)' : 'var(--color-authentic)')}>
                <span style={ocrBoxTag(isTamperedSim ? 'var(--color-fake)' : 'var(--color-authentic)')}>
                  {isTamperedSim ? 'ID_CHECKSUM_FAIL' : 'ID_NUMBER_VERIFIED'}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Start Screening Bottom Action Bar */}
      <div style={screeningActionBarStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)', fontSize: '0.825rem' }}>
          <Sparkles size={16} color="var(--primary)" />
          <span>Clicking analyze triggers CNN/ViT Forgery detection + EasyOCR field parsing.</span>
        </div>

        <button
          className="btn btn-primary btn-lg"
          onClick={onStartScreening}
          disabled={isScreening}
          style={{
            minWidth: '240px',
            opacity: isScreening ? 0.7 : 1,
            cursor: isScreening ? 'not-allowed' : 'pointer',
          }}
        >
          {isScreening ? (
            <>
              <div className="animate-spin" style={spinnerStyle} />
              <span>Analyzing Document...</span>
            </>
          ) : (
            <>
              <Sparkles size={18} />
              <span>Execute AI Screening</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

// Bounding box helper
const ocrBox = (top, left, width, height, color) => ({
  position: 'absolute',
  top: `${top}%`,
  left: `${left}%`,
  width: `${width}%`,
  height: `${height}%`,
  border: `1.5px dashed ${color}`,
  backgroundColor: `rgba(0, 0, 0, 0.1)`,
  borderRadius: '2px',
});

const ocrBoxTag = (color) => ({
  position: 'absolute',
  top: '-16px',
  left: '0',
  fontSize: '0.58rem',
  fontWeight: 700,
  fontFamily: 'JetBrains Mono, monospace',
  color: '#fff',
  backgroundColor: color,
  padding: '1px 4px',
  borderRadius: '2px',
  lineHeight: 1,
});

const containerStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '1rem',
  background: 'rgba(11, 16, 31, 0.85)',
  border: '1px solid var(--border-medium)',
  borderRadius: 'var(--radius-xl)',
  padding: '1.5rem',
  marginBottom: '2rem',
};

const controlsBarStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '1rem',
  borderBottom: '1px solid var(--border-subtle)',
  paddingBottom: '1rem',
};

const badgeStyle = {
  background: 'rgba(255, 255, 255, 0.05)',
  color: 'var(--text-muted)',
  border: '1px solid var(--border-subtle)',
  fontSize: '0.72rem',
};

const toolsGroupStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.45rem',
  flexWrap: 'wrap',
};

const toolBtnStyle = {
  padding: '0.4rem 0.65rem',
  fontSize: '0.78rem',
};

const dividerStyle = {
  width: '1px',
  height: '24px',
  backgroundColor: 'var(--border-subtle)',
  margin: '0 0.25rem',
};

const viewportContainerStyle = {
  position: 'relative',
  minHeight: '380px',
  maxHeight: '520px',
  overflow: 'hidden',
  background: 'radial-gradient(circle at 50% 50%, rgba(15, 23, 42, 0.9) 0%, rgba(6, 9, 18, 0.98) 100%)',
  borderRadius: 'var(--radius-lg)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '1.5rem',
  border: '1px solid var(--border-subtle)',
};

const screeningActionBarStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '1rem',
  borderTop: '1px solid var(--border-subtle)',
  paddingTop: '1.25rem',
};

const spinnerStyle = {
  width: '16px',
  height: '16px',
  border: '2px solid rgba(0, 0, 0, 0.2)',
  borderTop: '2px solid #000',
  borderRadius: '50%',
};
