import React, { useState } from 'react';
import { CreditCard, FileCheck, Compass, Car, Vote, ShieldCheck, Check, Info } from 'lucide-react';

export default function DocTypesShowcase({ onSelectType }) {
  const [selectedDoc, setSelectedDoc] = useState('aadhaar');

  const docData = {
    aadhaar: {
      id: 'aadhaar',
      name: 'Aadhaar Card',
      subtitle: 'Unique Identification Authority of India (UIDAI)',
      badge: '12-Digit Biometric ID',
      icon: CreditCard,
      color: 'var(--primary)',
      extractedFields: ['Full Name', 'Date of Birth / Year', 'Gender', 'Aadhaar Number (12 digits)', 'Full Address', 'Ghost Photograph'],
      securityChecks: [
        'Verhoeff D8 Dihedral Checksum on 12-digit number',
        'UIDAI holographic emblem geometry check',
        'Microtext border font consistency',
        'Ghost photo matching primary portrait',
        'Secure QR code digital signature presence'
      ],
      sampleFormat: 'XXXX XXXX 8921',
      forgeryVulnerability: 'Commonly targeted by Photoshop cut-and-paste number modifications and facial splicing.'
    },
    pan: {
      id: 'pan',
      name: 'PAN Card',
      subtitle: 'Income Tax Department (ITD) / NSDL / UTIITSL',
      badge: '10-Character Alphanumeric Tax ID',
      icon: FileCheck,
      color: 'var(--accent-purple)',
      extractedFields: ["Full Name", "Father's Name", "Date of Birth", "PAN Number (10 chars)", "Emblem", "Applicant Signature"],
      securityChecks: [
        '5th character matches 1st character of surname initial',
        '4th character entity validation (P = Person, C = Company, etc.)',
        'Income Tax Department crest holographic angle',
        'Micro-line border containing "INCOMETAXDEPARTMENT"',
        'Signature ink flow and stroke analysis'
      ],
      sampleFormat: 'ABCDE1234F',
      forgeryVulnerability: 'Fraudulent birth years and fabricated PAN numbers created using generic computer fonts.'
    },
    passport: {
      id: 'passport',
      name: 'Republic of India Passport',
      subtitle: 'Ministry of External Affairs (CPV Division)',
      badge: 'ICAO 9303 Machine Readable',
      icon: Compass,
      color: 'var(--color-authentic)',
      extractedFields: ['Given Names & Surname', 'Passport Number (1 letter + 7 digits)', 'Date of Birth', 'Date of Expiry', 'MRZ Line 1 & Line 2'],
      securityChecks: [
        'ICAO 9303 Doc 9303 Type-3 dual-line checksums',
        'Ghost image opacity and positional alignment',
        'National Ashoka Lion Capital crest watermark',
        'Optically variable ink (OVI) color shifting',
        'UV invisible fiber pattern verification'
      ],
      sampleFormat: 'Z9401823',
      forgeryVulnerability: 'Page replacement and MRZ line alteration to forge validity periods.'
    },
    driving_license: {
      id: 'driving_license',
      name: 'Driving License',
      subtitle: 'Ministry of Road Transport and Highways (MoRTH)',
      badge: 'SARATHI Smart Card',
      icon: Car,
      color: 'var(--color-suspicious)',
      extractedFields: ['Driver Name', 'Date of Birth', 'DL Number', 'Validity Period', 'Authorized Vehicle Classes (MCWG, LMV)', 'Issuing RTO'],
      securityChecks: [
        'State code + 4-digit year + 7-digit sequential number syntax',
        'SARATHI standardized layout coordinate check',
        'Smart card microchip contact reflection analysis',
        'RTO jurisdiction matching state issuing authority',
        'Vehicle endorsement class consistency'
      ],
      sampleFormat: 'DL-0420180012941',
      forgeryVulnerability: 'Validity date digital alteration and forged commercial vehicle endorsements.'
    },
    voter_id: {
      id: 'voter_id',
      name: 'Voter ID (EPIC)',
      subtitle: 'Election Commission of India (ECI)',
      badge: 'Elector Photo Identity Card',
      icon: Vote,
      color: 'var(--primary)',
      extractedFields: ['Elector Name', 'Relation Name (Father/Husband)', 'Age / Date of Birth', 'EPIC Number (10 alphanumeric)', 'Assembly Constituency'],
      securityChecks: [
        '3-letter state/district RTO alpha prefix check',
        '7-digit sequential unique elector identifier',
        'ECI hologram seal micro-text',
        'Electoral roll assembly constituency code validation',
        'Dual-language typographical kerning (English + Regional)'
      ],
      sampleFormat: 'WB/04/023/892019',
      forgeryVulnerability: 'Fictitious EPIC card generation with fake constituency codes.'
    }
  };

  const active = docData[selectedDoc];

  return (
    <section style={sectionStyle}>
      <div className="container">
        {/* Header */}
        <div style={headerStyle}>
          <div className="badge" style={sectionBadgeStyle}>
            <ShieldCheck size={14} color="var(--primary)" />
            <span>INDIAN IDENTITY BENCHMARKS</span>
          </div>
          <h2 style={titleStyle}>
            Five Standard Documents. <span className="text-gradient">Zero Compromise.</span>
          </h2>
          <p style={descriptionStyle}>
            Explore the specialized extraction schemas, checksum algorithms, and forgery indicators tailored for each supported document format.
          </p>
        </div>

        {/* Tab Selectors */}
        <div style={tabsRowStyle}>
          {Object.values(docData).map((doc) => {
            const Icon = doc.icon;
            const isSelected = selectedDoc === doc.id;
            return (
              <button
                key={doc.id}
                onClick={() => setSelectedDoc(doc.id)}
                style={{
                  ...tabBtnStyle,
                  borderColor: isSelected ? 'var(--border-bright)' : 'var(--border-subtle)',
                  background: isSelected ? 'rgba(0, 242, 254, 0.1)' : 'rgba(255, 255, 255, 0.03)',
                  color: isSelected ? '#fff' : 'var(--text-muted)',
                  boxShadow: isSelected ? '0 0 20px var(--primary-glow)' : 'none',
                }}
              >
                <Icon size={18} color={isSelected ? 'var(--primary)' : 'var(--text-dim)'} />
                <span style={{ fontWeight: 600 }}>{doc.name}</span>
              </button>
            );
          })}
        </div>

        {/* Showcase Detail Card */}
        <div className="card" style={showcaseCardStyle}>
          {/* Top Banner */}
          <div style={cardBannerStyle}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.25rem' }}>
                <h3 style={{ fontSize: '1.6rem', fontWeight: 800, color: '#fff' }}>{active.name}</h3>
                <span className="badge" style={{ background: 'rgba(255, 255, 255, 0.06)', color: active.color, border: '1px solid var(--border-subtle)' }}>
                  {active.badge}
                </span>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-dim)' }}>{active.subtitle}</p>
            </div>

            <div style={formatBoxStyle}>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>STANDARD ID PATTERN</span>
              <span className="font-mono" style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--primary)' }}>
                {active.sampleFormat}
              </span>
            </div>
          </div>

          {/* Grid Layout: Extracted Fields vs Security Checks */}
          <div className="grid-2" style={{ marginTop: '1.75rem' }}>
            {/* Extracted Fields */}
            <div style={subCardStyle}>
              <h4 style={subCardHeading}>FIELDS EXTRACTED BY EASYOCR</h4>
              <div style={fieldsGridStyle}>
                {active.extractedFields.map((field, idx) => (
                  <div key={idx} style={fieldPillStyle}>
                    <Check size={14} color="var(--primary)" />
                    <span>{field}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Security Checks */}
            <div style={subCardStyle}>
              <h4 style={{ ...subCardHeading, color: 'var(--color-authentic)' }}>
                ALGORITHMIC & NEURAL DEFENSE CHECKS
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {active.securityChecks.map((check, idx) => (
                  <div key={idx} style={checkRowStyle}>
                    <ShieldCheck size={16} color="var(--color-authentic)" style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span style={{ fontSize: '0.825rem', color: 'var(--text-main)' }}>{check}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Forgery Vulnerability Note */}
          <div style={vulnerabilityNoteStyle}>
            <Info size={18} color="var(--color-suspicious)" style={{ flexShrink: 0 }} />
            <div style={{ fontSize: '0.825rem', color: 'var(--text-muted)' }}>
              <strong style={{ color: '#fff' }}>Vulnerability Alert: </strong>
              {active.forgeryVulnerability}
            </div>
          </div>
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
  maxWidth: '700px',
  margin: '0 auto 2.5rem',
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
  marginBottom: '0.75rem',
};

const descriptionStyle = {
  fontSize: '0.98rem',
  color: 'var(--text-muted)',
};

const tabsRowStyle = {
  display: 'flex',
  justifyContent: 'center',
  gap: '0.75rem',
  flexWrap: 'wrap',
  marginBottom: '2rem',
};

const tabBtnStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.6rem',
  padding: '0.65rem 1.15rem',
  borderRadius: 'var(--radius-pill)',
  border: '1px solid',
  cursor: 'pointer',
  transition: 'all var(--transition-normal)',
  fontSize: '0.875rem',
};

const showcaseCardStyle = {
  background: 'rgba(11, 16, 31, 0.85)',
  borderRadius: 'var(--radius-xl)',
  border: '1px solid var(--border-medium)',
  padding: '2.25rem',
};

const cardBannerStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  borderBottom: '1px solid var(--border-subtle)',
  paddingBottom: '1.25rem',
  flexWrap: 'wrap',
  gap: '1rem',
};

const formatBoxStyle = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-end',
  background: 'rgba(255, 255, 255, 0.03)',
  padding: '0.5rem 0.9rem',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--border-subtle)',
};

const subCardStyle = {
  background: 'rgba(6, 9, 18, 0.65)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-lg)',
  padding: '1.25rem',
};

const subCardHeading = {
  fontSize: '0.72rem',
  fontWeight: 700,
  color: 'var(--primary)',
  letterSpacing: '0.06em',
  marginBottom: '1rem',
};

const fieldsGridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(2, 1fr)',
  gap: '0.6rem',
};

const fieldPillStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.5rem',
  fontSize: '0.8rem',
  color: 'var(--text-main)',
  background: 'rgba(255, 255, 255, 0.03)',
  padding: '0.45rem 0.65rem',
  borderRadius: 'var(--radius-sm)',
  border: '1px solid var(--border-subtle)',
};

const checkRowStyle = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: '0.6rem',
};

const vulnerabilityNoteStyle = {
  marginTop: '1.5rem',
  padding: '1rem',
  borderRadius: 'var(--radius-md)',
  background: 'rgba(245, 158, 11, 0.08)',
  border: '1px solid var(--color-suspicious-border)',
  display: 'flex',
  alignItems: 'center',
  gap: '0.75rem',
};
