import React, { useState, useMemo } from 'react';
import { BarChart3, Plus, LogIn } from 'lucide-react';
import PageHeader from '../components/common/PageHeader';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import { KpiSkeletonGrid } from '../components/common/LoadingSkeleton';
import { useAuth } from '../store/AuthContext';
import { useApp } from '../store/AppContext';
import { filterRecordsByDays, computeAnalyticsData } from '../utils/analytics';

function VolumeBarChart({ series }) {
  const [hovered, setHovered] = useState(null);
  const maxVal = Math.max(1, ...series.map((s) => s.count));

  return (
    <div style={{ position: 'relative' }}>
      <svg
        viewBox="0 0 560 220"
        style={{ width: '100%', height: '220px', overflow: 'visible' }}
        role="img"
        aria-label="Verification volume over time"
      >
        {/* Horizontal axis lines */}
        {[0, 0.5, 1].map((ratio, idx) => {
          const y = 180 - ratio * 140;
          const val = Math.round(maxVal * ratio);
          return (
            <g key={idx}>
              <line x1="40" y1={y} x2="540" y2={y} stroke="#E2E8F0" strokeWidth="1" />
              <text x="30" y={y + 4} textAnchor="end" fontSize="11" fill="#64748B">
                {val}
              </text>
            </g>
          );
        })}

        {/* Bars */}
        {series.map((item, idx) => {
          const slotWidth = 500 / series.length;
          const barWidth = Math.min(36, Math.max(12, slotWidth * 0.6));
          const x = 40 + idx * slotWidth + (slotWidth - barWidth) / 2;
          const barHeight = (item.count / maxVal) * 140;
          const y = 180 - barHeight;

          return (
            <g
              key={item.date}
              onMouseEnter={() => setHovered({ ...item, x: x + barWidth / 2, y })}
              onMouseLeave={() => setHovered(null)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={Math.max(barHeight, 2)}
                rx="3"
                fill={hovered?.date === item.date ? '#1D4ED8' : '#2563EB'}
              />
              <text
                x={x + barWidth / 2}
                y="200"
                textAnchor="middle"
                fontSize="10"
                fill="#64748B"
              >
                {item.date.slice(5)}
              </text>
            </g>
          );
        })}
      </svg>

      {hovered && (
        <div
          style={{
            position: 'absolute',
            top: '8px',
            right: '12px',
            padding: '6px 10px',
            backgroundColor: '#17243A',
            color: '#FFFFFF',
            borderRadius: '4px',
            fontSize: '12px',
            pointerEvents: 'none',
          }}
        >
          {hovered.date}: <strong>{hovered.count}</strong> document(s)
        </div>
      )}
    </div>
  );
}

function HorizontalBreakdown({ title, subtitle, items, colorMap }) {
  const total = items.reduce((acc, i) => acc + i.count, 0);

  return (
    <div className="surface-card" style={{ padding: '20px 24px' }}>
      <h3 style={{ fontSize: '15px', fontWeight: 600 }}>{title}</h3>
      <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginBottom: '16px' }}>
        {subtitle}
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {items.map((item) => {
          const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
          const barColor = (colorMap && colorMap[item.label]) || 'var(--color-blue)';
          return (
            <div key={item.label}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '12px',
                  marginBottom: '4px',
                }}
              >
                <span style={{ fontWeight: 500, color: 'var(--color-text)' }}>{item.label}</span>
                <span className="font-mono" style={{ color: 'var(--color-text-secondary)' }}>
                  {item.count} ({pct}%)
                </span>
              </div>
              <div
                style={{
                  height: '8px',
                  width: '100%',
                  backgroundColor: '#F1F5F9',
                  borderRadius: '999px',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${pct}%`,
                    backgroundColor: barColor,
                    borderRadius: '999px',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function AnalyticsPage({ onNavigate }) {
  const { isAuthenticated, openAuthModal } = useAuth();
  const { records, isLoadingRecords, recordsError, fetchRecords } = useApp();
  const [dateRange, setDateRange] = useState('30');

  const scopedRecords = useMemo(
    () => filterRecordsByDays(records, dateRange),
    [records, dateRange]
  );

  const analytics = useMemo(
    () => computeAnalyticsData(scopedRecords),
    [scopedRecords]
  );

  return (
    <div>
      <PageHeader
        title="Analytics"
        subtitle="Verification volume, document distribution, and risk breakdown computed strictly from stored records."
        actions={
          <select
            className="input-control"
            style={{ width: 'auto', minWidth: '160px' }}
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            aria-label="Analytics date range"
          >
            <option value="7">Last 7 Days</option>
            <option value="30">Last 30 Days</option>
            <option value="90">Last 90 Days</option>
            <option value="all">All Time</option>
          </select>
        }
      />

      {!isAuthenticated ? (
        <EmptyState
          icon={LogIn}
          title="Sign in to view Analytics"
          description="Analytics charts are computed directly from your authenticated database records."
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
      ) : isLoadingRecords ? (
        <KpiSkeletonGrid />
      ) : recordsError ? (
        <ErrorState
          title="Unable to compute analytics"
          message={recordsError}
          onRetry={fetchRecords}
        />
      ) : analytics.total === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="Insufficient data for analytics"
          description="No verification records exist for the selected date range. Charts will appear automatically once documents are uploaded and screened."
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div className="surface-card" style={{ padding: '20px 24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <div>
                <h2 style={{ fontSize: '15px', fontWeight: 600 }}>Verification Volume Over Time</h2>
                <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                  Daily count across {analytics.total} stored record(s)
                </p>
              </div>
              <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                Hover a bar for exact count
              </span>
            </div>

            <VolumeBarChart series={analytics.volumeSeries} />
          </div>

          <div className="grid-2">
            <HorizontalBreakdown
              title="Document Type Distribution"
              subtitle="Share of submitted records by document category"
              items={analytics.docTypeSeries}
            />

            <HorizontalBreakdown
              title="Verification Outcome Distribution"
              subtitle="Breakdown by current screening or upload status"
              items={analytics.outcomeSeries}
              colorMap={{
                Verified: '#16A34A',
                'Review Required': '#D97706',
                Suspicious: '#DC2626',
                Processing: '#2563EB',
                Pending: '#64748B',
                Failed: '#DC2626',
              }}
            />
          </div>

          <HorizontalBreakdown
            title="Risk-Level Distribution"
            subtitle="Automated risk tiers across records (unscored documents are tracked separately)"
            items={analytics.riskSeries}
            colorMap={{
              Low: '#16A34A',
              Medium: '#D97706',
              High: '#DC2626',
              'Not Scored': '#94A3B8',
            }}
          />
        </div>
      )}
    </div>
  );
}
