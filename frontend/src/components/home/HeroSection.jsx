import React, { useState } from 'react';
import { Shield, Sparkles, UploadCloud, CheckCircle2, AlertOctagon, ArrowRight, Zap, ShieldCheck, Eye, Layers } from 'lucide-react';

export default function HeroSection({ onNavigate, onQuickInspectSample }) {
  const [activeTab, setActiveTab] = useState('genuine');

  const sampleGenuine = {
    type: 'Aadhaar Card',
    applicant: 'Rahul Sharma',
    id: 'XXXX XXXX 8921',
    verdict: 'AUTHENTIC',
    confidence: '98.8%',
    forgeryScore: '1.2%',
    tampering: 'None detected',
    seal: 'UIDAI Hologram Verified',
    statusColor: 'var(--color-authentic)'
  };

  const sampleForged = {
    type: 'PAN Card',
    applicant: 'Vikramaditya Verma',
    id: 'ABCDE1234F',
    verdict: 'FAKE / FORGED',
    confidence: '95.2%',
    forgeryScore: '89.2%',
    tampering: 'Facial Splice + DOB Font Tampered',
    seal: '5th Char Surname Initial Mismatch',
    statusColor: 'var(--color-fake)'
  };

  const currentSample = activeTab === 'genuine' ? sampleGenuine : sampleForged;

  return (
    <section style={heroSectionStyle}>
      {/* Background Glow Orbs */}
      <div style={glowOrbLeft} />
      <div style={glowOrbRight} />

      <div className="container" style={heroContainerStyle}>
        {/* Left Column: Headline & Action */}
        <div style={leftColStyle}>
          {/* Badge */}
          <div className="badge badge-glow" style={topBadgeStyle}>
            <Sparkles size={14} color="#00f2fe" />
            <span>AI-Driven Identity Fraud Defense</span>
          </div>

          <h1 style={headlineStyle}>
            Next-Gen AI Forgery Detection for{' '}
            <span className="text-gradient">Indian Identity Documents</span>
          </h1>

          <p style={subtitleStyle}>
            Stop identity fraud before it enters your system. AegisID combines 
            <strong> Deep Convolutional Neural Networks</strong>, <strong>Vision Transformers</strong>, 
            and <strong>EasyOCR</strong> to analyze photo tampering, font anomalies, and official checksums 
            across Aadhaar, PAN, Passport, Driving License, and Voter ID.
          </p>

          {/* Action Buttons */}
          <div style={actionButtonGroupStyle}>
            <button
              className="btn btn-primary btn-lg"
              onClick={() => onNavigate('upload')}
              style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}
            >
              <UploadCloud size={20} />
              <span>Screen a Document Now</span>
              <ArrowRight size={18} />
            </button>

            <button
              className="btn btn-secondary btn-lg"
              onClick={() => onNavigate('history')}
              style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}
            >
              <ShieldCheck size={20} color="var(--primary)" />
              <span>View Screening Audit Log</span>
            </button>
          </div>

          {/* Key Stat Counters */}
          <div style={statsRowStyle}>
            <div style={statBoxStyle}>
              <span style={statNumberStyle}>99.4%</span>
              <span style={statLabelStyle}>Forgery Detection AUC</span>
            </div>
            <div style={statDividerStyle} />
            <div style={statBoxStyle}>
              <span style={statNumberStyle}>&lt; 800ms</span>
              <span style={statLabelStyle}>Inference Latency</span>
            </div>
            <div style={statDividerStyle} />
            <div style={statBoxStyle}>
              <span style={statNumberStyle}>5 Types</span>
              <span style={statLabelStyle}>Indian IDs Supported</span>
            </div>
            <div style={statDividerStyle} />
            <div style={statBoxStyle}>
              <span style={statNumberStyle}>100%</span>
              <span style={statLabelStyle}>Algorithmic Checksums</span>
            </div>
          </div>
        </div>

        {/* Right Column: Live Interactive Neural Scanner Mock */}
        <div style={rightColStyle}>
          <div className="card card-glow" style={scannerCardStyle}>
            {/* Scanner Card Header */}
            <div style={scannerHeaderStyle}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div style={liveDotStyle} />
                <span style={{ fontSize: '0.78rem', fontWeight: 700, letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
                  LIVE NEURAL SCANNER TERMINAL
                </span>
              </div>
              
              {/* Sample Toggle Tabs */}
              <div style={tabToggleContainerStyle}>
                <button
                  onClick={() => setActiveTab('genuine')}
                  style={{
                    ...tabToggleBtnStyle,
                    background: activeTab === 'genuine' ? 'rgba(16, 185, 129, 0.2)' : 'transparent',
                    color: activeTab === 'genuine' ? 'var(--color-authentic)' : 'var(--text-dim)',
                    borderColor: activeTab === 'genuine' ? 'var(--color-authentic-border)' : 'transparent',
                  }}
                >
                  <CheckCircle2 size={13} />
                  <span>Genuine Sample</span>
                </button>
                <button
                  onClick={() => setActiveTab('forged')}
                  style={{
                    ...tabToggleBtnStyle,
                    background: activeTab === 'forged' ? 'rgba(239, 68, 68, 0.2)' : 'transparent',
                    color: activeTab === 'forged' ? 'var(--color-fake)' : 'var(--text-dim)',
                    borderColor: activeTab === 'forged' ? 'var(--color-fake-border)' : 'transparent',
                  }}
                >
                  <AlertOctagon size={13} />
                  <span>Forged Sample</span>
                </button>
              </div>
            </div>

            {/* Document Visualizer Box with Scanline */}
            <div style={docVisualizerBoxStyle}>
              <div className="scanner-line" />
              
              {/* Simulated Document Preview */}
              <div style={docArtStyle}>
                <div style={docHeaderBar}>
                  <Shield size={16} color="var(--primary)" />
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#fff' }}>
                    GOVERNMENT OF INDIA // {currentSample.type.toUpperCase()}
                  </span>
                </div>

                <div style={docBodyStyle}>
                  {/* Photo Box with Tamper Ring if forged */}
                  <div
                    style={{
                      ...photoBoxStyle,
                      borderColor: activeTab === 'forged' ? 'var(--color-fake)' : 'var(--border-subtle)',
                      boxShadow: activeTab === 'forged' ? '0 0 12px var(--color-fake-glow)' : 'none',
                    }}
                  >
                    <div style={{ fontSize: '0.65rem', color: 'var(--text-dim)', textAlign: 'center' }}>
                      {activeTab === 'forged' ? '⚠️ SPLICE DETECTED' : 'BIOMETRIC PHOTO'}
                    </div>
                  </div>

                  {/* Document Fields */}
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    <div style={docFieldLine}>
                      <span style={fieldKey}>NAME:</span>
                      <span style={fieldVal}>{currentSample.applicant}</span>
                    </div>
                    <div style={docFieldLine}>
                      <span style={fieldKey}>NUMBER:</span>
                      <span style={{ ...fieldVal, fontFamily: 'JetBrains Mono, monospace' }}>
                        {currentSample.id}
                      </span>
                    </div>
                    <div style={docFieldLine}>
                      <span style={fieldKey}>VALIDATION:</span>
                      <span style={{ ...fieldVal, color: currentSample.statusColor }}>
                        {currentSample.seal}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Microtext Bar */}
                <div style={microtextBar}>
                  <span className="font-mono" style={{ fontSize: '0.62rem', color: 'var(--text-dim)' }}>
                    {activeTab === 'genuine'
                      ? 'UIDAI-2026-ENC-SHA256-AUTHENTIC-VERHOEFF-VALID'
                      : 'ITD-ERR: 5TH CHAR MISMATCH // DUAL-JPEG QUANTISATION DISCREPANCY'}
                  </span>
                </div>
              </div>
            </div>

            {/* Real-time Verdict Bar */}
            <div
              style={{
                ...verdictBarStyle,
                borderColor: currentSample.statusColor,
                background: activeTab === 'genuine' ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)',
              }}
            >
              <div>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>
                  AI VERDICT:
                </span>
                <span
                  style={{
                    fontSize: '1.15rem',
                    fontWeight: 800,
                    color: currentSample.statusColor,
                    letterSpacing: '0.04em',
                  }}
                >
                  {currentSample.verdict}
                </span>
              </div>

              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>
                  RISK / FORGERY SCORE:
                </span>
                <span
                  className="font-mono"
                  style={{
                    fontSize: '1.15rem',
                    fontWeight: 700,
                    color: currentSample.statusColor,
                  }}
                >
                  {currentSample.forgeryScore}
                </span>
              </div>
            </div>

            {/* Analysis Detail Chips */}
            <div style={analysisChipsStyle}>
              <div style={chipStyle}>
                <Layers size={13} color="var(--primary)" />
                <span>Detection: {currentSample.tampering}</span>
              </div>
              <div style={chipStyle}>
                <Zap size={13} color="var(--color-authentic)" />
                <span>Confidence: {currentSample.confidence}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// Styles
