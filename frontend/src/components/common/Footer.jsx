import React from 'react';
import { Shield, Heart, Cpu, FileText, CheckCircle2 } from 'lucide-react';

export default function Footer({ onNavigate }) {
  return (
    <footer style={footerStyle}>
      <div className="container" style={footerContainerStyle}>
        {/* Brand & Description */}
        <div style={{ maxWidth: '380px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.75rem' }}>
            <div style={logoIconSmall}>
              <Shield size={18} color="#00f2fe" />
            </div>
            <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#fff' }}>AEGIS // ID</span>
          </div>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.6, marginBottom: '1rem' }}>
            Deep Learning & OCR pipeline engineered to safeguard Indian identity infrastructure against digital tampering, facial splicing, and synthetic document generation.
          </p>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span className="badge" style={techBadgeStyle}>PyTorch 2.3</span>
            <span className="badge" style={techBadgeStyle}>FastAPI</span>
            <span className="badge" style={techBadgeStyle}>EasyOCR</span>
            <span className="badge" style={techBadgeStyle}>React 18</span>
            <span className="badge" style={techBadgeStyle}>Vite</span>
          </div>
        </div>

        {/* Quick Navigation */}
        <div>
          <h4 style={footerHeadingStyle}>QUICK LINKS</h4>
          <ul style={footerListStyle}>
            <li>
              <button onClick={() => onNavigate('home')} style={footerLinkBtnStyle}>
                Overview & Architecture
              </button>
            </li>
            <li>
              <button onClick={() => onNavigate('upload')} style={footerLinkBtnStyle}>
                Screening Terminal
              </button>
            </li>
            <li>
              <button onClick={() => onNavigate('history')} style={footerLinkBtnStyle}>
                Screening Audit Logs
              </button>
            </li>
            <li>
              <span style={{ fontSize: '0.825rem', color: 'var(--text-dim)' }}>
                REST API Docs (Swagger UI at :8000/docs)
              </span>
            </li>
          </ul>
        </div>

        {/* Indian Document Formats */}
        <div>
          <h4 style={footerHeadingStyle}>SUPPORTED SCHEMAS</h4>
          <ul style={footerListStyle}>
            <li style={schemaItemStyle}>🪪 Aadhaar (UIDAI 12-Digit Verhoeff)</li>
            <li style={schemaItemStyle}>💳 PAN Card (10-Char ITD Syntax)</li>
            <li style={schemaItemStyle}>🛂 Passport (ICAO 9303 MRZ Dual-Line)</li>
            <li style={schemaItemStyle}>🚗 Driving License (SARATHI MoRTH)</li>
            <li style={schemaItemStyle}>🗳️ Voter ID (ECI EPIC Alphanumeric)</li>
          </ul>
        </div>

        {/* Team Attribution */}
        <div>
          <h4 style={footerHeadingStyle}>PROJECT TEAM</h4>
          <ul style={footerListStyle}>
            <li style={teamMemberStyle}>
              <strong>Shubham Kumar</strong> — <em>Frontend Dev (Landing, Upload, History)</em>
            </li>
            <li style={teamMemberStyle}>
              <strong>Sumit Kumar Barnwal</strong> — <em>Team Lead · Backend & ML</em>
            </li>
            <li style={teamMemberStyle}>
              <strong>Ansh</strong> — <em>Backend Dev · ML Co-Lead (OCR)</em>
            </li>
            <li style={teamMemberStyle}>
              <strong>Mohit Trivedi</strong> — <em>Database Engineer</em>
            </li>
            <li style={teamMemberStyle}>
              <strong>Abhilash Jha</strong> — <em>Frontend Dev</em>
            </li>
          </ul>
        </div>
      </div>

      {/* Bottom Bar */}
      <div style={bottomBarStyle}>
        <div className="container" style={bottomBarContainerStyle}>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>
            © 2026 AegisID — AI-Based Fake Identity Document Screening System. Open Source under MIT License.
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.78rem', color: 'var(--text-dim)' }}>
            <span>Crafted with</span>
            <Heart size={14} color="#ef4444" fill="#ef4444" />
            <span>by Shubham Kumar & Team</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

// Styles
const footerStyle = {
  background: 'rgba(6, 9, 19, 0.95)',
  borderTop: '1px solid var(--border-subtle)',
  marginTop: '4rem',
  paddingTop: '3rem',
};

const footerContainerStyle = {
  display: 'grid',
  gridTemplateColumns: '1.5fr 1fr 1.2fr 1.3fr',
  gap: '2.5rem',
  paddingBottom: '3rem',
};

const logoIconSmall = {
  width: '30px',
  height: '30px',
  borderRadius: '8px',
  background: 'rgba(0, 242, 254, 0.1)',
  border: '1px solid var(--border-bright)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const techBadgeStyle = {
  background: 'rgba(255, 255, 255, 0.05)',
  border: '1px solid var(--border-subtle)',
  color: 'var(--text-muted)',
  fontSize: '0.7rem',
};

const footerHeadingStyle = {
  fontSize: '0.75rem',
  fontWeight: 700,
  color: '#fff',
  letterSpacing: '0.08em',
  marginBottom: '1rem',
};

const footerListStyle = {
  listStyle: 'none',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.6rem',
};

const footerLinkBtnStyle = {
  background: 'none',
  border: 'none',
  padding: 0,
  color: 'var(--text-muted)',
  fontSize: '0.85rem',
  cursor: 'pointer',
  transition: 'color var(--transition-fast)',
  textAlign: 'left',
};

const schemaItemStyle = {
  fontSize: '0.825rem',
  color: 'var(--text-muted)',
};

const teamMemberStyle = {
  fontSize: '0.8rem',
  color: 'var(--text-muted)',
  lineHeight: 1.4,
};

const bottomBarStyle = {
  borderTop: '1px solid var(--border-subtle)',
  padding: '1.25rem 0',
  background: 'rgba(4, 6, 12, 0.98)',
};

const bottomBarContainerStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '1rem',
};
