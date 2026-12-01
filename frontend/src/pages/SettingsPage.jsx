import React from 'react';
import { RefreshCw, LogIn, LogOut, ShieldCheck } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import { useAuth } from '../store/AuthContext';
import { useApp } from '../store/AppContext';
import { MAX_UPLOAD_SIZE_MB } from '../constants/documents';

export default function SettingsPage() {
  const { user, isAuthenticated, logout, openAuthModal } = useAuth();
  const { health, refreshHealth, preferences, updatePreferences } = useApp();

  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle="Manage your authenticated profile, privacy defaults, supported verification parameters, and backend connection status."
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Profile */}
        <section className="surface-card" style={{ padding: '20px 24px' }}>
          <h2 style={sectionTitle}>Profile</h2>
          <p style={sectionSubtitle}>Authenticated operator identity retrieved from <code className="font-mono">/api/v1/auth/me</code>.</p>

          {isAuthenticated ? (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '16px',
                marginTop: '16px',
              }}
            >
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', flex: 1 }}>
                <div>
                  <div style={fieldLabel}>Full Name</div>
                  <div style={fieldVal}>{user?.full_name}</div>
                </div>
                <div>
                  <div style={fieldLabel}>Username</div>
                  <div className="font-mono" style={fieldVal}>{user?.username}</div>
                </div>
                <div>
                  <div style={fieldLabel}>Email</div>
                  <div style={fieldVal}>{user?.email}</div>
                </div>
                <div>
                  <div style={fieldLabel}>Role</div>
                  <div style={fieldVal}>{user?.role}</div>
                </div>
              </div>

              <button type="button" className="btn btn-secondary" onClick={logout}>
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div style={{ marginTop: '14px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                Not currently signed in.
              </span>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => openAuthModal('login')}
              >
                <LogIn size={14} />
                <span>Sign In</span>
              </button>
            </div>
          )}
        </section>

        {/* Privacy and Security */}
        <section className="surface-card" style={{ padding: '20px 24px' }}>
          <h2 style={sectionTitle}>Privacy & Security</h2>
          <p style={sectionSubtitle}>Controls how sensitive identity attributes are handled in the browser.</p>

          <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <label style={toggleRowStyle}>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 500 }}>
                  Mask sensitive document identifiers by default
                </div>
                <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                  Hides Aadhaar, PAN, Passport, DL, and EPIC numbers until explicitly revealed on the report page.
                </div>
              </div>
              <input
                type="checkbox"
                checked={preferences.maskSensitiveByDefault}
                onChange={(e) =>
                  updatePreferences({ maskSensitiveByDefault: e.target.checked })
                }
                style={{ width: '16px', height: '16px', cursor: 'pointer' }}
              />
            </label>
          </div>
        </section>

        {/* Verification Configuration (Read-only matching backend config.py) */}
        <section className="surface-card" style={{ padding: '20px 24px' }}>
          <h2 style={sectionTitle}>Verification Configuration</h2>
          <p style={sectionSubtitle}>
            Active backend constraints defined in <code className="font-mono">backend/app/core/config.py</code> and{' '}
            <code className="font-mono">documents.py</code>.
          </p>

          <div
            style={{
              marginTop: '16px',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '16px',
            }}
          >
            <div>
              <div style={fieldLabel}>Accepted File Formats</div>
              <div style={fieldVal}>JPEG, PNG, PDF</div>
            </div>
            <div>
              <div style={fieldLabel}>Maximum Upload Size</div>
              <div style={fieldVal}>{MAX_UPLOAD_SIZE_MB} MB</div>
            </div>
            <div>
              <div style={fieldLabel}>API Prefix</div>
              <div className="font-mono" style={fieldVal}>/api/v1</div>
            </div>
            <div>
              <div style={fieldLabel}>Token Scheme</div>
              <div style={fieldVal}>JWT Bearer (HS256)</div>
            </div>
          </div>
        </section>

        {/* System Information */}
        <section className="surface-card" style={{ padding: '20px 24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h2 style={sectionTitle}>System Information</h2>
              <p style={sectionSubtitle}>Live status reported by the FastAPI <code className="font-mono">/health</code> endpoint.</p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={refreshHealth}>
              <RefreshCw size={13} />
              <span>Check Health</span>
            </button>
          </div>

          <div
            style={{
              marginTop: '16px',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '16px',
            }}
          >
            <div>
              <div style={fieldLabel}>Platform</div>
              <div style={{ ...fieldVal, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ShieldCheck size={15} color="var(--color-blue)" />
                <span>VerifAI v1.0.0</span>
              </div>
            </div>
            <div>
              <div style={fieldLabel}>Backend API Status</div>
              <div style={fieldVal}>
                {health.online ? 'Healthy (Connected)' : `Offline (${health.status})`}
              </div>
            </div>
            <div>
              <div style={fieldLabel}>Database Engine</div>
              <div style={fieldVal}>{health.database || 'MongoDB (unreachable)'}</div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

const sectionTitle = {
  fontSize: '15px',
  fontWeight: 600,
  color: 'var(--color-text)',
};

const sectionSubtitle = {
  fontSize: '12px',
  color: 'var(--color-text-secondary)',
  marginTop: '2px',
};

const fieldLabel = {
  fontSize: '11px',
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  color: 'var(--color-text-secondary)',
};

const fieldVal = {
  fontSize: '13px',
  fontWeight: 500,
  color: 'var(--color-text)',
  marginTop: '4px',
};

const toggleRowStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: '16px',
  padding: '12px 14px',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--color-border)',
  backgroundColor: 'var(--color-surface-muted)',
  cursor: 'pointer',
};
