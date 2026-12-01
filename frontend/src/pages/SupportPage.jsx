import React from 'react';
import { BookOpen, FilePlus2, Shield } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';

export default function SupportPage({ onNavigate }) {
  return (
    <div>
      <PageHeader
        title="Help & Support"
        subtitle="Operational guidance for VerifAI document verification, privacy controls, and backend connectivity."
      />

      <div className="grid-3">
        <div className="surface-card" style={{ padding: '20px' }}>
          <FilePlus2 size={18} color="var(--color-blue)" />
          <h2 style={{ fontSize: '15px', fontWeight: 600, marginTop: '10px' }}>
            Verification Workflow
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginTop: '6px', lineHeight: 1.5 }}>
            Select one of the 5 supported Indian identity documents, upload a JPEG, PNG, or PDF up
            to 10 MB, and submit via Analyze Document.
          </p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ marginTop: '12px' }}
            onClick={() => onNavigate('verify')}
          >
            Go to Verify Document
          </button>
        </div>

        <div className="surface-card" style={{ padding: '20px' }}>
          <BookOpen size={18} color="var(--color-blue)" />
          <h2 style={{ fontSize: '15px', fontWeight: 600, marginTop: '10px' }}>
            Supported Standards
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginTop: '6px', lineHeight: 1.5 }}>
            Review expected identifier formats, regex patterns, and extraction fields for Aadhaar,
            PAN, Indian Passport, Driving License, and Voter ID.
          </p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ marginTop: '12px' }}
            onClick={() => onNavigate('standards')}
          >
            View Document Standards
          </button>
        </div>

        <div className="surface-card" style={{ padding: '20px' }}>
          <Shield size={18} color="var(--color-blue)" />
          <h2 style={{ fontSize: '15px', fontWeight: 600, marginTop: '10px' }}>
            Privacy & Masking
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginTop: '6px', lineHeight: 1.5 }}>
            Sensitive identity numbers are masked by default in verification reports and exported
            CSV/JSON files. Manage masking preferences in Settings.
          </p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ marginTop: '12px' }}
            onClick={() => onNavigate('settings')}
          >
            Open Settings
          </button>
        </div>
      </div>
    </div>
  );
}
