import React, { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { isSensitiveField, maskSensitiveValue } from '../../utils/formatters';
import { useApp } from '../../store/AppContext';

export default function ExtractedFields({ ocrFields, allowReveal = true }) {
  const { preferences } = useApp();
  const [revealedKeys, setRevealedKeys] = useState({});

  const entries =
    ocrFields && typeof ocrFields === 'object' ? Object.entries(ocrFields) : [];

  const toggleReveal = (key) => {
    setRevealedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="surface-card" style={{ padding: '20px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '12px',
        }}
      >
        <div>
          <h2 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--color-text)' }}>
            Extracted Information
          </h2>
          <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
            Sensitive identifiers are masked by default for privacy protection.
          </p>
        </div>
        <Lock size={15} color="var(--color-text-secondary)" />
      </div>

      {entries.length === 0 ? (
        <div
          style={{
            padding: '24px 16px',
            backgroundColor: 'var(--color-surface-muted)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            fontSize: '13px',
            color: 'var(--color-text-secondary)',
            textAlign: 'center',
          }}
        >
          No OCR fields have been returned by the backend for this record yet.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {entries.map(([key, val]) => {
            const sensitive = isSensitiveField(key);
            const defaultMasked = preferences.maskSensitiveByDefault && sensitive;
            const isRevealed = Boolean(revealedKeys[key]);
            const displayValue =
              defaultMasked && !isRevealed
                ? maskSensitiveValue(val)
                : typeof val === 'string'
                ? val
                : JSON.stringify(val);

            return (
              <div
                key={key}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '10px 0',
                  borderBottom: '1px solid var(--color-border)',
                }}
              >
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 500,
                    color: 'var(--color-text-secondary)',
                    textTransform: 'capitalize',
                  }}
                >
                  {key.replace(/_/g, ' ')}
                </span>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span
                    className={sensitive ? 'font-mono' : undefined}
                    style={{
                      fontSize: '13px',
                      fontWeight: 500,
                      color: 'var(--color-text)',
                      textAlign: 'right',
                      wordBreak: 'break-word',
                    }}
                  >
                    {displayValue}
                  </span>

                  {sensitive && allowReveal && (
                    <button
                      type="button"
                      onClick={() => toggleReveal(key)}
                      aria-label={isRevealed ? `Hide ${key}` : `Reveal ${key}`}
                      title={isRevealed ? 'Mask value' : 'Reveal value'}
                      className="no-print"
                      style={{
                        background: 'transparent',
                        border: '1px solid var(--color-border)',
                        borderRadius: 'var(--radius-sm)',
                        padding: '3px 6px',
                        cursor: 'pointer',
                        color: 'var(--color-text-secondary)',
                        display: 'inline-flex',
                        alignItems: 'center',
                      }}
                    >
                      {isRevealed ? <EyeOff size={13} /> : <Eye size={13} />}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
