import React, { useState, useMemo } from 'react';
import {
  FileCheck2,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Plus,
  History,
  LogIn,
  ServerOff,
} from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import StatCard from '../components/common/StatCard';
import FilterBar from '../components/common/FilterBar';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import { KpiSkeletonGrid } from '../components/common/LoadingSkeleton';
import VerificationTable from '../components/history/VerificationTable';
import ConfirmationDialog from '../components/common/ConfirmationDialog';
import { useAuth } from '../store/AuthContext';
import { useApp } from '../store/AppContext';
import { useToast } from '../components/common/Toast';
import { documentService } from '../services/documentService';
import { API_BASE_URL } from '../services/apiClient';
import { computeKpis } from '../utils/analytics';
import { resolveVerificationStatus, resolveRiskLevel } from '../utils/formatters';

const PAGE_SIZE = 6;

export default function OverviewPage({ onNavigate, onOpenResult }) {
  const { isAuthenticated, openAuthModal } = useAuth();
  const {
    health,
    records,
    isLoadingRecords,
    recordsError,
    fetchRecords,
    logSessionEvent,
  } = useApp();
  const { showToast } = useToast();

  const [filters, setFilters] = useState({
    search: '',
    docType: 'all',
    status: 'all',
    risk: 'all',
    dateRange: 'all',
  });
  const [sortField, setSortField] = useState('created_at');
  const [sortDirection, setSortDirection] = useState('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const kpis = useMemo(() => computeKpis(records), [records]);

  const filteredRecords = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    const daysNum = filters.dateRange !== 'all' ? Number(filters.dateRange) : null;
    const cutoff = daysNum ? Date.now() - daysNum * 24 * 60 * 60 * 1000 : null;

    const list = records.filter((rec) => {
      if (q) {
        const matchId = String(rec.id || '').toLowerCase().includes(q);
        const matchType = String(rec.document_type || '').toLowerCase().includes(q);
        const matchFile = String(rec.original_filename || '').toLowerCase().includes(q);
        if (!matchId && !matchType && !matchFile) return false;
      }
      if (filters.docType !== 'all' && rec.document_type !== filters.docType) return false;
      if (filters.status !== 'all' && resolveVerificationStatus(rec) !== filters.status) {
        return false;
      }
      if (filters.risk !== 'all' && resolveRiskLevel(rec) !== filters.risk) return false;
      if (cutoff) {
        const t = new Date(rec.created_at).getTime();
        if (Number.isNaN(t) || t < cutoff) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'created_at') {
        cmp = new Date(a.created_at || 0) - new Date(b.created_at || 0);
      } else if (sortField === 'risk') {
        cmp = (a.forgery_score ?? -1) - (b.forgery_score ?? -1);
      } else if (sortField === 'status') {
        cmp = resolveVerificationStatus(a).localeCompare(resolveVerificationStatus(b));
      } else {
        cmp = String(a[sortField] || '').localeCompare(String(b[sortField] || ''));
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [records, filters, sortField, sortDirection]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const pagedRecords = filteredRecords.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const handleSortChange = (field) => {
    if (sortField === field) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
    setCurrentPage(1);
  };

  const handleFilterChange = (key, val) => {
    setFilters((prev) => ({ ...prev, [key]: val }));
    setCurrentPage(1);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await documentService.deleteDocument(deleteTarget.document_id || deleteTarget.id);
      logSessionEvent('Document Deleted', deleteTarget.id, `Removed ${deleteTarget.original_filename || deleteTarget.id}`);
      showToast({
        type: 'info',
        title: 'Document Deleted',
        message: 'The document record has been removed from MongoDB.',
      });
      setDeleteTarget(null);
      await fetchRecords();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Deletion Failed',
        message: err.message || 'Could not delete the selected document.',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Identity Verification Overview"
        subtitle="Monitor document screening activity, verification outcomes, and potential fraud indicators."
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onNavigate('history')}
            >
              <History size={15} />
              <span>View History</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate('verify')}
            >
              <Plus size={15} />
              <span>+ New Verification</span>
            </button>
          </>
        }
      />

      {!health.online && health.status !== 'checking' && (
        <div
          className="surface-card"
          style={{
            padding: '14px 18px',
            marginBottom: '20px',
            borderColor: 'var(--color-warning-border)',
            backgroundColor: 'var(--color-warning-bg)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <ServerOff size={18} color="var(--color-warning)" />
          <div style={{ fontSize: '13px', color: 'var(--color-text)' }}>
            {health.status === 'degraded' ? (
              <>
                <strong>Backend database connection is degraded.</strong> The FastAPI server responded,
                but MongoDB reported <code className="font-mono">{health.database || 'unavailable'}</code>.
              </>
            ) : (
              <>
                <strong>Backend API is currently unreachable.</strong> Verify that the FastAPI server at{' '}
                <code className="font-mono">
                  {API_BASE_URL || (import.meta.env.PROD ? 'VITE_API_URL (not configured)' : 'http://localhost:8000')}
                </code>{' '}
                is running and connected to MongoDB to load live verification metrics and submit documents.
              </>
            )}
          </div>
        </div>
      )}

      {!isAuthenticated ? (
        <EmptyState
          icon={LogIn}
          title="Sign in to view verification operations"
          description="VerifAI connects directly to your authenticated MongoDB workspace. Sign in or create an operator account to view screening metrics and submit identity documents."
          action={
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => openAuthModal('login')}
              >
                <LogIn size={14} />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onNavigate('standards')}
              >
                <span>View Document Standards</span>
              </button>
            </div>
          }
        />
      ) : (
        <>
          {/* KPI Cards (Rendered strictly from real backend data) */}
          <div style={{ marginBottom: '24px' }}>
            {isLoadingRecords ? (
              <KpiSkeletonGrid />
            ) : recordsError ? (
              <ErrorState
                title="Failed to load verification metrics"
                message={recordsError}
                onRetry={fetchRecords}
              />
            ) : records.length === 0 ? (
              <EmptyState
                icon={FileCheck2}
                title="No verification activity yet"
                description="Verification activity and KPI metrics will appear here after your first identity document is uploaded and screened."
                action={
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => onNavigate('verify')}
                  >
                    <Plus size={14} />
                    <span>+ New Verification</span>
                  </button>
                }
              />
            ) : (
              <div className="kpi-grid">
                <StatCard
                  label="Total Documents Screened"
                  value={kpis.total}
                  icon={FileCheck2}
                  tone="blue"
                  helperText="Stored in database"
                />
                <StatCard
                  label="Verified Documents"
                  value={kpis.verified}
                  icon={ShieldCheck}
                  tone="success"
                  helperText="Passed automated screening"
                />
                <StatCard
                  label="Flagged Documents"
                  value={kpis.flagged}
                  icon={AlertTriangle}
                  tone="error"
                  helperText="Marked suspicious"
                />
                <StatCard
                  label="Pending Reviews"
                  value={kpis.pendingReviews}
                  icon={Clock}
                  tone="warning"
                  helperText="Awaiting ML or manual review"
                />
              </div>
            )}
          </div>

          {/* Recent Verifications Section */}
          {records.length > 0 && (
            <section aria-label="Recent Verifications">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '12px',
                }}
              >
                <h2 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--color-text)' }}>
                  Recent Verifications
                </h2>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => onNavigate('history')}
                >
                  Open full history
                </button>
              </div>

              <FilterBar
                filters={filters}
                onFilterChange={handleFilterChange}
                onReset={() => {
                  setFilters({
                    search: '',
                    docType: 'all',
                    status: 'all',
                    risk: 'all',
                    dateRange: 'all',
                  });
                  setCurrentPage(1);
                }}
              />

              <VerificationTable
                records={pagedRecords}
                isLoading={isLoadingRecords}
                compact
                sortField={sortField}
                sortDirection={sortDirection}
                onSortChange={handleSortChange}
                onSelectRecord={(rec) => onOpenResult(rec)}
                onDeleteRecord={(rec) => setDeleteTarget(rec)}
                pagination={{
                  currentPage,
                  totalPages,
                  totalItems: filteredRecords.length,
                  pageSize: PAGE_SIZE,
                  onPageChange: setCurrentPage,
                }}
                emptyTitle="No matching records"
                emptyDescription="Try clearing or adjusting your search and filter criteria."
              />
            </section>
          )}
        </>
      )}

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Delete Document Record"
        message={`Are you sure you want to permanently remove "${
          deleteTarget?.original_filename || deleteTarget?.id
        }"? This deletes the uploaded file and any associated screening results.`}
        confirmLabel="Delete Document"
        isBusy={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !isDeleting && setDeleteTarget(null)}
      />
    </div>
  );
}
