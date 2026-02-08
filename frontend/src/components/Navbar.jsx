export default function Navbar({ activeSection, onSectionChange }) {
  return (
    <div>
      {/* Main nav */}
      <nav className="bg-white border-b border-[var(--color-border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          {/* Left: Ascend Logo + app name */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <img src="/AscendLogo.avif" alt="Ascend" className="h-6" />
            </div>
            <div className="w-px h-5 bg-gray-400" />
            <span className="text-sm font-medium text-gray-900">Pulse</span>
          </div>

          {/* Right: Nav items with icons */}
          <div className="flex items-center gap-5">
            <button className="flex items-center gap-1.5 text-xs text-gray-600 hover:text-gray-900 transition-colors cursor-pointer">
              <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
                <rect x="1" y="1" width="5.5" height="5.5" rx="1" stroke="currentColor" strokeWidth="1.2" />
                <rect x="8.5" y="1" width="5.5" height="5.5" rx="1" stroke="currentColor" strokeWidth="1.2" />
                <rect x="1" y="8.5" width="5.5" height="5.5" rx="1" stroke="currentColor" strokeWidth="1.2" />
                <rect x="8.5" y="8.5" width="5.5" height="5.5" rx="1" stroke="currentColor" strokeWidth="1.2" />
              </svg>
              Dashboard
            </button>

            <div className="flex items-center gap-1.5 text-xs text-gray-600">
              <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
                <ellipse cx="7.5" cy="4" rx="5.5" ry="2.5" stroke="currentColor" strokeWidth="1.2" />
                <path d="M2 4v3.5c0 1.38 2.46 2.5 5.5 2.5s5.5-1.12 5.5-2.5V4" stroke="currentColor" strokeWidth="1.2" />
                <path d="M2 7.5V11c0 1.38 2.46 2.5 5.5 2.5s5.5-1.12 5.5-2.5V7.5" stroke="currentColor" strokeWidth="1.2" />
              </svg>
              BigQuery
              <span className="flex items-center gap-1 ml-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
              </span>
            </div>
          </div>
        </div>
      </nav>

      {/* Sub-nav tabs */}
      <div className="bg-white border-b border-[var(--color-border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center gap-0">
          {[
            { id: 'overview', label: 'Overview', icon: (
              <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
                <path d="M1 10l3-4 3 2.5 3-5 3 3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M1 13h12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
              </svg>
            )},
            { id: 'districts', label: 'Districts', icon: (
              <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
                <rect x="1" y="3" width="12" height="9" rx="1" stroke="currentColor" strokeWidth="1.3" />
                <path d="M5 3v9M9 3v9M1 7h12" stroke="currentColor" strokeWidth="1.3" />
              </svg>
            )},
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => onSectionChange(tab.id)}
              className={`flex items-center gap-1.5 px-5 py-3 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
                activeSection === tab.id
                  ? 'border-[var(--color-rise-500)] text-[var(--color-rise-500)]'
                  : 'border-transparent text-[var(--color-muted)] hover:text-gray-700'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
