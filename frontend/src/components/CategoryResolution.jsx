import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
} from 'recharts'
import { formatNumber, TooltipShell } from '../utils'

function categoryRateColor(rate) {
  if (rate >= 0.95) return '#10b981'
  if (rate >= 0.90) return '#f59e0b'
  if (rate >= 0.80) return '#f97316'
  return '#ef4444'
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <TooltipShell>
      <p className="font-semibold mb-1">{d.category}</p>
      <p className="opacity-70 text-xs">{formatNumber(d.total_requests)} requests</p>
      <p className="opacity-70 text-xs">{(d.resolution_rate * 100).toFixed(1)}% resolved</p>
      <p className="opacity-70 text-xs">
        {d.median_resolution_hours != null ? `${formatNumber(d.median_resolution_hours)}h median resolution` : ''}
      </p>
    </TooltipShell>
  )
}

export default function CategoryResolution({ data }) {
  if (!data || data.length === 0) return null

  // Sort by resolution rate ascending so worst performers are at top
  const sorted = [...data].sort((a, b) => a.resolution_rate - b.resolution_rate)

  // Compute overall average for reference line
  const totalReq = sorted.reduce((s, r) => s + r.total_requests, 0)
  const totalRes = sorted.reduce((s, r) => s + r.resolved_count, 0)
  const avgRate = totalReq > 0 ? totalRes / totalReq : 0

  // Convert to percentages for display
  const chartData = sorted.map((d) => ({
    ...d,
    rate_pct: +(d.resolution_rate * 100).toFixed(1),
  }))

  return (
    <section className="bg-white rounded-xl shadow-sm border border-[var(--color-border)] overflow-hidden">
      <div className="px-5 pt-5 pb-3 border-b border-[var(--color-border)]">
        <h2 className="text-lg font-semibold text-gray-900">Resolution Rate by Category</h2>
        <p className="text-sm text-[var(--color-muted)] mt-0.5">
          Which issue types does the city struggle to resolve? Categories with ≥100 requests.
        </p>
      </div>

      <div className="p-5">
        <div style={{ height: Math.max(300, chartData.length * 36) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 0, right: 20, left: 0, bottom: 0 }}
            >
              <XAxis
                type="number"
                domain={[0, 100]}
                tickFormatter={(v) => `${v}%`}
                tick={{ fontSize: 11, fill: '#9ca3af' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="category"
                tick={{ fontSize: 11, fill: '#4b5563' }}
                axisLine={false}
                tickLine={false}
                width={160}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(124, 92, 252, 0.06)' }} />
              <ReferenceLine
                x={+(avgRate * 100).toFixed(1)}
                stroke="#9ca3af"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                label={{
                  value: `Avg ${(avgRate * 100).toFixed(1)}%`,
                  position: 'top',
                  fill: '#9ca3af',
                  fontSize: 11,
                }}
              />
              <Bar dataKey="rate_pct" radius={[0, 4, 4, 0]} barSize={18}>
                {chartData.map((entry) => (
                  <Cell key={entry.category} fill={categoryRateColor(entry.resolution_rate)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 mt-3 text-xs text-[var(--color-muted)]">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: '#10b981' }} />
            ≥95%
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: '#f59e0b' }} />
            90–95%
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: '#f97316' }} />
            80–90%
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: '#ef4444' }} />
            &lt;80%
          </span>
          <span className="flex items-center gap-1 ml-2">
            <span className="w-4 border-t-2 border-dashed border-gray-400" />
            City average
          </span>
        </div>
      </div>
    </section>
  )
}
