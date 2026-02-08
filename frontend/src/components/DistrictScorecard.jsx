import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts'
import React, { useState, useEffect } from 'react'
import { fetchNeighborhoods } from '../api'
import { formatNumber, computeThresholds, rateColor, rateBg, Spinner, TooltipShell, DISTRICT_NAMES, districtLabel } from '../utils'

function barColor(hours, t) {
  if (hours == null) return '#d1d5db'
  if (hours <= t.low) return '#5b3de0'
  if (hours <= t.high) return '#7c5cfc'
  return '#bca4ff'
}

function barLegendLabels(t) {
  return [
    { color: '#5b3de0', label: `≤ ${Math.round(t.low)}h` },
    { color: '#7c5cfc', label: `${Math.round(t.low)}–${Math.round(t.high)}h` },
    { color: '#bca4ff', label: `> ${Math.round(t.high)}h` },
  ]
}

// Tooltips

function CustomChartTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <TooltipShell>
      <p className="font-semibold mb-0.5">
        D{d.district} — {districtLabel(d.district)}
      </p>
      <p className="opacity-70 text-xs">{formatNumber(d.total_requests)} requests</p>
      <p className="opacity-70 text-xs">{(d.resolution_rate * 100).toFixed(1)}% resolved</p>
      <p className="opacity-70 text-xs">{d.median_resolution_hours != null ? `${d.median_resolution_hours}h median resolution` : ''}</p>
    </TooltipShell>
  )
}

// Neighborhood Drill-down Modal

