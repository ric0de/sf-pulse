import { useState, useEffect } from 'react'
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
} from 'recharts'
import { fetchSourceCategories } from '../api'
import { formatCompact, Spinner, TooltipShell } from '../utils'

const COLORS = [
  '#7c5cfc', // rise purple
  '#9b7eff',
  '#bca4ff',
  '#d1d5db',
  '#e2e5ed',
  '#f3f4f6',
]

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <TooltipShell>
      <p className="font-semibold">{d.source}</p>
      <p className="opacity-70 text-xs">{d.count.toLocaleString()} requests ({d.pct}%)</p>
    </TooltipShell>
  )
}

function CategoryTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <TooltipShell>
      <p className="font-semibold">{d.category}</p>
      <p className="opacity-70 text-xs">{d.count.toLocaleString()} requests</p>
    </TooltipShell>
  )
}

export default function SourceBreakdown({ data, loading, startDate, endDate }) {
  const [activeSource, setActiveSource] = useState(null)
  const [categoryData, setCategoryData] = useState(null)
  const [loadingCats, setLoadingCats] = useState(false)

  const sources = data?.data || []
  const total = sources.reduce((s, r) => s + r.count, 0)

  // Add percentage and filter out negligible sources
  const chartData = sources
    .map((s) => ({
      ...s,
      pct: total > 0 ? ((s.count / total) * 100).toFixed(1) : '0',
    }))
    .filter((s) => parseFloat(s.pct) > 0)

  // Auto-select first source on load
  useEffect(() => {
    if (sources.length > 0 && !activeSource) {
      setActiveSource(sources[0].source)
    }
  }, [sources])

  // Fetch categories when active source changes
  useEffect(() => {
    if (!activeSource || !startDate || !endDate) return
    setLoadingCats(true)
    fetchSourceCategories({ startDate, endDate, source: activeSource })
      .then(setCategoryData)
      .catch((e) => console.error('Failed to load source categories:', e))
      .finally(() => setLoadingCats(false))
  }, [activeSource, startDate, endDate])

  const activePct = chartData.find((d) => d.source === activeSource)?.pct

  if (loading) {
    return (
      <section className="bg-white rounded-xl shadow-sm border border-[var(--color-border)] p-6">
        <div className="h-48 flex items-center justify-center">
          <Spinner />
        </div>
      </section>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-[340px_1fr] gap-6">
      {/* Left: Donut chart */}
      <section className="bg-white rounded-xl shadow-sm border border-[var(--color-border)] p-5">
        <h2 className="text-lg font-semibold text-gray-900">How Requests Are Filed</h2>
        <p className="text-sm text-[var(--color-muted)] mt-0.5 mb-4">Submission channels breakdown</p>

        <div style={{ height: 240 }} className="relative">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={70}
                outerRadius={105}
                dataKey="count"
                stroke="white"
                strokeWidth={2}
                onClick={(entry) => setActiveSource(entry.source)}
                style={{ cursor: 'pointer', outline: 'none' }}
              >
                {chartData.map((entry, i) => (
                  <Cell
                    key={entry.source}
                    fill={COLORS[i % COLORS.length]}
                    opacity={activeSource && activeSource !== entry.source ? 0.5 : 1}
                  />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          {/* Center label */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900">{formatCompact(total)}</div>
              <div className="text-xs text-[var(--color-muted)] font-medium tracking-wider">TOTAL</div>
            </div>
          </div>
        </div>

        {/* Legend */}
        <div className="mt-3 space-y-1.5">
          {chartData.map((entry, i) => (
            <button
              key={entry.source}
              onClick={() => setActiveSource(entry.source)}
              className={`w-full flex items-center justify-between px-2 py-1 rounded-md transition-colors cursor-pointer ${
                activeSource === entry.source
                  ? 'bg-[var(--color-rise-500)]/[0.06]'
                  : 'hover:bg-gray-50'
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                  style={{ background: COLORS[i % COLORS.length] }}
                />
                <span className="text-sm text-gray-700">{entry.source}</span>
              </div>
              <span className="text-sm font-medium tabular-nums text-gray-900">{entry.pct}%</span>
            </button>
          ))}
        </div>
      </section>

      {/* Right: Detailed source analysis */}
      <section className="bg-white rounded-xl shadow-sm border border-[var(--color-border)] p-5 flex flex-col">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Detailed Source Analysis</h2>
            <p className="text-sm text-[var(--color-muted)] mt-0.5">
              Top categories for <span className="text-[var(--color-rise-500)] font-medium">{activeSource}</span> channel
            </p>
          </div>
          {activePct && (
            <span className="text-sm font-semibold text-[var(--color-rise-500)]">{activePct}% of Total</span>
          )}
        </div>

        {!activeSource ? (
          <div className="flex-1 flex flex-col items-center justify-center text-[var(--color-muted)]">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" className="mb-2 opacity-40">
              <rect x="3" y="3" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.5" />
              <rect x="14" y="14" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <p className="text-sm font-medium">Detailed Source Analysis</p>
            <p className="text-xs mt-1">Select a segment from the donut chart to view detailed breakdown here.</p>
          </div>
        ) : loadingCats ? (
          <div className="flex-1 flex items-center justify-center">
            <Spinner />
          </div>
        ) : categoryData?.data?.length > 0 ? (
          <div className="flex-1">
            <div style={{ height: Math.max(200, categoryData.data.length * 48) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryData.data}
                  layout="vertical"
                  margin={{ top: 0, right: 12, left: 0, bottom: 0 }}
                >
                  <XAxis
                    type="number"
                    tickFormatter={formatCompact}
                    tick={{ fontSize: 11, fill: '#9ca3af' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    tick={{ fontSize: 12, fill: '#4b5563' }}
                    axisLine={false}
                    tickLine={false}
                    width={130}
                  />
                  <Tooltip content={<CategoryTooltip />} cursor={{ fill: 'rgba(124, 92, 252, 0.06)' }} />
                  <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={20} fill="#7c5cfc" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-[var(--color-muted)] text-sm">
            No category data for this source
          </div>
        )}
      </section>
    </div>
  )
}
