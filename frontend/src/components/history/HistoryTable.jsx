import React, { useState } from 'react';
import StatusBadge from './StatusBadge';
import { Eye, Download, Trash2, ShieldCheck, AlertCircle, CreditCard, FileCheck, Compass, Car, Vote, Sparkles } from 'lucide-react';
import { documentService } from '../../services/documentService';
import { useToast } from '../common/Toast';

const docIconMap = {
  aadhaar: CreditCard,
  pan: FileCheck,
  passport: Compass,
  driving_license: Car,
  voter_id: Vote,
};

export default function HistoryTable({ records, onRowClick, onDeleteRecord, onNavigate }) {
  const [selectedIds, setSelectedIds] = useState([]);
  const { showToast } = useToast();

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(records.map((r) => r.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id, e) => {
    e.stopPropagation();
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((item) => item !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    if (window.confirm(`Are you sure you want to delete ${selectedIds.length} screening records?`)) {
      selectedIds.forEach((id) => documentService.deleteById(id));
      setSelectedIds([]);
      onDeleteRecord();
      showToast({
        type: 'info',
        title: 'Records Deleted',
        message: `Removed ${selectedIds.length} screening items from audit log.`,
      });
    }
  };

  const handleSingleDelete = (id, e) => {
    e.stopPropagation();
    if (window.confirm(`Delete record ${id}?`)) {
      documentService.deleteById(id);
      onDeleteRecord();
      showToast({
        type: 'info',
        title: 'Record Deleted',
        message: `Document ${id} removed.`,
      });
    }
  };

  const handleExportSingle = (record, e) => {
    e.stopPropagation();
    documentService.exportToCSV([record]);
  };

  if (!records || records.length === 0) {
    return (
      <div className="card" style={emptyStateContainer}>
        <div style={emptyIconCircle}>
          <AlertCircle size={36} color="var(--primary)" />
        </div>
        <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#fff', marginBottom: '0.4rem' }}>
          No Screening Records Found
        </h3>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', maxWidth: '420px', marginBottom: '1.5rem' }}>
          No documents match your active filter criteria, or no screening scans have been performed yet.
        </p>
        <button
          className="btn btn-primary"
          onClick={() => onNavigate('upload')}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <Sparkles size={16} />
          <span>Screen Your First Document</span>
        </button>
      </div>
    );
  }

  return (
    <div style={tableWrapperStyle}>
      {/* Bulk actions banner if items selected */}
      {selectedIds.length > 0 && (
        <div style={bulkActionBarStyle} className="animate-fade-in">
          <span style={{ fontSize: '0.825rem', fontWeight: 600, color: '#fff' }}>
            {selectedIds.length} {selectedIds.length === 1 ? 'record' : 'records'} selected
          </span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => {
                const selectedRecords = records.filter((r) => selectedIds.includes(r.id));
                documentService.exportToCSV(selectedRecords);
              }}
            >
              <Download size={14} />
              <span>Export Selected CSV</span>
            </button>
            <button
              className="btn btn-danger btn-sm"
              onClick={handleBulkDelete}
            >
              <Trash2 size={14} />
              <span>Delete Selected</span>
            </button>
          </div>
        </div>
      )}

      {/* Responsive Table */}
      <div style={{ overflowX: 'auto' }}>
        <table style={tableStyle}>
          <thead>
            <tr style={tableHeaderRowStyle}>
              <th style={{ ...thStyle, width: '40px', textAlign: 'center' }}>
                <input
                  type="checkbox"
                  checked={records.length > 0 && selectedIds.length === records.length}
                  onChange={handleSelectAll}
                  style={{ cursor: 'pointer' }}
                />
              </th>
              <th style={thStyle}>DOCUMENT ID & TYPE</th>
              <th style={thStyle}>APPLICANT / SUBJECT</th>
              <th style={thStyle}>SCREENING TIME</th>
              <th style={thStyle}>AI VERDICT</th>
              <th style={thStyle}>FORGERY RISK SCORE</th>
              <th style={thStyle}>LATENCY</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {records.map((item) => {
              const DocIcon = docIconMap[item.document_type] || CreditCard;
              const isSelected = selectedIds.includes(item.id);
              const forgeryPct = ((item.forgery_score || 0) * 100).toFixed(1);
              const isHighRisk = item.forgery_score > 0.5;

              return (
                <tr
                  key={item.id}
                  onClick={() => onRowClick(item)}
                  style={{
                    ...tableRowStyle,
                    backgroundColor: isSelected ? 'rgba(0, 242, 254, 0.05)' : 'transparent',
                  }}
                >
                  <td style={{ ...tdStyle, textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={(e) => handleSelectOne(item.id, e)}
                      style={{ cursor: 'pointer' }}
                    />
                  </td>

                  {/* Document ID & Type */}
                  <td style={tdStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <div style={docTypeIconBox}>
                        <DocIcon size={16} color="var(--primary)" />
                      </div>
                      <div>
                        <span className="font-mono" style={{ fontSize: '0.78rem', fontWeight: 600, color: '#fff', display: 'block' }}>
                          {item.id}
                        </span>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)', textTransform: 'uppercase' }}>
                          {item.document_type.replace(/_/g, ' ')}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Applicant Name & ID */}
                  <td style={tdStyle}>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: '0.825rem', fontWeight: 600, color: 'var(--text-main)' }}>
                        {item.applicant_name || 'Anonymous Applicant'}
                      </span>
                      <span className="font-mono" style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                        {item.id_number || 'N/A'}
                      </span>
                    </div>
                  </td>

                  {/* Timestamp */}
                  <td style={tdStyle}>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-main)' }}>
                        {new Date(item.created_at).toLocaleDateString()}
                      </span>
                      <span className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>
                        {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </td>

                  {/* Verdict Badge */}
                  <td style={tdStyle}>
                    <StatusBadge verdict={item.verdict} />
                  </td>

                  {/* Forgery Risk Score Bar */}
                  <td style={tdStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <div style={riskBarTrack}>
                        <div
                          style={{
                            ...riskBarFill,
                            width: `${Math.min(forgeryPct, 100)}%`,
                            backgroundColor: isHighRisk ? 'var(--color-fake)' : item.forgery_score > 0.2 ? 'var(--color-suspicious)' : 'var(--color-authentic)',
                          }}
                        />
                      </div>
                      <span
                        className="font-mono"
                        style={{
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          color: isHighRisk ? 'var(--color-fake)' : item.forgery_score > 0.2 ? 'var(--color-suspicious)' : 'var(--color-authentic)',
                        }}
                      >
                        {forgeryPct}%
                      </span>
                    </div>
                  </td>

                  {/* Latency */}
                  <td style={tdStyle}>
                    <span className="font-mono" style={{ fontSize: '0.76rem', color: 'var(--text-dim)' }}>
                      {item.processing_time_ms || 740} ms
                    </span>
                  </td>

                  {/* Actions */}
                  <td style={{ ...tdStyle, textAlign: 'right' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.35rem' }} onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => onRowClick(item)}
                        className="btn btn-secondary btn-sm"
                        title="View Full Audit Report"
                        style={actionIconBtn}
                      >
                        <Eye size={14} color="var(--primary)" />
                      </button>
                      <button
                        onClick={(e) => handleExportSingle(item, e)}
                        className="btn btn-secondary btn-sm"
                        title="Download Evidence CSV"
                        style={actionIconBtn}
                      >
                        <Download size={14} color="var(--text-muted)" />
                      </button>
                      <button
                        onClick={(e) => handleSingleDelete(item.id, e)}
                        className="btn btn-secondary btn-sm"
                        title="Delete Record"
                        style={{ ...actionIconBtn, color: 'var(--color-fake)' }}
                      >
                        <Trash2 size={14} />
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
  );
}

const tableWrapperStyle = {
  background: 'rgba(11, 16, 31, 0.85)',
  border: '1px solid var(--border-medium)',
  borderRadius: 'var(--radius-xl)',
  overflow: 'hidden',
  boxShadow: 'var(--shadow-md)',
};

const bulkActionBarStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '0.75rem 1.25rem',
  background: 'rgba(0, 242, 254, 0.1)',
  borderBottom: '1px solid var(--border-bright)',
};

const tableStyle = {
  width: '100%',
  borderCollapse: 'collapse',
  textAlign: 'left',
};

const tableHeaderRowStyle = {
  borderBottom: '1px solid var(--border-subtle)',
  background: 'rgba(6, 9, 18, 0.95)',
};

const thStyle = {
  padding: '0.95rem 1.15rem',
  fontSize: '0.68rem',
  fontWeight: 700,
  color: 'var(--text-dim)',
  letterSpacing: '0.06em',
  whiteSpace: 'nowrap',
};

const tableRowStyle = {
  borderBottom: '1px solid var(--border-subtle)',
  transition: 'background-color var(--transition-fast)',
  cursor: 'pointer',
};

const tdStyle = {
  padding: '0.95rem 1.15rem',
  fontSize: '0.825rem',
  verticalAlign: 'middle',
};

const docTypeIconBox = {
  width: '32px',
  height: '32px',
  borderRadius: 'var(--radius-sm)',
  background: 'rgba(255, 255, 255, 0.03)',
  border: '1px solid var(--border-subtle)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

const riskBarTrack = {
  width: '65px',
  height: '6px',
  borderRadius: 'var(--radius-pill)',
  background: 'rgba(255, 255, 255, 0.08)',
  overflow: 'hidden',
};

const riskBarFill = {
  height: '100%',
  borderRadius: 'var(--radius-pill)',
};

const actionIconBtn = {
  padding: '0.35rem 0.55rem',
};

const emptyStateContainer = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '4rem 2rem',
  textAlign: 'center',
  borderRadius: 'var(--radius-xl)',
};

const emptyIconCircle = {
  width: '70px',
  height: '70px',
  borderRadius: '50%',
  background: 'rgba(0, 242, 254, 0.08)',
  border: '1px solid var(--border-bright)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  marginBottom: '1.25rem',
};
