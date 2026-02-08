import { useState } from 'react'

export default function ExportModal({ isOpen, onClose, onExport, activeSection, startDate, endDate, complaintsData, districtsData }) {
  const [format, setFormat] = useState('csv')

  if (!isOpen) return null

  const isOverview = activeSection === 'overview'
  const rows = isOverview ? (complaintsData?.data || []) : (districtsData?.data || [])
  const columns = isOverview
    ? ['Period', 'Count']
    : ['District', 'Requests', 'Resolved', 'Resolution Rate', 'Median Resolution Hours', 'Distinguishing Category']

  const previewRows = isOverview
    ? rows.slice(0, 3).map((r) => [r.period?.split('T')[0], r.count?.toLocaleString()])
    : rows.slice(0, 3).map((r) => [
        `D${r.district}`,
        r.total_requests?.toLocaleString(),
        r.resolved_count?.toLocaleString(),
        `${(r.resolution_rate * 100).toFixed(1)}%`,
        r.median_resolution_hours != null ? `${r.median_resolution_hours}h` : '—',
        r.distinguishing_category || '—',
      ])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />

      {/* Modal */}
      <div className="relative bg-white rounded-xl shadow-2xl border border-[var(--color-border)] w-full max-w-lg mx-4 overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-[var(--color-border)]">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-gray-900">Export Data</h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                <path d="M5 5l8 8M13 5l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-4 space-y-4">
          {/* Summary */}
          <div className="grid grid-cols-3 gap-4">
            <InfoPill label="Source" value={isOverview ? 'Complaint Timeline' : 'District Scorecard'} />
            <InfoPill label="Date Range" value={`${startDate} → ${endDate}`} />
            <InfoPill label="Rows" value={String(rows.length)} />
          </div>

          {/* Columns */}
          <div>
            <p className="text-xs font-medium text-[var(--color-muted)] uppercase tracking-wider mb-2">Columns included</p>
            <div className="flex flex-wrap gap-1.5">
              {columns.map((col) => (
                <span key={col} className="px-2 py-0.5 bg-gray-100 text-xs text-gray-600 rounded">
                  {col}
                </span>
              ))}
            </div>
          </div>

          {/* Preview */}
          <div>
            <p className="text-xs font-medium text-[var(--color-muted)] uppercase tracking-wider mb-2">Preview (first 3 rows)</p>
            <div className="overflow-x-auto rounded-lg border border-[var(--color-border)]">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-gray-50">
                    {columns.map((col) => (
                      <th key={col} className="px-3 py-1.5 text-left font-medium text-[var(--color-muted)]">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((row, i) => (
                    <tr key={i} className="border-t border-[var(--color-border)]">
                      {row.map((cell, j) => (
                        <td key={j} className="px-3 py-1.5 text-gray-700 tabular-nums">{cell}</td>
                      ))}
                    </tr>
                  ))}
                  {rows.length > 3 && (
                    <tr className="border-t border-[var(--color-border)]">
                      <td colSpan={columns.length} className="px-3 py-1.5 text-center text-[var(--color-muted)] italic">
                        ...and {rows.length - 3} more rows
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Format picker */}
          <div>
            <p className="text-xs font-medium text-[var(--color-muted)] uppercase tracking-wider mb-2">Format</p>
            <div className="flex gap-2">
              {[
                { id: 'csv', label: 'CSV', desc: 'Comma-separated, opens in Excel/Sheets' },
                { id: 'json', label: 'JSON', desc: 'Structured data for programmatic use' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setFormat(opt.id)}
                  className={`flex-1 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                    format === opt.id
                      ? 'border-[var(--color-rise-500)] bg-[var(--color-rise-500)]/5'
                      : 'border-[var(--color-border)] hover:bg-gray-50'
                  }`}
                >
                  <span className={`text-sm font-medium ${format === opt.id ? 'text-[var(--color-rise-500)]' : 'text-gray-900'}`}>
                    .{opt.id}
                  </span>
                  <p className="text-xs text-[var(--color-muted)] mt-0.5">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[var(--color-border)] bg-gray-50/50 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={() => { onExport(format); onClose() }}
            className="px-4 py-2 text-sm font-medium bg-[var(--color-rise-500)] text-white rounded-lg hover:bg-[var(--color-rise-600)] transition-colors cursor-pointer"
          >
            Download .{format}
          </button>
        </div>
      </div>
    </div>
  )
}

function InfoPill({ label, value }) {
  return (
    <div className="flex-1 min-w-0">
      <p className="text-xs text-[var(--color-muted)] uppercase tracking-wider font-medium">{label}</p>
      <p className="text-sm text-gray-900 font-medium mt-0.5">{value}</p>
    </div>
  )
}