const heroSectionStyle = {
  position: 'relative',
  padding: '4rem 0 3.5rem',
  overflow: 'hidden',
};

const glowOrbLeft = {
  position: 'absolute',
  top: '-10%',
  left: '-5%',
  width: '550px',
  height: '550px',
  borderRadius: '50%',
  background: 'radial-gradient(circle, rgba(0, 242, 254, 0.12) 0%, transparent 70%)',
  filter: 'blur(60px)',
  pointerEvents: 'none',
};

const glowOrbRight = {
  position: 'absolute',
  top: '20%',
  right: '-10%',
  width: '600px',
  height: '600px',
  borderRadius: '50%',
  background: 'radial-gradient(circle, rgba(139, 92, 246, 0.12) 0%, transparent 70%)',
  filter: 'blur(70px)',
  pointerEvents: 'none',
};

const heroContainerStyle = {
  display: 'grid',
  gridTemplateColumns: '1.2fr 1fr',
  gap: '3.5rem',
  alignItems: 'center',
};

const leftColStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '1.5rem',
};

const topBadgeStyle = {
  alignSelf: 'flex-start',
  background: 'rgba(0, 242, 254, 0.1)',
  color: 'var(--primary)',
  border: '1px solid var(--border-bright)',
};

const headlineStyle = {
  fontSize: '2.85rem',
  fontWeight: 800,
  lineHeight: 1.18,
  letterSpacing: '-0.02em',
  color: '#fff',
};

