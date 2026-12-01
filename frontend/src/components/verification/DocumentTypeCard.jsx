import React from 'react';
import { CreditCard, FileText, BookOpen, Car, Vote, Check } from 'lucide-react';

const DOC_ICON_MAP = {
  aadhaar: CreditCard,
  pan: FileText,
  passport: BookOpen,
  driving_license: Car,
  voter_id: Vote,
};

export default function DocumentTypeCard({ standard, selected, onSelect }) {
  const Icon = DOC_ICON_MAP[standard.id] || FileText;

  return (
    <button
      type="button"
      onClick={() => onSelect(standard.id)}
      aria-pressed={selected}
      className="surface-card"
      style={{
        padding: '16px',
        textAlign: 'left',
        cursor: 'pointer',
        borderColor: selected ? 'var(--color-blue)' : 'var(--color-border)',
        backgroundColor: selected ? 'var(--color-blue-soft)' : 'var(--color-surface)',
        boxShadow: selected ? '0 0 0 1px var(--color-blue)' : 'var(--shadow-xs)',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        transition: 'border-color 0.12s ease, background-color 0.12s ease',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
        <div
          style={{
            width: '34px',
            height: '34px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: selected ? 'var(--color-blue)' : 'var(--color-surface-muted)',
            color: selected ? '#FFFFFF' : 'var(--color-primary)',
            border: selected ? 'none' : '1px solid var(--color-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon size={17} />
        </div>

        {selected && (
          <span
            style={{
              width: '20px',
              height: '20px',
              borderRadius: '999px',
              backgroundColor: 'var(--color-blue)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Check size={12} />
          </span>
        )}
      </div>

      <div>
        <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-text)' }}>
          {standard.name}
        </div>
        <div
          style={{
            fontSize: '12px',
            color: 'var(--color-text-secondary)',
            marginTop: '4px',
            lineHeight: 1.4,
          }}
        >
          {standard.description}
        </div>
      </div>

      <div
        style={{
          marginTop: 'auto',
          paddingTop: '8px',
          borderTop: '1px solid var(--color-border)',
          fontSize: '11px',
          color: 'var(--color-text-secondary)',
        }}
      >
        Formats: {standard.acceptedFileTypes.join(', ')}
      </div>
    </button>
  );
}
