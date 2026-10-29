import React from 'react';
import HeroSection from '../components/home/HeroSection';
import FeatureGrid from '../components/home/FeatureGrid';
import HowItWorks from '../components/home/HowItWorks';
import DocTypesShowcase from '../components/home/DocTypesShowcase';
import { UploadCloud, Shield, ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react';

export default function HomePage({ onNavigate }) {
  return (
    <div>
      {/* Hero Section */}
      <HeroSection onNavigate={onNavigate} />

      {/* Five Supported Document Types Showcase */}
      <DocTypesShowcase onSelectType={(type) => onNavigate('upload')} />

      {/* How the Pipeline Works */}
      <HowItWorks />

      {/* Feature Capabilities Grid */}
      <FeatureGrid />

      {/* Pre-footer Call to Action Banner */}
      <section style={ctaSectionStyle}>
        <div className="container">
          <div className="card card-glow" style={ctaCardStyle}>
            <div style={ctaContentStyle}>
              <div className="badge badge-glow" style={ctaBadgeStyle}>
                <Sparkles size={14} color="#00f2fe" />
                <span>TRY LIVE DETECTION</span>
              </div>
              <h2 style={ctaHeadingStyle}>
                Ready to Screen Indian Identity Documents in <span className="text-gradient">Real Time?</span>
              </h2>
              <p style={ctaSubtextStyle}>
                Upload any Aadhaar Card, PAN Card, Passport, Driving License, or Voter ID to test for photo splices,
                synthetic font modifications, and Verhoeff mathematical checksums.
              </p>
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                <button
                  className="btn btn-primary btn-lg"
                  onClick={() => onNavigate('upload')}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}
                >
                  <UploadCloud size={20} />
                  <span>Open Screening Terminal</span>
                  <ArrowRight size={18} />
                </button>
                <button
                  className="btn btn-secondary btn-lg"
                  onClick={() => onNavigate('history')}
                >
                  <span>Explore Audit History</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

const ctaSectionStyle = {
  padding: '4rem 0 2rem',
};

const ctaCardStyle = {
  background: 'linear-gradient(135deg, rgba(16, 24, 48, 0.95) 0%, rgba(10, 15, 30, 0.98) 100%)',
  border: '1px solid var(--border-bright)',
  borderRadius: 'var(--radius-xl)',
  padding: '3.5rem 3rem',
  textAlign: 'center',
  position: 'relative',
  overflow: 'hidden',
};

const ctaContentStyle = {
  maxWidth: '720px',
  margin: '0 auto',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '1.25rem',
};

const ctaBadgeStyle = {
  background: 'rgba(0, 242, 254, 0.1)',
  color: 'var(--primary)',
  border: '1px solid var(--border-bright)',
};

const ctaHeadingStyle = {
  fontSize: '2.5rem',
  fontWeight: 800,
  lineHeight: 1.2,
  color: '#fff',
};

const ctaSubtextStyle = {
  fontSize: '1.05rem',
  color: 'var(--text-muted)',
  lineHeight: 1.6,
  marginBottom: '0.5rem',
};
