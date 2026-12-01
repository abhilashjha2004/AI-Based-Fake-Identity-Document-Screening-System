import React from 'react';
import { Search, RotateCcw } from 'lucide-react';
import { DOCUMENT_STANDARDS } from '../../constants/documents';

export default function FilterBar({
  filters,
  onFilterChange,
  onReset,
  showRiskFilter = true,
  showDocTypeFilter = true,
  searchPlaceholder = 'Search by verification ID, filename, or document type...',
}) {
  const hasActiveFilters =
    Boolean(filters.search) ||
    (filters.docType && filters.docType !== 'all') ||
    (filters.status && filters.status !== 'all') ||
    (filters.risk && filters.risk !== 'all') ||
    (filters.dateRange && filters.dateRange !== 'all');

  return (
    <div
      className="surface-card no-print"
      style={{
        padding: '12px 16px',
        marginBottom: '16px',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '12px',
      }}
    >
      {/* Search */}
      <div style={{ position: 'relative', flex: '1 1 240px', minWidth: '200px' }}>
        <Search
          size={15}
          color="var(--color-text-secondary)"
          style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
        />
        <input
          type="text"
          className="input-control"
          value={filters.search || ''}
          onChange={(e) => onFilterChange('search', e.target.value)}
          placeholder={searchPlaceholder}
          style={{ paddingLeft: '32px' }}
          aria-label="Search verification records"
        />
      </div>

      {/* Document Type */}
      {showDocTypeFilter && (
        <select
          className="input-control"
          style={{ width: 'auto', minWidth: '150px' }}
          value={filters.docType || 'all'}
          onChange={(e) => onFilterChange('docType', e.target.value)}
          aria-label="Filter by document type"
        >
          <option value="all">All Document Types</option>
          {DOCUMENT_STANDARDS.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
          <option value="unknown">Pending Classification</option>
        </select>
      )}

      {/* Status */}
      <select
        className="input-control"
        style={{ width: 'auto', minWidth: '140px' }}
        value={filters.status || 'all'}
        onChange={(e) => onFilterChange('status', e.target.value)}
        aria-label="Filter by verification status"
      >
        <option value="all">All Statuses</option>
        <option value="verified">Verified</option>
        <option value="review_required">Review Required</option>
        <option value="suspicious">Suspicious</option>
        <option value="processing">Processing</option>
        <option value="pending">Pending</option>
        <option value="failed">Failed</option>
      </select>

      {/* Risk Level */}
      {showRiskFilter && (
        <select
          className="input-control"
          style={{ width: 'auto', minWidth: '130px' }}
          value={filters.risk || 'all'}
          onChange={(e) => onFilterChange('risk', e.target.value)}
          aria-label="Filter by risk level"
        >
          <option value="all">All Risk Levels</option>
          <option value="low">Low Risk</option>
          <option value="medium">Medium Risk</option>
          <option value="high">High Risk</option>
        </select>
      )}

      {/* Date Range */}
      <select
        className="input-control"
        style={{ width: 'auto', minWidth: '135px' }}
        value={filters.dateRange || 'all'}
        onChange={(e) => onFilterChange('dateRange', e.target.value)}
        aria-label="Filter by date range"
      >
        <option value="all">All Dates</option>
        <option value="1">Last 24 Hours</option>
        <option value="7">Last 7 Days</option>
        <option value="30">Last 30 Days</option>
      </select>

      {hasActiveFilters && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={onReset}>
          <RotateCcw size={13} />
          <span>Reset</span>
        </button>
      )}
    </div>
  );
}
