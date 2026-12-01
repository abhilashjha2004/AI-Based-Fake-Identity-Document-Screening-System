import React, { useState, useMemo } from 'react';
import { ClipboardList, Info, Search } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import EmptyState from '../components/common/EmptyState';
import { useApp } from '../store/AppContext';
import { formatDateTime } from '../utils/formatters';

const EVENT_TYPES = [
  'All Events',
  'Document Uploaded',
  'Screening Started',
  'Screening Completed',
  'Verification Report Viewed',
  'Report Downloaded',
  'Document Deleted',
  'Failed Screening',
];

export default function AuditLogsPage() {
  const { sessionEvents } = useApp();
  const [search, setSearch] = useState('');
  const [eventFilter, setEventFilter] = useState('All Events');

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sessionEvents.filter((evt) => {
      if (eventFilter !== 'All Events' && evt.event !== eventFilter) return false;
      if (q) {
        return (
          evt.event.toLowerCase().includes(q) ||
          evt.verificationId.toLowerCase().includes(q) ||
          evt.user.toLowerCase().includes(q) ||
          evt.details.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [sessionEvents, search, eventFilter]);

  return (
    <div>
      <PageHeader
        title="Audit Logs"
        subtitle="Track document uploads, screening events, report exports, and record actions."
      />

      {/* Explicit Backend Integration Status Banner */}
      <div
        className="surface-card"
        style={{
          padding: '14px 18px',
          marginBottom: '20px',
          backgroundColor: 'var(--color-info-bg)',
          borderColor: 'var(--color-info-border)',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '10px',
          fontSize: '13px',
        }}
      >
        <Info size={17} color="var(--color-blue)" style={{ flexShrink: 0, marginTop: '2px' }} />
        <div>
          <strong>Backend Audit Log API Not Yet Implemented:</strong> The FastAPI backend does not
          currently expose a persistent <code className="font-mono">/api/v1/audit-logs</code>{' '}
          collection or endpoint. No historical logs are fabricated. Only real actions performed
          during your current browser session appear below.
        </div>
      </div>

      {/* Filters */}
      <div
        className="surface-card"
        style={{
          padding: '12px 16px',
          marginBottom: '16px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '12px',
          alignItems: 'center',
        }}
      >
        <div style={{ position: 'relative', flex: '1 1 260px' }}>
          <Search
            size={15}
            color="var(--color-text-secondary)"
            style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            type="text"
            className="input-control"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by verification ID, user, or details..."
            style={{ paddingLeft: '32px' }}
          />
        </div>

        <select
          className="input-control"
          style={{ width: 'auto', minWidth: '200px' }}
          value={eventFilter}
          onChange={(e) => setEventFilter(e.target.value)}
          aria-label="Filter by event type"
        >
          {EVENT_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </div>

      {filteredEvents.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No session audit events recorded yet"
          description="Perform an action such as uploading a document, viewing a verification report, or exporting a CSV to see live session audit entries here."
        />
      ) : (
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
                  <th style={thStyle}>Timestamp</th>
                  <th style={thStyle}>Event</th>
                  <th style={thStyle}>Verification ID</th>
                  <th style={thStyle}>User</th>
                  <th style={thStyle}>Action Details</th>
                </tr>
              </thead>
              <tbody>
                {filteredEvents.map((evt) => (
                  <tr key={evt.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                    <td style={tdStyle}>{formatDateTime(evt.timestamp)}</td>
                    <td style={{ ...tdStyle, fontWeight: 500 }}>{evt.event}</td>
                    <td style={tdStyle}>
                      <span className="font-mono" style={{ fontSize: '12px' }}>
                        {evt.verificationId}
                      </span>
                    </td>
                    <td style={tdStyle}>{evt.user}</td>
                    <td style={{ ...tdStyle, color: 'var(--color-text-secondary)' }}>{evt.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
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
};
