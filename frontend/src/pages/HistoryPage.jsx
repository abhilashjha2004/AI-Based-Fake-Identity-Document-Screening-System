import React, { useState, useMemo, useEffect } from 'react';
import { Download, Plus, LogIn, RefreshCw } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import FilterBar from '../components/common/FilterBar';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import VerificationTable from '../components/history/VerificationTable';
import ConfirmationDialog from '../components/common/ConfirmationDialog';
import { useAuth } from '../store/AuthContext';
import { useApp } from '../store/AppContext';
import { useToast } from '../components/common/Toast';
import { documentService } from '../services/documentService';
import {
  resolveVerificationStatus,
  resolveRiskLevel,
  downloadCSVReport,
} from '../utils/formatters';

const PAGE_SIZE = 10;

export default function HistoryPage({ initialSearch = '', onNavigate, onOpenResult }) {
  const { isAuthenticated, user, openAuthModal } = useAuth();
  const { records, isLoadingRecords, recordsError, fetchRecords, logSessionEvent } = useApp();
  const { showToast } = useToast();

  const [filters, setFilters] = useState({
    search: initialSearch,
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

  useEffect(() => {
    if (initialSearch) {
      setFilters((prev) => ({ ...prev, search: initialSearch }));
      setCurrentPage(1);
    }
  }, [initialSearch]);

  const filteredRecords = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    const daysNum = filters.dateRange !== 'all' ? Number(filters.dateRange) : null;
    const cutoff = daysNum ? Date.now() - daysNum * 24 * 60 * 60 * 1000 : null;

    const list = records.filter((rec) => {
      if (q) {
        const matchId = String(rec.id || '').toLowerCase().includes(q);
        const matchDocId = String(rec.document_id || '').toLowerCase().includes(q);
        const matchType = String(rec.document_type || '').toLowerCase().includes(q);
        const matchFile = String(rec.original_filename || '').toLowerCase().includes(q);
        if (!matchId && !matchDocId && !matchType && !matchFile) return false;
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

  const handleExport = () => {
    if (filteredRecords.length === 0) return;
    downloadCSVReport(filteredRecords, 'verifai_verification_history');
    logSessionEvent(
      'Report Downloaded',
      'Bulk Export',
      `Exported ${filteredRecords.length} history record(s) to CSV`
    );
    showToast({
      type: 'success',
      title: 'History Exported',
      message: `Exported ${filteredRecords.length} record(s) with masked sensitive fields.`,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await documentService.deleteDocument(deleteTarget.document_id || deleteTarget.id);
      logSessionEvent('Document Deleted', deleteTarget.id, `Deleted ${deleteTarget.original_filename || deleteTarget.id}`);
      showToast({
        type: 'info',
        title: 'Record Deleted',
        message: 'Document and associated screening record deleted.',
      });
      setDeleteTarget(null);
      await fetchRecords();
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Delete Failed',
        message: err.message || 'Unable to delete document.',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Verification History"
        subtitle={`Review uploaded documents and screening records${user?.email ? ` for ${user.email}` : ''}.`}
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={fetchRecords}
              disabled={!isAuthenticated || isLoadingRecords}
            >
              <RefreshCw size={14} className={isLoadingRecords ? 'animate-spin' : undefined} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleExport}
              disabled={filteredRecords.length === 0}
              title="Export visible records to CSV"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate('verify')}
            >
              <Plus size={14} />
              <span>+ New Verification</span>
            </button>
          </>
        }
      />

      {!isAuthenticated ? (
        <EmptyState
          icon={LogIn}
          title="Sign in to access Verification History"
          description="Verification records are isolated per authenticated account. Sign in to inspect your stored documents and screening reports."
          action={
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => openAuthModal('login')}
            >
              <LogIn size={14} />
              <span>Sign In</span>
            </button>
          }
        />
      ) : recordsError ? (
        <ErrorState
          title="Failed to load Verification History"
          message={recordsError}
          onRetry={fetchRecords}
        />
      ) : (
        <>
          <FilterBar
            filters={filters}
            onFilterChange={(key, val) => {
              setFilters((prev) => ({ ...prev, [key]: val }));
              setCurrentPage(1);
            }}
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
            emptyTitle="No verification records found"
            emptyDescription="Upload and screen an identity document to see records in your history."
            emptyAction={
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
        </>
      )}

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Delete Verification Record"
        message={`Delete "${deleteTarget?.original_filename || deleteTarget?.id}" permanently from MongoDB and file storage?`}
        confirmLabel="Delete"
        isBusy={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !isDeleting && setDeleteTarget(null)}
      />
    </div>
  );
}
