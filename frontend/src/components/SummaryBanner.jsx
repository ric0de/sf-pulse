import { formatNumber } from '../utils'

export default function SummaryBanner({ complaintsData, districtsData, sourcesData, summaryData, startDate, endDate, activeSection }) {
  const total = complaintsData?.meta?.total
  const topSource = sourcesData?.data?.[0]
  const sourceTotal = sourcesData?.meta?.total

  // Prior period changes from summary endpoint
  const changes = summaryData?.changes || {}
  const periodDays = summaryData?.meta?.period_days

  // Resolution rate from summary endpoint (weighted, accurate)
  const resolutionRate = summaryData?.current?.resolution_rate != null
    ? `${(summaryData.current.resolution_rate * 100).toFixed(1)}%`
    : '—'

  const formatDate = (d) => {
    try {
      return new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    } catch { return d }
  }

  return (
    <div className="rounded-xl overflow-hidden">
      {/* Gradient banner */}
      <div className="bg-gradient-to-r from-[var(--color-rise-600)] to-[var(--color-rise-500)] px-6 py-4 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold">SF 311 Service Requests</h1>
            <p className="text-sm text-white/70 mt-0.5">
              {formatDate(startDate)} — {formatDate(endDate)}
            </p>
          </div>
        </div>
      </div>

      {/* Stat pills row; context-sensitive to active tab */}
      <div className="bg-white border border-t-0 border-[var(--color-border)] rounded-b-xl px-6 py-3 flex flex-wrap gap-6">
        <Stat
          label="Total Requests"
          value={total != null ? formatNumber(total) : '—'}
          change={changes.total_requests}
          periodDays={periodDays}
        />
        {activeSection === 'districts' && (
          <Stat
            label="Resolution Rate"
            value={resolutionRate}
            change={changes.resolution_rate}
            changeUnit="pp"
            periodDays={periodDays}
          />
        )}
        {activeSection === 'overview' && (
          <>
            <Stat
              label="Resolution Rate"
              value={resolutionRate}
              change={changes.resolution_rate}
              changeUnit="pp"
              periodDays={periodDays}
            />
            <Stat
              label="Top Channel"
              value={topSource ? `${topSource.source} (${sourceTotal ? ((topSource.count / sourceTotal) * 100).toFixed(0) : 0}%)` : '—'}
            />
          </>
        )}
      </div>
    </div>
  )
}

function Stat({ label, value, change, changeUnit = '%', periodDays }) {
  const hasChange = change != null && change !== 0

  let changeColor = 'text-[var(--color-muted)]'
  let arrow = ''
  let changeText = ''

  if (hasChange) {
    const isPositive = change > 0
    changeColor = isPositive ? 'text-emerald-600' : 'text-red-500'
    arrow = isPositive ? '↑' : '↓'

    if (changeUnit === 'pp') {
      changeText = `${arrow} ${Math.abs(change)}%`
    } else {
      changeText = `${arrow} ${Math.abs(change)}%`
    }
  }

  const periodLabel = periodDays
    ? periodDays >= 365
      ? Math.round(periodDays / 365) === 1
        ? 'vs. prior year'
        : `vs. prior ${Math.round(periodDays / 365)} years`
      : periodDays >= 28 ? `vs. prior ${Math.round(periodDays / 30)}mo`
      : `vs. prior ${periodDays}d`
    : ''

  return (
    <div>
      <p className="text-xs text-[var(--color-muted)] uppercase tracking-wider font-medium">{label}</p>
      <div className="flex items-baseline gap-2 mt-0.5">
        <p className="text-lg font-semibold text-gray-900 tabular-nums">{value}</p>
        {hasChange && (
          <span className={`text-xs font-medium tabular-nums ${changeColor}`} title={periodLabel}>
            {changeText}
          </span>
        )}
      </div>
    </div>
  )
}