const subtitleStyle = {
  fontSize: '1.05rem',
  color: 'var(--text-muted)',
  lineHeight: 1.65,
};

const actionButtonGroupStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '1rem',
  flexWrap: 'wrap',
  marginTop: '0.5rem',
};

const statsRowStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '1.5rem',
  paddingTop: '1.5rem',
  borderTop: '1px solid var(--border-subtle)',
  marginTop: '0.75rem',
};

const statBoxStyle = {
  display: 'flex',
  flexDirection: 'column',
};

const statNumberStyle = {
  fontSize: '1.5rem',
  fontWeight: 800,
  color: '#fff',
  fontFamily: 'JetBrains Mono, monospace',
};

const statLabelStyle = {
  fontSize: '0.72rem',
  color: 'var(--text-dim)',
  fontWeight: 500,
};

const statDividerStyle = {
  width: '1px',
  height: '34px',
  backgroundColor: 'var(--border-subtle)',
};

const rightColStyle = {
  display: 'flex',
  justifyContent: 'center',
};

const scannerCardStyle = {
  width: '100%',
  maxWidth: '520px',
  background: 'rgba(11, 17, 33, 0.85)',
  border: '1px solid var(--border-medium)',
  borderRadius: 'var(--radius-xl)',
  padding: '1.5rem',
  position: 'relative',
};

const scannerHeaderStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '1.25rem',
  flexWrap: 'wrap',
  gap: '0.5rem',
};

const liveDotStyle = {
  width: '8px',
  height: '8px',
  borderRadius: '50%',
  backgroundColor: '#00f2fe',
  boxShadow: '0 0 10px #00f2fe',
  animation: 'pulseGlow 2s infinite',
};

const tabToggleContainerStyle = {
  display: 'flex',
  gap: '0.35rem',
  background: 'rgba(255, 255, 255, 0.04)',
  padding: '3px',
  borderRadius: 'var(--radius-pill)',
  border: '1px solid var(--border-subtle)',
};

const tabToggleBtnStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.35rem',
  padding: '0.3rem 0.65rem',
  borderRadius: 'var(--radius-pill)',
  fontSize: '0.72rem',
  fontWeight: 600,
  cursor: 'pointer',
  border: '1px solid transparent',
  transition: 'all var(--transition-fast)',
};

const docVisualizerBoxStyle = {
  position: 'relative',
  background: 'rgba(5, 8, 16, 0.95)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-lg)',
  overflow: 'hidden',
  padding: '1.25rem',
  marginBottom: '1rem',
};

const docArtStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.85rem',
};

const docHeaderBar = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.5rem',
  borderBottom: '1px solid var(--border-subtle)',
  paddingBottom: '0.5rem',
};

const docBodyStyle = {
  display: 'flex',
  gap: '1rem',
  alignItems: 'center',
};

const photoBoxStyle = {
  width: '74px',
  height: '90px',
  borderRadius: 'var(--radius-sm)',
  background: 'rgba(255, 255, 255, 0.04)',
  border: '1px dashed var(--border-subtle)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '0.25rem',
  flexShrink: 0,
  transition: 'all var(--transition-normal)',
};

const docFieldLine = {
  display: 'flex',
  gap: '0.5rem',
  fontSize: '0.78rem',
};

const fieldKey = {
  color: 'var(--text-dim)',
  width: '80px',
  fontWeight: 600,
  fontSize: '0.7rem',
};

const fieldVal = {
  color: '#fff',
  fontWeight: 600,
};

const microtextBar = {
  borderTop: '1px solid var(--border-subtle)',
  paddingTop: '0.4rem',
  overflow: 'hidden',
  whiteSpace: 'nowrap',
};

const verdictBarStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '0.9rem 1.15rem',
  borderRadius: 'var(--radius-md)',
  border: '1px solid',
  marginBottom: '1rem',
  transition: 'all var(--transition-normal)',
};

const analysisChipsStyle = {
  display: 'flex',
  gap: '0.6rem',
  flexWrap: 'wrap',
};

const chipStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.4rem',
  padding: '0.35rem 0.65rem',
  borderRadius: 'var(--radius-sm)',
  background: 'rgba(255, 255, 255, 0.03)',
  border: '1px solid var(--border-subtle)',
  fontSize: '0.72rem',
  color: 'var(--text-muted)',
};
