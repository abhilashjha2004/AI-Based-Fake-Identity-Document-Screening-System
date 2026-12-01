import React from 'react';
import { Search, Filter, Download, RotateCcw, Calendar, SlidersHorizontal } from 'lucide-react';

export default function FilterBar({ filters, onFilterChange, onResetFilters, onExportCSV, totalCount }) {
  return (
    <div style={containerStyle}>
      {/* Top Search & Export Row */}
      <div style={topRowStyle}>
        {/* Search Input */}
        <div style={searchWrapperStyle}>
          <Search size={16} color="var(--text-dim)" style={searchIconStyle} />
          <input
            type="text"
            placeholder="Search by Document ID, Applicant Name, Filename, or ID Number..."
            value={filters.search}
            onChange={(e) => onFilterChange('search', e.target.value)}
            style={searchInputStyle}
          />
          {filters.search && (
            <button
              onClick={() => onFilterChange('search', '')}
              style={clearSearchBtn}
            >
              ✕
            </button>
          )}
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: '0.65rem' }}>
          <button
            className="btn btn-secondary btn-sm"
            onClick={onResetFilters}
            title="Reset Filters"
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <RotateCcw size={14} />
            <span>Reset</span>
          </button>

          <button
            className="btn btn-primary btn-sm"
            onClick={onExportCSV}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filter Dropdowns Row */}
      <div style={filtersRowStyle}>
        {/* Document Type Filter */}
        <div style={filterGroupStyle}>
          <span style={filterLabelStyle}>TYPE:</span>
          <select
            value={filters.docType}
            onChange={(e) => onFilterChange('docType', e.target.value)}
            style={selectStyle}
          >
            <option value="all">All Documents</option>
            <option value="aadhaar">Aadhaar Card</option>
            <option value="pan">PAN Card</option>
            <option value="passport">Passport</option>
            <option value="driving_license">Driving License</option>
            <option value="voter_id">Voter ID (EPIC)</option>
          </select>
        </div>

        {/* Verdict Filter */}
        <div style={filterGroupStyle}>
          <span style={filterLabelStyle}>VERDICT:</span>
          <select
            value={filters.verdict}
            onChange={(e) => onFilterChange('verdict', e.target.value)}
            style={selectStyle}
          >
            <option value="all">All Statuses</option>
            <option value="authentic">Authentic Only</option>
            <option value="suspicious">Suspicious Only</option>
            <option value="fake">Fake / Forged Only</option>
          </select>
        </div>

        {/* Date Range Filter */}
        <div style={filterGroupStyle}>
          <span style={filterLabelStyle}>TIME:</span>
          <select
            value={filters.dateRange}
            onChange={(e) => onFilterChange('dateRange', e.target.value)}
            style={selectStyle}
          >
            <option value="all">All Time</option>
            <option value="today">Today</option>
            <option value="week">Past 7 Days</option>
            <option value="month">Past 30 Days</option>
          </select>
        </div>

        {/* Sort By Filter */}
        <div style={filterGroupStyle}>
          <span style={filterLabelStyle}>SORT:</span>
          <select
            value={filters.sortBy}
            onChange={(e) => onFilterChange('sortBy', e.target.value)}
            style={selectStyle}
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="risk">Highest Forgery Risk</option>
          </select>
        </div>

        {/* Total Records Badge */}
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center' }}>
          <span className="badge" style={countBadgeStyle}>
            {totalCount} {totalCount === 1 ? 'Record' : 'Records'} Found
          </span>
        </div>
      </div>
    </div>
  );
}

const containerStyle = {
  background: 'rgba(11, 16, 31, 0.85)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-lg)',
  padding: '1.25rem',
  marginBottom: '1.5rem',
  display: 'flex',
  flexDirection: 'column',
  gap: '1rem',
};

const topRowStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: '1rem',
};

const searchWrapperStyle = {
  position: 'relative',
  flex: 1,
  minWidth: '280px',
};

const searchIconStyle = {
  position: 'absolute',
  left: '12px',
  top: '50%',
  transform: 'translateY(-50%)',
};

const searchInputStyle = {
  width: '100%',
  background: 'rgba(6, 9, 18, 0.85)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-md)',
  padding: '0.65rem 2.2rem 0.65rem 2.25rem',
  color: '#fff',
  fontSize: '0.85rem',
  outline: 'none',
  transition: 'border-color var(--transition-fast)',
};

const clearSearchBtn = {
  position: 'absolute',
  right: '10px',
  top: '50%',
  transform: 'translateY(-50%)',
  background: 'transparent',
  border: 'none',
  color: 'var(--text-dim)',
  cursor: 'pointer',
  padding: '2px',
};

const filtersRowStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '1rem',
  flexWrap: 'wrap',
  borderTop: '1px solid var(--border-subtle)',
  paddingTop: '0.85rem',
};

const filterGroupStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.4rem',
};

const filterLabelStyle = {
  fontSize: '0.68rem',
  fontWeight: 700,
  color: 'var(--text-dim)',
  letterSpacing: '0.05em',
};

const selectStyle = {
  background: 'rgba(6, 9, 18, 0.85)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--radius-sm)',
  padding: '0.4rem 0.65rem',
  color: '#fff',
  fontSize: '0.8rem',
  outline: 'none',
  cursor: 'pointer',
};

const countBadgeStyle = {
  background: 'rgba(0, 242, 254, 0.08)',
  color: 'var(--primary)',
  border: '1px solid var(--border-bright)',
  fontSize: '0.72rem',
};
