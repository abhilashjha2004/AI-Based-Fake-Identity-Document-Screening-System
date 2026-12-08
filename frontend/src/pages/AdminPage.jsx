import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  FileText,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  ShieldAlert,
  LogIn,
  UserCheck,
  UserX,
} from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import ConfirmationDialog from '../components/common/ConfirmationDialog';
import { KpiSkeletonGrid, TableSkeleton } from '../components/common/LoadingSkeleton';
import { useAuth } from '../store/AuthContext';
import { useToast } from '../components/common/Toast';
import { adminService } from '../services/screeningService';
import { formatDateTime, resolveVerificationStatus } from '../utils/formatters';
import { getDocumentDisplayName } from '../constants/documents';

export default function AdminPage({ onNavigate }) {
  const { user: currentUser, isAuthenticated, isAdmin, openAuthModal } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('users'); // users | documents | flagged
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [flagged, setFlagged] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [pendingAction, setPendingAction] = useState(null);
  const [updatingUser, setUpdatingUser] = useState(false);

  const loadAdminData = useCallback(async () => {
    if (!isAuthenticated || !isAdmin) return;
    setLoading(true);
    setError('');
    try {
      const [statsRes, usersRes, docsRes, flaggedRes] = await Promise.all([
        adminService.getSystemStats(),
        adminService.listUsers(1, 50),
        adminService.listAllDocuments(1, 50),
        adminService.listFlaggedDocuments(),
      ]);
      setStats(statsRes);
      setUsers(usersRes?.items || []);
      setDocuments(docsRes?.items || []);
      setFlagged(flaggedRes?.items || []);
    } catch (err) {
      setError(err.message || 'Failed to load administrative records.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, isAdmin]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleConfirmUserUpdate = async () => {
    if (!pendingAction) return;
    setUpdatingUser(true);
    try {
      const updated = await adminService.updateUser(pendingAction.user.id, pendingAction.payload);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      showToast({
        type: 'success',
        title: 'User Updated',
        message: `Updated ${updated.email} (${updated.role}, ${updated.is_active ? 'active' : 'inactive'}).`,
      });
      setPendingAction(null);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Update Failed',
        message: err.message || 'Could not update user account.',
      });
    } finally {
      setUpdatingUser(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div>
        <PageHeader
          title="Admin Console"
          subtitle="Manage platform users, inspect document queues, and monitor flagged verifications."
        />
        <EmptyState
          icon={LogIn}
          title="Administrator sign-in required"
          description="Sign in with an authorized administrator account to access user management and system-wide screening metrics."
          action={
            <button type="button" className="btn btn-primary" onClick={() => openAuthModal('login')}>
              <LogIn size={14} />
              <span>Sign In</span>
            </button>
          }
        />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div>
        <PageHeader
          title="Admin Console"
          subtitle="Manage platform users, inspect document queues, and monitor flagged verifications."
        />
        <div
          className="surface-card"
          role="alert"
          style={{
            padding: '28px 24px',
            borderColor: 'var(--color-error-border)',
            backgroundColor: 'var(--color-error-bg)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '14px',
          }}
        >
          <ShieldAlert size={22} color="var(--color-error)" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <h2 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--color-error)' }}>
              Access Restricted — Administrator Privileges Required
            </h2>
            <p style={{ fontSize: '13px', color: 'var(--color-text)', marginTop: '6px' }}>
              Your account (<code className="font-mono">{currentUser?.email}</code>) has role{' '}
              <strong>{currentUser?.role || 'user'}</strong>. Administrative API endpoints under{' '}
              <code className="font-mono">/api/v1/admin/*</code> reject non-admin requests with HTTP 403.
            </p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ marginTop: '12px' }}
              onClick={() => onNavigate('overview')}
            >
              Return to Overview
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Admin Console"
        subtitle="System-wide verification statistics, registered operator management, and flagged document review."
        actions={
          <button
            type="button"
            className="btn btn-secondary"
            onClick={loadAdminData}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : undefined} />
            <span>Refresh</span>
          </button>
        }
      />

      {error && (
        <div style={{ marginBottom: '20px' }}>
          <ErrorState title="Unable to load admin data" message={error} onRetry={loadAdminData} />
        </div>
      )}

      {/* System KPIs */}
      <div style={{ marginBottom: '24px' }}>
        {loading && !stats ? (
          <KpiSkeletonGrid />
        ) : stats ? (
          <div className="kpi-grid">
            <StatCard
              label="Registered Users"
              value={stats.total_users}
              icon={Users}
              tone="blue"
              helperText="Total accounts in database"
            />
            <StatCard
              label="Total Documents"
              value={stats.total_documents}
              icon={FileText}
              tone="default"
              helperText={`${stats.total_screenings} screened`}
            />
            <StatCard
              label="Authentic Screenings"
              value={stats.authentic_count}
              icon={ShieldCheck}
              tone="success"
              helperText={`${stats.suspicious_count} suspicious · ${stats.fake_count} fake`}
            />
            <StatCard
              label="System Fraud Rate"
              value={`${stats.fraud_rate_percent}%`}
              icon={AlertTriangle}
              tone={stats.fraud_rate_percent > 20 ? 'error' : 'warning'}
              helperText="Suspicious + fake share"
            />
          </div>
        ) : null}
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Admin sections"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px',
          marginBottom: '16px',
          borderBottom: '1px solid var(--color-border)',
          paddingBottom: '12px',
        }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'users'}
          className={activeTab === 'users' ? 'btn btn-dark btn-sm' : 'btn btn-secondary btn-sm'}
          onClick={() => setActiveTab('users')}
        >
          Registered Users ({users.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'documents'}
          className={activeTab === 'documents' ? 'btn btn-dark btn-sm' : 'btn btn-secondary btn-sm'}
          onClick={() => setActiveTab('documents')}
        >
          All Documents ({documents.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'flagged'}
          className={activeTab === 'flagged' ? 'btn btn-dark btn-sm' : 'btn btn-secondary btn-sm'}
          onClick={() => setActiveTab('flagged')}
        >
          Flagged Documents ({flagged.length})
        </button>
      </div>

      {loading && users.length === 0 ? (
        <TableSkeleton rows={5} />
      ) : activeTab === 'users' ? (
        <div className="surface-card" style={{ overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={theadRowStyle}>
                  <th style={thStyle}>User</th>
                  <th style={thStyle}>Username</th>
                  <th style={thStyle}>Role</th>
                  <th style={thStyle}>Status</th>
                  <th style={thStyle}>Created</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr key={u.id} style={trStyle}>
                      <td style={tdStyle}>
                        <div style={{ fontWeight: 600 }}>{u.full_name}</div>
                        <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                          {u.email}
                        </div>
                      </td>
                      <td style={tdStyle}>
                        <span className="font-mono" style={{ fontSize: '12px' }}>
                          {u.username}
                        </span>
                      </td>
                      <td style={tdStyle}>
                        <span
                          style={{
                            padding: '2px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 600,
                            textTransform: 'uppercase',
                            backgroundColor: u.role === 'admin' ? 'var(--color-blue-soft)' : '#F1F5F9',
                            color: u.role === 'admin' ? 'var(--color-blue)' : 'var(--color-text-secondary)',
                            border: `1px solid ${u.role === 'admin' ? 'var(--color-blue-border)' : 'var(--color-border)'}`,
                          }}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td style={tdStyle}>
                        <StatusBadge statusKey={u.is_active ? 'verified' : 'failed'} />
                      </td>
                      <td style={{ ...tdStyle, fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                        {formatDateTime(u.created_at)}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={isSelf}
                            title={isSelf ? 'Cannot change your own role' : 'Toggle user role'}
                            onClick={() =>
                              setPendingAction({
                                user: u,
                                payload: { role: u.role === 'admin' ? 'user' : 'admin' },
                                title: 'Change User Role',
                                message: `Change ${u.email}'s role from "${u.role}" to "${
                                  u.role === 'admin' ? 'user' : 'admin'
                                }"?`,
                              })
                            }
                          >
                            {u.role === 'admin' ? 'Make User' : 'Make Admin'}
                          </button>

                          <button
                            type="button"
                            className={u.is_active ? 'btn btn-danger btn-sm' : 'btn btn-secondary btn-sm'}
                            disabled={isSelf}
                            title={isSelf ? 'Cannot deactivate your own account' : 'Toggle active status'}
                            onClick={() =>
                              setPendingAction({
                                user: u,
                                payload: { is_active: !u.is_active },
                                title: u.is_active ? 'Deactivate Account' : 'Activate Account',
                                message: `${u.is_active ? 'Deactivate' : 'Activate'} account for ${u.email}?`,
                              })
                            }
                          >
                            {u.is_active ? <UserX size={13} /> : <UserCheck size={13} />}
                            <span>{u.is_active ? 'Deactivate' : 'Activate'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'documents' ? (
        documents.length === 0 ? (
          <EmptyState title="No documents uploaded yet" description="Uploaded documents across all users will appear here." />
        ) : (
          <div className="surface-card" style={{ overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={theadRowStyle}>
                    <th style={thStyle}>Document ID</th>
                    <th style={thStyle}>Filename</th>
                    <th style={thStyle}>Document Type</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>User ID</th>
                    <th style={thStyle}>Uploaded</th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((doc) => (
                    <tr key={doc.id} style={trStyle}>
                      <td style={tdStyle}>
                        <span className="font-mono" style={{ fontSize: '12px' }} title={doc.id}>
                          {doc.id.slice(0, 12)}...
                        </span>
                      </td>
                      <td style={tdStyle}>{doc.original_filename}</td>
                      <td style={tdStyle}>{getDocumentDisplayName(doc.document_type)}</td>
                      <td style={tdStyle}>
                        <StatusBadge statusKey={resolveVerificationStatus({ status: doc.status })} />
                      </td>
                      <td style={tdStyle}>
                        <span className="font-mono" style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                          {String(doc.user_id || '').slice(0, 10)}...
                        </span>
                      </td>
                      <td style={{ ...tdStyle, fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                        {formatDateTime(doc.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : flagged.length === 0 ? (
        <EmptyState
          title="No flagged documents"
          description="Documents screened as suspicious or fake will be listed here for compliance review."
        />
      ) : (
        <div className="surface-card" style={{ overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={theadRowStyle}>
                  <th style={thStyle}>Result ID</th>
                  <th style={thStyle}>Document ID</th>
                  <th style={thStyle}>Verdict</th>
                  <th style={thStyle}>Confidence</th>
                  <th style={thStyle}>Detected Indicators</th>
                  <th style={thStyle}>Screened</th>
                </tr>
              </thead>
              <tbody>
                {flagged.map((item) => {
                  const detectedCount = Array.isArray(item.fraud_indicators)
                    ? item.fraud_indicators.filter((f) => f.detected).length
                    : 0;
                  return (
                    <tr key={item.result_id} style={trStyle}>
                      <td style={tdStyle}>
                        <span className="font-mono" style={{ fontSize: '12px' }}>
                          {String(item.result_id).slice(0, 12)}...
                        </span>
                      </td>
                      <td style={tdStyle}>
                        <span className="font-mono" style={{ fontSize: '12px' }}>
                          {String(item.document_id).slice(0, 12)}...
                        </span>
                      </td>
                      <td style={tdStyle}>
                        <StatusBadge statusKey={resolveVerificationStatus({ verdict: item.verdict })} />
                      </td>
                      <td style={tdStyle}>
                        <span className="font-mono" style={{ fontSize: '12px' }}>
                          {typeof item.confidence_score === 'number'
                            ? `${(item.confidence_score * 100).toFixed(1)}%`
                            : '—'}
                        </span>
                      </td>
                      <td style={tdStyle}>{detectedCount} indicator(s)</td>
                      <td style={{ ...tdStyle, fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                        {formatDateTime(item.created_at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(pendingAction)}
        title={pendingAction?.title || 'Confirm User Update'}
        message={pendingAction?.message || ''}
        confirmLabel="Confirm Update"
        tone="warning"
        isBusy={updatingUser}
        onConfirm={handleConfirmUserUpdate}
        onCancel={() => !updatingUser && setPendingAction(null)}
      />
    </div>
  );
}

const theadRowStyle = {
  backgroundColor: 'var(--color-surface-muted)',
  borderBottom: '1px solid var(--color-border)',
};

const trStyle = {
  borderBottom: '1px solid var(--color-border)',
};

const thStyle = {
  padding: '12px 16px',
  fontSize: '12px',
  fontWeight: 600,
  color: 'var(--color-text-secondary)',
  whiteSpace: 'nowrap',
};

const tdStyle = {
  padding: '12px 16px',
  fontSize: '13px',
  verticalAlign: 'middle',
  whiteSpace: 'nowrap',
};