function NeighborhoodModal({ district, startDate, endDate, onClose }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    fetchNeighborhoods({ startDate, endDate, district })
      .then(setData)
      .catch((e) => console.error('Failed to load neighborhoods:', e))
      .finally(() => setLoading(false))
  }, [district, startDate, endDate])

  // Close on Esc key
  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])

  const rows = data?.data || []
  const rateT = computeThresholds(rows.map((r) => r.resolution_rate))

  // Summary stats for the header
  const totalReq = rows.reduce((s, r) => s + r.total_requests, 0)
  const totalRes = rows.reduce((s, r) => s + r.resolved_count, 0)
  const overallRate = totalReq > 0 ? (totalRes / totalReq * 100).toFixed(1) : null

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative bg-white rounded-xl shadow-2xl border border-[var(--color-border)] w-full max-w-3xl max-h-[80vh] flex flex-col mx-4">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--color-border)] flex items-center justify-between flex-shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              D{district} {districtLabel(district)}: Neighborhoods
            </h2>
            {!loading && rows.length > 0 && (
              <p className="text-sm text-[var(--color-muted)] mt-0.5">
                {rows.length} neighborhoods · {formatNumber(totalReq)} requests · {overallRate}% resolved
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-[var(--color-muted)] hover:text-gray-700 transition-colors cursor-pointer p-1.5 hover:bg-gray-100 rounded-lg"
          >
            <svg width="18" height="18" viewBox="0 0 16 16" fill="none">
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1">
          {loading ? (
            <div className="h-32 flex items-center justify-center">
              <Spinner />
            </div>
          ) : rows.length === 0 ? (
            <div className="h-32 flex items-center justify-center text-[var(--color-muted)] text-sm">
              No neighborhood data
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-white">
                <tr className="text-[var(--color-muted)] text-xs uppercase tracking-wider border-b border-[var(--color-border)]">
                  <th className="text-left px-6 py-2.5 font-medium">Neighborhood</th>
                  <th className="text-right px-4 py-2.5 font-medium">Requests</th>
                  <th className="text-right px-4 py-2.5 font-medium">Resolution Rate</th>
                  <th className="text-right px-4 py-2.5 font-medium whitespace-nowrap">Med. Hours</th>
                  <th className="text-left px-4 py-2.5 font-medium whitespace-nowrap">Top Category</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr
                    key={row.neighborhood}
                    className={`border-t border-[var(--color-border)]/60 ${
                      i % 2 === 0 ? '' : 'bg-[var(--color-surface-alt)]/30'
                    }`}
                  >
                    <td className="px-6 py-2.5 font-medium text-gray-900">{row.neighborhood}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatNumber(row.total_requests)}</td>
                    <td className="px-4 py-2.5 text-right">
                      <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold tabular-nums ${rateColor(row.resolution_rate, rateT)} ${rateBg(row.resolution_rate, rateT)}`}>
                        {(row.resolution_rate * 100).toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-[var(--color-muted)]">
                      {row.median_resolution_hours != null ? `${formatNumber(row.median_resolution_hours)}h` : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-[var(--color-muted)] max-w-[180px] truncate">
                      {row.distinguishing_category || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}

// Main Component

export default function DistrictScorecard({ data, loading, startDate, endDate, selectedDistrict, onSelectedDistrictClear }) {
  const [expandedDistrict, setExpandedDistrict] = useState(null)

  // Auto-open modal when map click passes a district
  useEffect(() => {
    if (selectedDistrict != null) {
      setExpandedDistrict(selectedDistrict)
      if (onSelectedDistrictClear) onSelectedDistrictClear()
    }
  }, [selectedDistrict])

  const rows = data?.data || []
  const rateThresholds = computeThresholds(rows.map((r) => r.resolution_rate))
  const hoursThresholds = computeThresholds(rows.filter((r) => r.district > 0).map((r) => r.median_resolution_hours))
  const legend = barLegendLabels(hoursThresholds)

  const handleRowClick = (district) => {
    if (district === 0) return
    setExpandedDistrict(expandedDistrict === district ? null : district)
  }

  return (
    <section className="bg-white rounded-xl shadow-sm border border-[var(--color-border)] overflow-hidden">
      {/* Header */}
      <div className="px-5 pt-5 pb-3 border-b border-[var(--color-border)]">
        <h2 className="text-lg font-semibold text-gray-900">District Scorecard</h2>
        <p className="text-sm text-[var(--color-muted)] mt-0.5">
          Click a row to drill into neighborhoods
        </p>
      </div>

      {loading ? (
        <div className="h-48 flex items-center justify-center">
          <Spinner />
        </div>
      ) : rows.length === 0 ? (
        <div className="h-48 flex items-center justify-center text-[var(--color-muted)] text-sm">
          No data for selected range
        </div>
      ) : (
        <>
          {/* Side-by-side: table + bar chart */}
          <div className="flex">
            {/* Left: Compact table */}
            <div className="flex-1 min-w-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[var(--color-surface-alt)] text-[var(--color-muted)] text-xs uppercase tracking-wider">
                    <th className="text-left px-4 py-2.5 font-medium">District</th>
                    <th className="text-right px-3 py-2.5 font-medium">Requests</th>
                    <th className="text-right px-3 py-2.5 font-medium">Resolved</th>
                    <th className="text-right px-3 py-2.5 font-medium">Rate</th>
                    <th className="text-right px-3 py-2.5 font-medium whitespace-nowrap">Med. Hours</th>
                    <th className="text-left px-3 py-2.5 font-medium whitespace-nowrap">Top Issues</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, i) => (
                    <tr
                      key={row.district}
                      id={`district-row-${row.district}`}
                      onClick={() => handleRowClick(row.district)}
                      className={`border-t border-[var(--color-border)] ${
                        i % 2 === 0 ? '' : 'bg-[var(--color-surface-alt)]/50'
                      } ${row.district > 0 ? 'cursor-pointer' : ''} ${
                        expandedDistrict === row.district
                          ? 'bg-[var(--color-rise-500)]/[0.06]'
                          : 'hover:bg-[var(--color-rise-500)]/[0.03]'
                      } transition-colors`}
                    >
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-1.5 group">
                          <span className="font-semibold text-gray-900">D{row.district}</span>
                          <span className="text-[var(--color-muted)] text-xs">{districtLabel(row.district)}</span>
                          {row.district > 0 && (
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 16 16"
                              className="text-[var(--color-muted)] opacity-0 group-hover:opacity-60 transition-opacity flex-shrink-0 ml-0.5"
                            >
                              <path d="M4 12V4h8M4 4l8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                            </svg>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-xs">
                        {formatNumber(row.total_requests)}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-xs">
                        {formatNumber(row.resolved_count)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded text-xs font-semibold tabular-nums ${rateColor(row.resolution_rate, rateThresholds)} ${rateBg(row.resolution_rate, rateThresholds)}`}
                        >
                          {(row.resolution_rate * 100).toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-xs text-[var(--color-muted)]">
                        {row.median_resolution_hours != null
                          ? `${formatNumber(row.median_resolution_hours)}h`
                          : '—'}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {(row.top_issues || []).map((issue, idx) => (
                            <span
                              key={issue.category}
                              className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium border ${
                                idx === 0
                                  ? 'bg-[var(--color-rise-500)]/10 text-[var(--color-rise-500)] border-[var(--color-rise-500)]/20'
                                  : 'bg-gray-50 text-gray-600 border-gray-200'
                              }`}
                            >
                              {issue.category}
                            </span>
                          ))}
                          {(!row.top_issues || row.top_issues.length === 0) && (
                            <span className="text-xs text-[var(--color-muted)]">—</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}

                  {/* Totals row */}
                  <tr className="border-t-2 border-[var(--color-border)] bg-[var(--color-surface-alt)] font-semibold">
                    <td className="px-4 py-2.5 text-gray-900 text-xs">Total</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-xs">
                      {formatNumber(rows.reduce((s, r) => s + r.total_requests, 0))}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-xs">
                      {formatNumber(rows.reduce((s, r) => s + r.resolved_count, 0))}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {(() => {
                        const totalReq = rows.reduce((s, r) => s + r.total_requests, 0)
                        const totalRes = rows.reduce((s, r) => s + r.resolved_count, 0)
                        const rate = totalReq > 0 ? totalRes / totalReq : 0
                        return (
                          <span className="inline-block px-1.5 py-0.5 rounded text-xs font-semibold tabular-nums text-emerald-600 bg-emerald-50">
                            {(rate * 100).toFixed(1)}%
                          </span>
                        )
                      })()}
                    </td>
                    <td className="px-3 py-2.5" />
                    <td className="px-3 py-2.5" />
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Right: Volume bar chart */}
            <div className="w-[340px] flex-shrink-0 border-l border-[var(--color-border)] p-4">
              <h3 className="text-sm font-semibold text-gray-900 mb-1">Volume by District</h3>
              <p className="text-xs text-[var(--color-muted)] mb-3">Color intensity indicates resolution time</p>
              <div style={{ height: Math.max(280, rows.filter((r) => r.district > 0).length * 32) }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={rows.filter((r) => r.district > 0)}
                    layout="vertical"
                    margin={{ top: 0, right: 8, left: 0, bottom: 0 }}
                  >
                    <XAxis type="number" hide />
                    <YAxis
                      type="category"
                      dataKey="district"
                      tickFormatter={(v) => districtLabel(v)}
                      tick={{ fontSize: 11, fill: '#6b7280' }}
                      axisLine={false}
                      tickLine={false}
                      width={90}
                    />
                    <RechartsTooltip content={<CustomChartTooltip />} />
                    <Bar dataKey="total_requests" radius={[0, 4, 4, 0]} barSize={14}>
                      {rows.filter((r) => r.district > 0).map((row) => (
                        <Cell key={row.district} fill={barColor(row.median_resolution_hours, hoursThresholds)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-[var(--color-muted)]">
                <span>Resolution time:</span>
                {legend.map((l) => (
                  <span key={l.label} className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-sm" style={{ background: l.color }} />
                    {l.label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Neighborhood drill-down modal */}
          {expandedDistrict != null && (
            <NeighborhoodModal
              district={expandedDistrict}
              startDate={startDate}
              endDate={endDate}
              onClose={() => setExpandedDistrict(null)}
            />
          )}
        </>
      )}
    </section>
  )
}
