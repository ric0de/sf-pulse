// Shared Utilities
// DRY: these were duplicated across 5+ components

// Formatting 

export function formatNumber(n) {
  if (n == null) return '—'
  return n.toLocaleString()
}

export function formatCompact(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return n.toLocaleString()
}

// Resolution Rate Colors

export function computeThresholds(values) {
  const valid = values.filter((v) => v != null && v > 0)
  if (valid.length === 0) return { low: 0.9, high: 0.95 }
  const min = Math.min(...valid)
  const max = Math.max(...valid)
  const range = max - min
  return {
    low: min + range * 0.33,
    high: min + range * 0.67,
  }
}

export function rateColor(rate, t) {
  if (rate >= t.high) return 'text-emerald-600'
  if (rate >= t.low) return 'text-amber-600'
  return 'text-red-500'
}

export function rateBg(rate, t) {
  if (rate >= t.high) return 'bg-emerald-50'
  if (rate >= t.low) return 'bg-amber-50'
  return 'bg-red-50'
}

// District Names

export const DISTRICT_NAMES = {
  0: 'Unassigned',
  1: 'Northwest',
  2: 'West',
  3: 'Southwest',
  4: 'Central SW',
  5: 'Central',
  6: 'Central North',
  7: 'South Central',
  8: 'East Central',
  9: 'Southeast',
  10: 'Northeast',
  11: 'South',
}

export function districtLabel(d) {
  return DISTRICT_NAMES[d] || `District ${d}`
}

// Components

export function Spinner() {
  return (
    <div className="flex items-center gap-2 text-[var(--color-muted)] text-sm">
      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
      </svg>
      Loading…
    </div>
  )
}

export function TooltipShell({ children }) {
  return (
    <div className="bg-[var(--color-navy-950)] text-white text-sm px-3 py-2 rounded-lg shadow-lg">
      {children}
    </div>
  )
}
