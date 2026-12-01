import React, { useState, useRef, useEffect } from 'react';
import { UploadCloud, FileText, Trash2, RefreshCw, AlertCircle } from 'lucide-react';
import {
  ACCEPTED_UPLOAD_MIME_TYPES,
  ACCEPTED_UPLOAD_EXTENSIONS,
  MAX_UPLOAD_SIZE_BYTES,
  MAX_UPLOAD_SIZE_MB,
} from '../../constants/documents';
import { formatFileSize } from '../../utils/formatters';

export default function FileUpload({
  file,
  onFileSelect,
  onRemoveFile,
  disabled = false,
  selectedStandard,
}) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [previewUrl, setPreviewUrl] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return undefined;
    }
    if (file.type && file.type.startsWith('image/')) {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    setPreviewUrl(null);
    return undefined;
  }, [file]);

  const validateFile = (candidate) => {
    if (!candidate) return;
    setValidationError('');

    const nameLower = candidate.name.toLowerCase();
    const validExt = ACCEPTED_UPLOAD_EXTENSIONS.some((ext) => nameLower.endsWith(ext));
    const validMime = ACCEPTED_UPLOAD_MIME_TYPES.includes(candidate.type);

    if (!validMime && !validExt) {
      setValidationError(
        `Unsupported file format (${candidate.type || 'unknown'}). Allowed formats: JPEG, PNG, PDF.`
      );
      return;
    }

    if (candidate.size > MAX_UPLOAD_SIZE_BYTES) {
      setValidationError(
        `File size (${formatFileSize(candidate.size)}) exceeds the ${MAX_UPLOAD_SIZE_MB} MB backend limit.`
      );
      return;
    }

    if (candidate.size === 0) {
      setValidationError('The selected file is empty.');
      return;
    }

    onFileSelect(candidate);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (disabled) return;
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateFile(e.dataTransfer.files[0]);
    }
  };

  const handleInputChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      validateFile(e.target.files[0]);
    }
    e.target.value = '';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
        onChange={handleInputChange}
        style={{ display: 'none' }}
        disabled={disabled}
      />

      {validationError && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 12px',
            backgroundColor: 'var(--color-error-bg)',
            border: '1px solid var(--color-error-border)',
            borderRadius: 'var(--radius-md)',
            color: 'var(--color-error)',
            fontSize: '12px',
          }}
        >
          <AlertCircle size={15} style={{ flexShrink: 0 }} />
          <span>{validationError}</span>
        </div>
      )}

      {!file ? (
        <div
          role="button"
          tabIndex={0}
          onDragEnter={(e) => {
            e.preventDefault();
            if (!disabled) setIsDragOver(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setIsDragOver(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDragOver(false);
          }}
          onDrop={handleDrop}
          onClick={() => !disabled && inputRef.current?.click()}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !disabled) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          style={{
            border: `1.5px dashed ${isDragOver ? 'var(--color-blue)' : 'var(--color-border-strong)'}`,
            backgroundColor: isDragOver ? 'var(--color-blue-soft)' : 'var(--color-surface-muted)',
            borderRadius: 'var(--radius-lg)',
            padding: '32px 24px',
            textAlign: 'center',
            cursor: disabled ? 'not-allowed' : 'pointer',
            transition: 'border-color 0.15s ease, background-color 0.15s ease',
          }}
        >
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '999px',
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-blue)',
              marginBottom: '12px',
            }}
          >
            <UploadCloud size={20} />
          </div>

          <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-text)' }}>
            Drag and drop your {selectedStandard?.name || 'identity document'} here, or{' '}
            <span style={{ color: 'var(--color-blue)', textDecoration: 'underline' }}>
              browse files
            </span>
          </div>

          <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '6px' }}>
            Accepted formats: <strong>JPEG, PNG, PDF</strong> · Maximum file size:{' '}
            <strong>{MAX_UPLOAD_SIZE_MB} MB</strong>
          </div>

          {selectedStandard && (
            <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '6px' }}>
              {selectedStandard.backSideNote}
            </div>
          )}
        </div>
      ) : (
        <div
          className="surface-card"
          style={{
            padding: '16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Uploaded document preview"
                style={{
                  width: '84px',
                  height: '56px',
                  objectFit: 'cover',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--color-border)',
                  flexShrink: 0,
                }}
              />
            ) : (
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-surface-muted)',
                  border: '1px solid var(--color-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--color-primary)',
                  flexShrink: 0,
                }}
              >
                <FileText size={22} />
              </div>
            )}

            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: '13px',
                  fontWeight: 600,
                  color: 'var(--color-text)',
                  wordBreak: 'break-word',
                }}
              >
                {file.name}
              </div>
              <div
                className="font-mono"
                style={{
                  fontSize: '12px',
                  color: 'var(--color-text-secondary)',
                  marginTop: '2px',
                }}
              >
                {formatFileSize(file.size)} · {file.type || 'Document'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => inputRef.current?.click()}
              disabled={disabled}
            >
              <RefreshCw size={13} />
              <span>Replace</span>
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={onRemoveFile}
              disabled={disabled}
            >
              <Trash2 size={13} />
              <span>Remove</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
