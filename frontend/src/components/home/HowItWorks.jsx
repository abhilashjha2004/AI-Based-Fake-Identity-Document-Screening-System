import React, { useState } from 'react';
import { UploadCloud, Scan, BrainCircuit, CheckCircle2, ChevronRight, ArrowDown } from 'lucide-react';

export default function HowItWorks() {
  const [activeStep, setActiveStep] = useState(0);

  const steps = [
    {
      num: '01',
      title: 'Ingestion & Classification',
      lead: 'MobileNetV3 Neural Network',
      icon: UploadCloud,
      color: 'var(--primary)',
      description:
        'Upload any JPEG, PNG, or PDF. The lightweight MobileNetV3 model classifies the document type (Aadhaar, PAN, Passport, DL, or Voter ID), assesses image quality, and auto-corrects orientation skew.',
      details: ['Skew & aspect ratio normalization', 'Document type classification', 'DPI and blur index verification']
    },
    {
      num: '02',
      title: 'Multi-Zone OCR & Extraction',
      lead: 'EasyOCR + Layout Parser',
      icon: Scan,
      color: 'var(--accent-purple)',
      description:
        'High-precision OCR extracts text zones. Regex engines parse Names, DOBs, Father’s names, and ID numbers. Mathematical algorithms run Verhoeff D8 checksums on Aadhaar and ICAO check digits on Passports.',
      details: ['Multilingual text parsing (English & Hindi)', 'Checksum calculation (Verhoeff & MRZ)', 'Field presence and regex validity']
    },
    {
      num: '03',
      title: 'Deep Forgery Inspection',
      lead: 'CNN & Vision Transformers',
      icon: BrainCircuit,
      color: 'var(--color-suspicious)',
      description:
        'The image passes through neural forgery detection backbones. The model inspects photo boundaries for cut-and-paste splices, detects mismatched typography weights, and evaluates Error Level Analysis (ELA) anomalies.',
      details: ['Photo splice & boundary gradient check', 'Typographical weight & font mismatch', 'Re-compression artifact analysis']
    },
    {
      num: '04',
      title: 'Aggregated Verdict & Audit',
      lead: 'ml_service.py Orchestrator',
      icon: CheckCircle2,
      color: 'var(--color-authentic)',
      description:
        'A unified confidence score is computed. The document is stamped with a cryptographic verdict (Authentic, Suspicious, or Fake) with explainable flags and instant PDF export.',
      details: ['Explainable fraud indicators', 'Confidence & Risk score distribution', 'Instant compliance audit trail']
    }
  ];

  return (
    <section style={sectionStyle}>
      <div className="container">
        {/* Header */}
        <div style={headerStyle}>
          <div className="badge" style={sectionBadgeStyle}>
            <span>ML PIPELINE FLOW</span>
          </div>
          <h2 style={titleStyle}>
            How The AI Screening <span className="text-gradient">Pipeline Works</span>
          </h2>
          <p style={descriptionStyle}>
            From raw camera photograph to a cryptographically validated verdict in under 800 milliseconds.
          </p>
        </div>

        {/* Pipeline Step Grid */}
        <div style={pipelineGridStyle}>
          {steps.map((step, idx) => {
            const Icon = step.icon;
            const isSelected = activeStep === idx;
            return (
              <div
                key={idx}
                className="card card-glow"
                onClick={() => setActiveStep(idx)}
                style={{
                  ...stepCardStyle,
                  borderColor: isSelected ? step.color : 'var(--border-subtle)',
                  background: isSelected ? 'rgba(16, 24, 48, 0.9)' : 'rgba(11, 15, 27, 0.65)',
                }}
              >
                {/* Step Top */}
                <div style={stepTopStyle}>
                  <span className="font-mono" style={{ ...stepNumStyle, color: step.color }}>
                    {step.num}
                  </span>
                  <div
                    style={{
                      ...stepIconWrapper,
                      background: `rgba(255, 255, 255, 0.05)`,
                      borderColor: isSelected ? step.color : 'var(--border-subtle)',
                    }}
                  >
                    <Icon size={20} color={step.color} />
                  </div>
                </div>

                <span style={{ fontSize: '0.72rem', color: step.color, fontWeight: 700, letterSpacing: '0.05em' }}>
                  {step.lead.toUpperCase()}
                </span>
                <h3 style={stepTitleStyle}>{step.title}</h3>
                <p style={stepDescStyle}>{step.description}</p>

                {/* Sub-details */}
                <div style={detailBoxStyle}>
                  {step.details.map((item, dIdx) => (
                    <div key={dIdx} style={detailItemStyle}>
                      <ChevronRight size={12} color={step.color} />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const sectionStyle = {
  padding: '4.5rem 0',
  position: 'relative',
  background: 'rgba(5, 8, 16, 0.4)',
};

const headerStyle = {
  textAlign: 'center',
  maxWidth: '680px',
  margin: '0 auto 3rem',
};

const sectionBadgeStyle = {
  background: 'rgba(139, 92, 246, 0.1)',
  color: 'var(--accent-purple)',
  border: '1px solid var(--accent-purple-glow)',
  marginBottom: '0.85rem',
};

const titleStyle = {
  fontSize: '2.25rem',
  fontWeight: 800,
  lineHeight: 1.25,
  color: '#fff',
  marginBottom: '0.75rem',
};

const descriptionStyle = {
  fontSize: '0.98rem',
  color: 'var(--text-muted)',
};

const pipelineGridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(4, 1fr)',
  gap: '1.25rem',
};

const stepCardStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.75rem',
  padding: '1.5rem',
  borderRadius: 'var(--radius-xl)',
  cursor: 'pointer',
  transition: 'all var(--transition-normal)',
};

const stepTopStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};

const stepNumStyle = {
  fontSize: '1.75rem',
  fontWeight: 800,
};

const stepIconWrapper = {
  width: '38px',
  height: '38px',
  borderRadius: 'var(--radius-md)',
  border: '1px solid',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const stepTitleStyle = {
  fontSize: '1.15rem',
  fontWeight: 700,
  color: '#fff',
};

const stepDescStyle = {
  fontSize: '0.825rem',
  color: 'var(--text-muted)',
  lineHeight: 1.55,
};

const detailBoxStyle = {
  marginTop: 'auto',
  paddingTop: '0.85rem',
  borderTop: '1px solid var(--border-subtle)',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.35rem',
};

const detailItemStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.4rem',
  fontSize: '0.74rem',
  color: 'var(--text-main)',
};
