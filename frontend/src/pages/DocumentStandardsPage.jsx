import React, { useState } from 'react';
import { CheckCircle2, Clock, Info, ArrowRight } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import { DOCUMENT_STANDARDS, MAX_UPLOAD_SIZE_MB } from '../constants/documents';

export default function DocumentStandardsPage({ onNavigate }) {
  const [activeId, setActiveId] = useState(DOCUMENT_STANDARDS[0].id);
  const activeDoc =
    DOCUMENT_STANDARDS.find((d) => d.id === activeId) || DOCUMENT_STANDARDS[0];

  return (
    <div>
      <PageHeader
        title="Document Standards"
        subtitle="Reference schemas, expected identifier formats, OCR extraction fields, and check coverage for supported Indian identity documents."
        actions={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate('verify')}
          >
            <span>Verify a Document</span>
            <ArrowRight size={14} />
          </button>
        }
      />

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Supported Document Categories"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px',
          marginBottom: '20px',
          borderBottom: '1px solid var(--color-border)',
          paddingBottom: '12px',
        }}
      >
        {DOCUMENT_STANDARDS.map((doc) => {
          const isActive = doc.id === activeDoc.id;
          return (
            <button
              key={doc.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveId(doc.id)}
              className={isActive ? 'btn btn-dark btn-sm' : 'btn btn-secondary btn-sm'}
            >
              {doc.name}
            </button>
          );
        })}
      </div>

      {/* Selected Standard Details */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div className="surface-card" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--color-text)' }}>
                {activeDoc.name}
              </h2>
              <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
                Issuing Authority: {activeDoc.issuingAuthority}
              </p>
              <p style={{ fontSize: '13px', color: 'var(--color-text)', marginTop: '10px', maxWidth: '680px' }}>
                {activeDoc.description}
              </p>
            </div>

            <div
              style={{
                padding: '12px 16px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-surface-muted)',
                border: '1px solid var(--color-border)',
                minWidth: '240px',
              }}
            >
              <div style={labelStyle}>Supported Upload Types</div>
              <div style={{ fontSize: '13px', fontWeight: 600, marginTop: '4px' }}>
                {activeDoc.acceptedFileTypes.join(', ')} (Max {MAX_UPLOAD_SIZE_MB} MB)
              </div>
              <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
                {activeDoc.backSideNote}
              </div>
            </div>
          </div>

          <div
            style={{
              marginTop: '20px',
              paddingTop: '16px',
              borderTop: '1px solid var(--color-border)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '16px',
            }}
          >
            <div>
              <div style={labelStyle}>Expected Structure</div>
              <div style={{ fontSize: '13px', fontWeight: 500, marginTop: '4px' }}>
                {activeDoc.expectedFormat}
              </div>
            </div>
            <div>
              <div style={labelStyle}>Validation Pattern (Codebase Regex)</div>
              <div
                className="font-mono"
                style={{
                  fontSize: '12px',
                  marginTop: '4px',
                  padding: '4px 8px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--color-surface-muted)',
                  border: '1px solid var(--color-border)',
                  display: 'inline-block',
                }}
              >
                {activeDoc.regexPattern}
              </div>
            </div>
          </div>
        </div>

        <div className="grid-2">
          {/* OCR Extraction Fields */}
          <div className="surface-card" style={{ padding: '20px 24px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 600, marginBottom: '4px' }}>
              OCR Extraction Schema
            </h3>
            <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginBottom: '12px' }}>
              Fields defined in <code className="font-mono">ml/models/ocr_pipeline/extractor.py</code>.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {activeDoc.ocrFields.map((field) => (
                <div
                  key={field.key}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 12px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--color-surface-muted)',
                    border: '1px solid var(--color-border)',
                  }}
                >
                  <span style={{ fontSize: '13px', fontWeight: 500 }}>{field.label}</span>
                  <code className="font-mono" style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                    {field.key}
                  </code>
                </div>
              ))}
            </div>
          </div>

          {/* Applicable Checks */}
          <div className="surface-card" style={{ padding: '20px 24px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 600, marginBottom: '4px' }}>
              Validation & Screening Checks
            </h3>
            <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginBottom: '12px' }}>
              Distinguishes rules implemented in the codebase from planned ML pipeline modules.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {activeDoc.checks.map((chk) => {
                const isRule = chk.status === 'supported_rule';
                return (
                  <div
                    key={chk.id}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--color-border)',
                      backgroundColor: 'var(--color-surface)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '13px', fontWeight: 600 }}>{chk.name}</span>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontSize: '11px',
                          fontWeight: 500,
                          padding: '2px 8px',
                          borderRadius: '999px',
                          backgroundColor: isRule ? 'var(--color-success-bg)' : '#F8FAFC',
                          color: isRule ? 'var(--color-success)' : 'var(--color-text-secondary)',
                          border: `1px solid ${isRule ? 'var(--color-success-border)' : 'var(--color-border)'}`,
                        }}
                      >
                        {isRule ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                        <span>{isRule ? 'Supported Check' : 'Planned / Pipeline'}</span>
                      </span>
                    </div>
                    <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
                      {chk.description}
                    </p>
                    <p style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                      {chk.detail}
                    </p>
                  </div>
                );
              })}

              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--color-info-bg)',
                  border: '1px solid var(--color-info-border)',
                  fontSize: '12px',
                }}
              >
                <Info size={14} color="var(--color-blue)" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>
                  <strong>Informational Guidance:</strong> Automated format validation verifies
                  syntactic structure only and does not replace official issuing-authority verification.
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const labelStyle = {
  fontSize: '11px',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  color: 'var(--color-text-secondary)',
};
