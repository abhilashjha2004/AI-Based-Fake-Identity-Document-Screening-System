import React, { useState, useEffect } from 'react';
import { X, ShieldCheck, AlertCircle } from 'lucide-react';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../common/Toast';

export default function AuthModal() {
  const {
    authModalOpen,
    authModalMode,
    setAuthModalMode,
    closeAuthModal,
    login,
    demoLogin,
    register,
  } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
  }, [authModalMode, authModalOpen]);

  if (!authModalOpen) return null;

  const isRegister = authModalMode === 'register';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (isRegister) {
        await register({
          email,
          username,
          full_name: fullName,
          password,
        });
        showToast({
          type: 'success',
          title: 'Account Created',
          message: 'You are now signed in to VerifAI.',
        });
      } else {
        await login(email, password);
        showToast({
          type: 'success',
          title: 'Signed In',
          message: 'Session authenticated with VerifAI backend.',
        });
      }
      setPassword('');
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (role = 'user') => {
    setError('');
    setSubmitting(true);
    try {
      const profile = await demoLogin(role);
      showToast({
        type: 'success',
        title: 'Demo Session Active',
        message: `Signed in as ${profile?.full_name || (role === 'admin' ? 'Demo Admin' : 'Demo Operator')}.`,
      });
    } catch (err) {
      setError(err.message || 'Demo login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 3000,
        backgroundColor: 'rgba(15, 23, 42, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
      onClick={closeAuthModal}
    >
      <div
        className="surface-card"
        style={{
          width: '100%',
          maxWidth: '420px',
          padding: '24px',
          boxShadow: 'var(--shadow-lg)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-primary)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShieldCheck size={18} />
            </div>
            <div>
              <h2 id="auth-modal-title" style={{ fontSize: '16px', fontWeight: 600 }}>
                {isRegister ? 'Create VerifAI Account' : 'Sign in to VerifAI'}
              </h2>
              <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                {isRegister ? 'Register an operator account' : 'Authenticate to upload and screen documents'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close sign-in dialog"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--color-text-secondary)',
              cursor: 'pointer',
              padding: '4px',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              padding: '10px 12px',
              marginBottom: '16px',
              backgroundColor: 'var(--color-error-bg)',
              border: '1px solid var(--color-error-border)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--color-error)',
              fontSize: '12px',
            }}
          >
            <AlertCircle size={15} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {isRegister && (
            <>
              <div>
                <label style={labelStyle} htmlFor="auth-fullname">
                  Full Name
                </label>
                <input
                  id="auth-fullname"
                  type="text"
                  required
                  className="input-control"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter full name"
                />
              </div>

              <div>
                <label style={labelStyle} htmlFor="auth-username">
                  Username
                </label>
                <input
                  id="auth-username"
                  type="text"
                  required
                  minLength={3}
                  maxLength={30}
                  pattern="[a-zA-Z0-9_]{3,30}"
                  className="input-control"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="3–30 alphanumeric/underscore chars"
                />
              </div>
            </>
          )}

          <div>
            <label style={labelStyle} htmlFor="auth-email">
              Work Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              className="input-control"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@organization.com"
            />
          </div>

          <div>
            <label style={labelStyle} htmlFor="auth-password">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={8}
              className="input-control"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isRegister ? 'Minimum 8 characters' : 'Enter password'}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={submitting}
            style={{ width: '100%', marginTop: '4px' }}
          >
            {submitting
              ? isRegister
                ? 'Creating Account...'
                : 'Signing In...'
              : isRegister
              ? 'Create Account'
              : 'Sign In'}
          </button>
        </form>

        <div
          style={{
            marginTop: '14px',
            padding: '12px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-surface-muted)',
            border: '1px solid var(--color-border)',
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Quick Demo Access
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={submitting}
              onClick={() => handleDemoLogin('user')}
              style={{ flex: 1 }}
            >
              Demo Login (Operator)
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={submitting}
              onClick={() => handleDemoLogin('admin')}
              style={{ flex: 1 }}
            >
              Demo Admin
            </button>
          </div>
          <div style={{ fontSize: '11px', color: 'var(--color-text-muted)', marginTop: '6px' }}>
            Credentials: <code className="font-mono">demo@example.com</code> / <code className="font-mono">DemoPass123!</code>
          </div>
        </div>

        <div
          style={{
            marginTop: '16px',
            paddingTop: '12px',
            borderTop: '1px solid var(--color-border)',
            textAlign: 'center',
            fontSize: '12px',
            color: 'var(--color-text-secondary)',
          }}
        >
          {isRegister ? (
            <>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => setAuthModalMode('login')}
                style={linkBtnStyle}
              >
                Sign In
              </button>
            </>
          ) : (
            <>
              Need an operator account?{' '}
              <button
                type="button"
                onClick={() => setAuthModalMode('register')}
                style={linkBtnStyle}
              >
                Create Account
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const labelStyle = {
  display: 'block',
  fontSize: '12px',
  fontWeight: 500,
  color: 'var(--color-text)',
  marginBottom: '4px',
};

const linkBtnStyle = {
  background: 'none',
  border: 'none',
  color: 'var(--color-blue)',
  fontWeight: 600,
  cursor: 'pointer',
  fontSize: '12px',
};
