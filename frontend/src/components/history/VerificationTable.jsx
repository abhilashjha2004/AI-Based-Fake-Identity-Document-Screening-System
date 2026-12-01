import React from 'react';
import { ArrowUpDown, Eye, Trash2, FileText } from 'lucide-react';
import StatusBadge from '../common/StatusBadge';
import RiskBadge from '../common/RiskBadge';
import EmptyState from '../common/EmptyState';
import { TableSkeleton } from '../common/LoadingSkeleton';
import Pagination from '../common/Pagination';
import {
  formatDateTime,
  resolveVerificationStatus,
  resolveRiskLevel,
} from '../../utils/formatters';
import { getDocumentDisplayName } from '../../constants/documents';

export default function VerificationTable({
  records = [],
  isLoading = false,
  compact = false,
  sortField = 'created_at',
  sortDirection = 'desc',
  onSortChange,
  onSelectRecord,
  onDeleteRecord,
  pagination,
  emptyTitle = 'No verification records found',
  emptyDescription = 'Verification activity will appear here after the first document is screened.',
  emptyAction,
}) {
  if (isLoading) {
    return <TableSkeleton rows={compact ? 4 : 6} />;
  }

  if (!records || records.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  const renderSortHeader = (field, label) => {
    const isActive = sortField === field;
    return (
      <button
        type="button"
        onClick={() => onSortChange && onSortChange(field)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          background: 'transparent',
          border: 'none',
          color: isActive ? 'var(--color-text)' : 'var(--color-text-secondary)',
          fontWeight: 600,
          fontSize: '12px',
          cursor: onSortChange ? 'pointer' : 'default',
          padding: 0,
        }}
      >
        <span>{label}</span>
        {onSortChange && (
          <ArrowUpDown
            size={12}
            color={isActive ? 'var(--color-blue)' : 'var(--color-text-muted)'}
          />
        )}
      </button>
    );
  };

  return (
    <div className="surface-card" style={{ overflow: 'hidden' }}>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr
              style={{
                backgroundColor: 'var(--color-surface-muted)',
                borderBottom: '1px solid var(--color-border)',
              }}
            >
              <th style={thStyle}>{renderSortHeader('id', 'Document / Verification ID')}</th>
              <th style={thStyle}>{renderSortHeader('document_type', 'Document Type')}</th>
              <th style={thStyle}>{renderSortHeader('created_at', 'Uploaded / Screened Date')}</th>
              <th style={thStyle}>{renderSortHeader('status', 'Verification Status')}</th>
              <th style={thStyle}>{renderSortHeader('risk', 'Risk Level')}</th>
              {!compact && <th style={thStyle}>File</th>}
              <th style={{ ...thStyle, textAlign: 'right' }}>Review Action</th>
            </tr>
          </thead>
          <tbody>
            {records.map((item) => {
              const statusKey = resolveVerificationStatus(item);
              const riskKey = resolveRiskLevel(item);
              const shortId =
                item.id && item.id.length > 16
                  ? `${item.id.slice(0, 8)}...${item.id.slice(-4)}`
                  : item.id;

              return (
                <tr
                  key={item.id}
                  onClick={() => onSelectRecord && onSelectRecord(item)}
                  style={{
                    borderBottom: '1px solid var(--color-border)',
                    cursor: onSelectRecord ? 'pointer' : 'default',
                    transition: 'background-color 0.1s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'var(--color-surface-muted)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                >
                  <td style={tdStyle}>
                    <span
                      className="font-mono"
                      title={item.id}
                      style={{ fontSize: '12px', fontWeight: 500, color: 'var(--color-text)' }}
                    >
                      {shortId}
                    </span>
                  </td>

                  <td style={tdStyle}>
                    <span style={{ fontSize: '13px', fontWeight: 500, color: 'var(--color-text)' }}>
                      {getDocumentDisplayName(item.document_type)}
                    </span>
                  </td>

                  <td style={tdStyle}>
                    <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                      {formatDateTime(item.created_at)}
                    </span>
                  </td>

                  <td style={tdStyle}>
                    <StatusBadge statusKey={statusKey} />
                  </td>

                  <td style={tdStyle}>
                    <RiskBadge riskKey={riskKey} />
                  </td>

                  {!compact && (
                    <td style={tdStyle}>
                      <span
                        style={{
                          fontSize: '12px',
                          color: 'var(--color-text-secondary)',
                          maxWidth: '180px',
                          display: 'inline-block',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={item.original_filename || ''}
                      >
                        {item.original_filename || '—'}
                      </span>
                    </td>
                  )}

                  <td
                    style={{ ...tdStyle, textAlign: 'right' }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => onSelectRecord && onSelectRecord(item)}
                      >
                        <Eye size={13} />
                        <span>Review</span>
                      </button>

                      {onDeleteRecord && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          aria-label={`Delete record ${item.id}`}
                          title="Delete document"
                          onClick={() => onDeleteRecord(item)}
                          style={{ color: 'var(--color-error)', padding: '6px 8px' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {pagination && (
        <Pagination
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          totalItems={pagination.totalItems}
          pageSize={pagination.pageSize}
          onPageChange={pagination.onPageChange}
        />
      )}
    </div>
  );
}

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
