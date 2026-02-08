const GRANULARITY_OPTIONS = [
  { value: 'day', label: 'Daily' },
  { value: 'week', label: 'Weekly' },
  { value: 'month', label: 'Monthly' },
]

export default function FilterBar({
  startDate,
  endDate,
  category,
  granularity,
  categories,
  activeSection,
  onStartDateChange,
  onEndDateChange,
  onCategoryChange,
  onGranularityChange,
  onExport,
}) {
  const showCategoryFilter = activeSection === 'overview'
  const showGranularity = activeSection === 'overview'

  return (
    <div className="bg-white rounded-xl shadow-sm border border-[var(--color-border)] px-5 py-4">
      <div className="flex flex-wrap items-end gap-4">
        {/* Date Range */}
        <div className="flex items-end gap-2">
          <Field label="Start Date">
            <input
              type="date"
              value={startDate}
              onChange={(e) => onStartDateChange(e.target.value)}
              className="input-field"
            />
          </Field>
          <span className="pb-2 text-[var(--color-muted)] text-sm">→</span>
          <Field label="End Date">
            <input
              type="date"
              value={endDate}
              onChange={(e) => onEndDateChange(e.target.value)}
              className="input-field"
            />
          </Field>
        </div>

        {/* Category */}
        {showCategoryFilter && (
          <Field label="Category">
            <select
              value={category}
              onChange={(e) => onCategoryChange(e.target.value)}
              className="input-field min-w-[180px]"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </Field>
        )}

        {/* Granularity toggle */}
        {showGranularity && (
          <Field label="Group By">
            <div className="flex rounded-lg overflow-hidden border border-[var(--color-border)]">
              {GRANULARITY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => onGranularityChange(opt.value)}
                  className={`px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                    granularity === opt.value
                      ? 'bg-[var(--color-rise-500)] text-white'
                      : 'bg-white text-[var(--color-muted)] hover:bg-gray-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </Field>
        )}

        {/* Export button */}
        <div className="ml-auto">
          <Field label=" ">
            <button
              onClick={onExport}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium border border-[var(--color-border)] rounded-lg text-[var(--color-muted)] hover:bg-gray-50 hover:text-gray-700 transition-colors cursor-pointer"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M7 1v8M7 9L4 6m3 3l3-3M2 11h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Export CSV
            </button>
          </Field>
        </div>
      </div>
    </div>
  )
}

function Field({ label, children }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-[var(--color-muted)] uppercase tracking-wider">
        {label}
      </label>
      {children}
    </div>
  )
}
