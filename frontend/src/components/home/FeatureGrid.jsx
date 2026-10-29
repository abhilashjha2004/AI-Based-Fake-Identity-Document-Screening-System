import React from 'react';
import { Cpu, ScanText, Calculator, Eye, Zap, Lock, ShieldCheck, FileCheck, Layers } from 'lucide-react';

export default function FeatureGrid() {
  const features = [
    {
      icon: Cpu,
      title: 'CNN & ViT Forgery Detection',
      tag: 'Deep Learning',
      color: 'var(--primary)',
      description:
        'State-of-the-art Convolutional Neural Networks and Vision Transformers trained to identify photo tampering, boundary splices, and digital cloning.',
      highlights: ['Face boundary gradients', 'Font inconsistency detection', 'Double JPEG compression artifacts']
    },
    {
      icon: ScanText,
      title: 'Multilingual OCR Pipeline',
      tag: 'EasyOCR + Regex',
      color: 'var(--accent-purple)',
      description:
        'Deep text extraction tailored for Indian identity layouts. Automatically parses Name, DOB, Gender, Father’s Name, and Document Number across Hindi & English.',
      highlights: ['Noise-resistant OCR', 'Bounding box coordinates', 'Multi-zone field mapping']
    },
    {
      icon: Calculator,
      title: 'Mathematical Checksums',
      tag: 'Algorithmic Integrity',
      color: 'var(--color-authentic)',
      description:
        'Cryptographic and algorithmic validation including UIDAI Verhoeff D8 dihedral group for Aadhaar, ITD 10-char PAN rules, and ICAO 9303 dual-line Passport MRZ.',
      highlights: ['Verhoeff algorithm check', 'PAN 5th-char surname initial match', 'ICAO 9303 check digits']
    },
    {
      icon: Eye,
      title: 'Error Level Analysis (ELA)',
      tag: 'Pixel Forensics',
      color: 'var(--color-suspicious)',
      description:
        'Analyzes the compression ratio across image blocks. Identifies edited or resaved regions where noise level does not match the surrounding background.',
      highlights: ['Digital edit localization', 'Clone-stamp detection', 'Compression level heatmaps']
    },
    {
      icon: Zap,
      title: 'Real-Time Async Screening',
      tag: 'FastAPI + Celery',
      color: 'var(--primary)',
      description:
        'Built on a distributed asynchronous microservices architecture. Screen high-volume batches with sub-800ms latency without blocking client connections.',
      highlights: ['< 800ms response time', 'Parallelized model inference', 'Redis task queuing']
    },
    {
      icon: Lock,
      title: 'Compliance & Privacy Vault',
      tag: 'Data Protection',
      color: 'var(--color-authentic)',
      description:
        'Zero unmasked PII storage. Compliant with IT Act 2000 and Aadhaar regulations. Generates immutable audit trails and cryptographic verification receipts.',
      highlights: ['Automatic Aadhaar masking', 'Encrypted database at rest', 'Exportable compliance CSV/PDF']
    }
  ];

  return (
    <section style={sectionStyle}>
      <div className="container">
        {/* Section Header */}
        <div style={headerStyle}>
          <div className="badge" style={sectionBadgeStyle}>
            <ShieldCheck size={14} color="var(--primary)" />
            <span>INTELLIGENT DEFENSE CAPABILITIES</span>
          </div>
          <h2 style={titleStyle}>
            Multi-Layered AI Verification <span className="text-gradient">Under One Roof</span>
          </h2>
          <p style={descriptionStyle}>
            Traditional OCR is vulnerable to simple Photoshop edits. AegisID cross-references deep visual artifacts,
            typographical micro-anomalies, and government checksum rules to deliver unequivocal verdicts.
          </p>
        </div>

        {/* Feature Cards Grid */}
        <div className="grid-3" style={{ marginTop: '2.5rem' }}>
          {features.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <div key={idx} className="card card-glow" style={cardStyle}>
                <div style={cardTopStyle}>
                  <div
                    style={{
                      ...iconContainerStyle,
                      background: `rgba(255, 255, 255, 0.04)`,
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <Icon size={24} color={feat.color} />
                  </div>
                  <span
                    className="badge"
                    style={{
                      background: 'rgba(255, 255, 255, 0.04)',
                      border: '1px solid var(--border-subtle)',
                      color: feat.color,
                      fontSize: '0.68rem',
                    }}
                  >
                    {feat.tag}
                  </span>
                </div>

                <h3 style={cardTitleStyle}>{feat.title}</h3>
                <p style={cardDescStyle}>{feat.description}</p>

                {/* Highlights List */}
                <div style={highlightsListStyle}>
                  {feat.highlights.map((hl, hIdx) => (
                    <div key={hIdx} style={highlightItemStyle}>
                      <span
                        style={{
                          width: '5px',
                          height: '5px',
                          borderRadius: '50%',
                          backgroundColor: feat.color,
                          display: 'inline-block',
                        }}
                      />
                      <span>{hl}</span>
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
};

const headerStyle = {
  textAlign: 'center',
  maxWidth: '720px',
  margin: '0 auto',
};

const sectionBadgeStyle = {
  background: 'rgba(0, 242, 254, 0.08)',
  color: 'var(--primary)',
  border: '1px solid var(--border-bright)',
  marginBottom: '0.85rem',
};

const titleStyle = {
  fontSize: '2.25rem',
  fontWeight: 800,
  lineHeight: 1.25,
  color: '#fff',
  marginBottom: '1rem',
};

const descriptionStyle = {
  fontSize: '0.98rem',
  color: 'var(--text-muted)',
  lineHeight: 1.6,
};

const cardStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '1rem',
  borderRadius: 'var(--radius-xl)',
  padding: '1.75rem',
  background: 'rgba(12, 18, 34, 0.75)',
};

const cardTopStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};

const iconContainerStyle = {
  width: '48px',
  height: '48px',
  borderRadius: 'var(--radius-md)',
  border: '1px solid',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const cardTitleStyle = {
  fontSize: '1.2rem',
  fontWeight: 700,
  color: '#fff',
};

const cardDescStyle = {
  fontSize: '0.875rem',
  color: 'var(--text-muted)',
  lineHeight: 1.6,
};

const highlightsListStyle = {
  marginTop: 'auto',
  paddingTop: '1rem',
  borderTop: '1px solid var(--border-subtle)',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.45rem',
};

const highlightItemStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.5rem',
  fontSize: '0.78rem',
  color: 'var(--text-main)',
};
