import React from 'react';

export function KpiSkeletonGrid() {
  return (
    <div className="kpi-grid">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="surface-card" style={{ padding: '16px 20px' }}>
          <div className="skeleton-block" style={{ width: '55%', height: '14px', marginBottom: '16px' }} />
          <div className="skeleton-block" style={{ width: '35%', height: '28px', marginBottom: '8px' }} />
          <div className="skeleton-block" style={{ width: '70%', height: '12px' }} />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div className="surface-card" style={{ padding: '16px 20px' }}>
      <div className="skeleton-block" style={{ width: '100%', height: '32px', marginBottom: '12px' }} />
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          style={{
            display: 'flex',
            gap: '12px',
            padding: '12px 0',
            borderTop: '1px solid var(--color-border)',
          }}
        >
          <div className="skeleton-block" style={{ flex: 2, height: '16px' }} />
          <div className="skeleton-block" style={{ flex: 1, height: '16px' }} />
          <div className="skeleton-block" style={{ flex: 1, height: '16px' }} />
          <div className="skeleton-block" style={{ flex: 1, height: '16px' }} />
          <div className="skeleton-block" style={{ width: '80px', height: '16px' }} />
        </div>
      ))}
    </div>
  );
}
