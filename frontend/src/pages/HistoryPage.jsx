import React, { useState, useEffect, useMemo } from 'react';
import FilterBar from '../components/history/FilterBar';
import HistoryTable from '../components/history/HistoryTable';
import HistoryDetailModal from '../components/history/HistoryDetailModal';
import { documentService } from '../services/documentService';
import { History, ShieldCheck, AlertOctagon, AlertTriangle, UploadCloud, RotateCcw } from 'lucide-react';
import { useToast } from '../components/common/Toast';

export default function HistoryPage({ onNavigate }) {
  const [filters, setFilters] = useState({
    search: '',
    docType: 'all',
    verdict: 'all',
    dateRange: 'all',
    sortBy: 'newest',
  });

  const [records, setRecords] = useState([]);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const { showToast } = useToast();

  const loadRecords = () => {
    const data = documentService.getHistory(filters);
    setRecords(data);
  };

  useEffect(() => {
    loadRecords();
  }, [filters]);

  const handleFilterChange = (key, val) => {
    setFilters((prev) => ({ ...prev, [key]: val }));
  };

  const handleResetFilters = () => {
    setFilters({
      search: '',
      docType: 'all',
      verdict: 'all',
      dateRange: 'all',
      sortBy: 'newest',
    });
  };

  const handleExportCSV = () => {
    documentService.exportToCSV(records);
    showToast({
      type: 'success',
      title: 'Export Complete',
      message: `Exported ${records.length} records to CSV format.`,
    });
  };

  const handleResetToDefaults = () => {
    if (window.confirm('Reset audit log to original sample dataset?')) {
      documentService.resetToDefaults();
      loadRecords();
      showToast({
        type: 'info',
        title: 'Audit Log Reset',
        message: 'Reset to default Indian identity document screening dataset.',
      });
    }
  };

  // Summary Metrics
  const metrics = useMemo(() => {
    const all = documentService.history || [];
    const authentic = all.filter((r) => r.verdict === 'authentic').length;
    const fake = all.filter((r) => r.verdict === 'fake').length;
    const suspicious = all.filter((r) => r.verdict === 'suspicious').length;
    return { total: all.length, authentic, fake, suspicious };
  }, [records]);

  return (
    <div style={pageContainerStyle}>
      <div className="container">
        {/* Page Header */}
        <div style={headerStyle}>
          <div>
            <div className="badge badge-glow" style={badgeStyle}>
              <History size={14} color="var(--primary)" />
              <span>CRYPTOGRAPHIC AUDIT LOGS</span>
            </div>
            <h1 style={titleStyle}>
              Screening <span className="text-gradient">Audit History</span>
            </h1>
            <p style={subtitleStyle}>
              Search, filter, and audit all identity documents processed through the AI screening pipeline.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              className="btn btn-secondary btn-sm"
              onClick={handleResetToDefaults}
              title="Reset mock records"
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <RotateCcw size={14} />
              <span>Reload Defaults</span>
            </button>

            <button
              className="btn btn-primary"
              onClick={() => onNavigate('upload')}
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
              <UploadCloud size={16} />
              <span>Screen New Document</span>
            </button>
          </div>
        </div>

        {/* Aggregate Stats Cards Row */}
        <div className="grid-4" style={{ marginBottom: '1.75rem' }}>
          <div className="card" style={statCardStyle}>
            <div style={statTopRow}>
              <span style={statCardLabel}>TOTAL SCREENED</span>
              <History size={16} color="var(--primary)" />
            </div>
            <span className="font-mono" style={{ fontSize: '1.75rem', fontWeight: 800, color: '#fff' }}>
              {metrics.total}
            </span>
          </div>

          <div className="card" style={statCardStyle}>
            <div style={statTopRow}>
              <span style={statCardLabel}>VERIFIED AUTHENTIC</span>
              <ShieldCheck size={16} color="var(--color-authentic)" />
            </div>
            <span className="font-mono" style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--color-authentic)' }}>
              {metrics.authentic}
            </span>
          </div>

          <div className="card" style={statCardStyle}>
            <div style={statTopRow}>
              <span style={statCardLabel}>FRAUDULENT / FAKE</span>
              <AlertOctagon size={16} color="var(--color-fake)" />
            </div>
            <span className="font-mono" style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--color-fake)' }}>
              {metrics.fake}
            </span>
          </div>

          <div className="card" style={statCardStyle}>
            <div style={statTopRow}>
              <span style={statCardLabel}>MANUAL REVIEW / SUSPICIOUS</span>
              <AlertTriangle size={16} color="var(--color-suspicious)" />
            </div>
            <span className="font-mono" style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--color-suspicious)' }}>
              {metrics.suspicious}
            </span>
          </div>
        </div>

        {/* Filter Bar */}
        <FilterBar
          filters={filters}
          onFilterChange={handleFilterChange}
          onResetFilters={handleResetFilters}
          onExportCSV={handleExportCSV}
          totalCount={records.length}
        />

        {/* History Table */}
        <HistoryTable
          records={records}
          onRowClick={(item) => setSelectedRecord(item)}
          onDeleteRecord={loadRecords}
          onNavigate={onNavigate}
        />

        {/* Detail Modal */}
        {selectedRecord && (
          <HistoryDetailModal
            item={selectedRecord}
            onClose={() => setSelectedRecord(null)}
          />
        )}
      </div>
    </div>
  );
}

const pageContainerStyle = {
  padding: '2.5rem 0 4rem',
  minHeight: '80vh',
};

const headerStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'flex-start',
  marginBottom: '2rem',
  flexWrap: 'wrap',
  gap: '1rem',
};

const badgeStyle = {
  background: 'rgba(0, 242, 254, 0.08)',
  color: 'var(--primary)',
  border: '1px solid var(--border-bright)',
  marginBottom: '0.6rem',
};

const titleStyle = {
  fontSize: '2.4rem',
  fontWeight: 800,
  lineHeight: 1.2,
  color: '#fff',
  marginBottom: '0.5rem',
};

const subtitleStyle = {
  fontSize: '0.95rem',
  color: 'var(--text-muted)',
  maxWidth: '650px',
};

const statCardStyle = {
  padding: '1.25rem',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.5rem',
  borderRadius: 'var(--radius-lg)',
  background: 'rgba(11, 16, 31, 0.85)',
};

const statTopRow = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
};

const statCardLabel = {
  fontSize: '0.68rem',
  fontWeight: 700,
  color: 'var(--text-dim)',
  letterSpacing: '0.06em',
};
