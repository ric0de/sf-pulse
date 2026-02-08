import { useState } from 'react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { formatNumber, Spinner, TooltipShell } from '../utils'

const PALETTE = [
  '#7c5cfc',
  '#f97316',
  '#06b6d4',
  '#ec4899',
  '#22c55e',
  '#eab308',
  '#8b5cf6',
  '#ef4444',
  '#14b8a6',
  '#a855f7',
]
const OTHER_COLOR = '#d1d5db'

function formatPeriod(iso, granularity) {
  const d = new Date(iso)
  if (granularity === 'month') {
    return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
  }
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// Timeline Tooltip
function TimelineTooltip({ active, payload, label, granularity }) {
  if (!active || !payload?.length) return null
  const prefixMap = { day: '', week: 'Week of ', month: '' }
  return (
    <TooltipShell>
      <p className="opacity-60 text-xs mb-0.5">
        {prefixMap[granularity]}{formatPeriod(label, granularity)}
      </p>
      <p className="font-semibold">{formatNumber(payload[0].value)} requests</p>
    </TooltipShell>
  )
}

// Composition Tooltip
function CompositionTooltip({ active, payload, label, granularity }) {
  if (!active || !payload?.length) return null
  const total = payload.reduce((sum, p) => sum + (p.value || 0), 0)
  return (
    <TooltipShell>
      <p className="opacity-60 text-xs mb-1.5">
        {granularity === 'week' ? 'Week of ' : ''}{formatPeriod(label, granularity)}
        <span className="ml-2 opacity-80">{formatNumber(total)} total</span>
      </p>
      <div className="space-y-0.5">
        {[...payload].reverse().map((p) => (
          <div key={p.dataKey} className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-sm flex-shrink-0"
                style={{ background: p.color }}
              />
              <span className="text-xs truncate max-w-[160px]">{p.dataKey}</span>
            </div>
            <span className="text-xs tabular-nums opacity-80">
              {formatNumber(p.value)}
            </span>
          </div>
        ))}
      </div>
    </TooltipShell>
  )
}

export default function ComplaintTimeline({ data, compositionData, loading, loadingComposition, granularity }) {
  const [view, setView] = useState('timeline')

  const timelineData = (data?.data || []).map((d) => ({
    ...d,
    label: formatPeriod(d.period, granularity),
  }))

  const compositionChartData = compositionData?.data || []
  const compositionCategories = compositionData?.categories || []

  const total = data?.meta?.total
  const categoryLabel = data?.meta?.category || 'All Categories'

  const isLoading = view === 'timeline' ? loading : loadingComposition

  return (
    <section className="bg-white rounded-xl shadow-sm border border-[var(--color-border)] overflow-hidden">
      {/* Header */}
      <div className="px-5 pt-5 pb-2 flex items-start justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            {view === 'timeline' ? 'Complaint Timeline' : 'Complaint Composition'}
          </h2>
          <p className="text-sm text-[var(--color-muted)] mt-0.5">
            {view === 'timeline' ? (
              <>
                {categoryLabel}
                {total != null && (
                  <span className="ml-2 text-[var(--color-rise-500)] font-medium">
                    {formatNumber(total)} total
                  </span>
                )}
              </>
            ) : (
              <>Top {compositionCategories.filter(c => c !== 'Other').length} categories</>
            )}
          </p>
        </div>

        {/* View toggle */}
        <div className="flex rounded-lg overflow-hidden border border-[var(--color-border)] flex-shrink-0">
          <button
            onClick={() => setView('timeline')}
            className={`px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
              view === 'timeline'
                ? 'bg-[var(--color-rise-500)] text-white'
                : 'bg-white text-[var(--color-muted)] hover:bg-gray-50'
            }`}
          >
            Timeline
          </button>
          <button
            onClick={() => setView('composition')}
            className={`px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
              view === 'composition'
                ? 'bg-[var(--color-rise-500)] text-white'
                : 'bg-white text-[var(--color-muted)] hover:bg-gray-50'
            }`}
          >
            Composition
          </button>
        </div>
      </div>

      {/* Chart */}
      <div className="px-3 pb-4" style={{ height: 340 }}>
        {isLoading ? (
          <div className="h-full flex items-center justify-center">
            <Spinner />
          </div>
        ) : view === 'timeline' ? (
          /* Timeline View */
          timelineData.length === 0 ? (
            <Empty />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timelineData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-rise-500)" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="var(--color-rise-500)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                <XAxis
                  dataKey="period"
                  tickFormatter={(v) => formatPeriod(v, granularity)}
                  tick={{ fontSize: 11, fill: '#9ca3af' }}
                  axisLine={{ stroke: '#e5e7eb' }}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tickFormatter={formatNumber}
                  tick={{ fontSize: 11, fill: '#9ca3af' }}
                  axisLine={false}
                  tickLine={false}
                  width={52}
                />
                <Tooltip content={<TimelineTooltip granularity={granularity} />} />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="var(--color-rise-500)"
                  strokeWidth={2}
                  fill="url(#areaGradient)"
                  dot={false}
                  activeDot={{ r: 4, fill: 'var(--color-rise-500)', stroke: '#fff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          )
        ) : (
          /* Composition View */
          compositionChartData.length === 0 ? (
            <Empty />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={compositionChartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                <XAxis
                  dataKey="period"
                  tickFormatter={(v) => formatPeriod(v, granularity)}
                  tick={{ fontSize: 11, fill: '#9ca3af' }}
                  axisLine={{ stroke: '#e5e7eb' }}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tickFormatter={formatNumber}
                  tick={{ fontSize: 11, fill: '#9ca3af' }}
                  axisLine={false}
                  tickLine={false}
                  width={52}
                />
                <Tooltip content={<CompositionTooltip granularity={granularity} />} />
                {compositionCategories.map((cat, i) => (
                  <Area
                    key={cat}
                    type="monotone"
                    dataKey={cat}
                    stackId="1"
                    stroke={cat === 'Other' ? OTHER_COLOR : PALETTE[i % PALETTE.length]}
                    fill={cat === 'Other' ? OTHER_COLOR : PALETTE[i % PALETTE.length]}
                    fillOpacity={0.7}
                    strokeWidth={0}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          )
        )}
      </div>

      {/* Composition legend */}
      <div
        className="overflow-hidden transition-all duration-400 ease-in-out"
        style={{
          maxHeight: view === 'composition' && compositionCategories.length > 0 && !isLoading ? 80 : 0,
          opacity: view === 'composition' && compositionCategories.length > 0 && !isLoading ? 1 : 0,
        }}
      >
        <div className="px-5 pb-4 flex flex-wrap gap-x-4 gap-y-1.5">
          {compositionCategories.map((cat, i) => (
            <span key={cat} className="flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
              <span
                className="w-2.5 h-2.5 rounded-sm flex-shrink-0"
                style={{ background: cat === 'Other' ? OTHER_COLOR : PALETTE[i % PALETTE.length] }}
              />
              {cat}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}

function Empty() {
  return (
    <div className="h-full flex items-center justify-center text-[var(--color-muted)] text-sm">
      No data for selected range
    </div>
  )
}
