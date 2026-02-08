import { useState, useEffect, useCallback } from 'react'
import { fetchCategories, fetchComplaints, fetchDistricts, fetchComposition, fetchSources, fetchSummary } from './api'
import Navbar from './components/Navbar'
import FilterBar from './components/FilterBar'
import SummaryBanner from './components/SummaryBanner'
import ComplaintTimeline from './components/ComplaintTimeline'
import SourceBreakdown from './components/SourceBreakdown'
import DistrictScorecard from './components/DistrictScorecard'
import DistrictMap from './components/DistrictMap'
import ExportModal from './components/ExportModal'

import CategoryResolution from './components/CategoryResolution'

const DEFAULT_START = '2023-01-01'
const DEFAULT_END = '2026-01-01'

export default function App() {
  const [activeSection, setActiveSection] = useState('overview')

  // Filters
  const [startDate, setStartDate] = useState(DEFAULT_START)
  const [endDate, setEndDate] = useState(DEFAULT_END)
  const [category, setCategory] = useState('')
  const [granularity, setGranularity] = useState('week')

  // Data
  const [categories, setCategories] = useState([])
  const [complaintsData, setComplaintsData] = useState(null)
  const [districtsData, setDistrictsData] = useState(null)
  const [compositionData, setCompositionData] = useState(null)
  const [sourcesData, setSourcesData] = useState(null)
  const [summaryData, setSummaryData] = useState(null)

  // Loading / error
  const [loadingComplaints, setLoadingComplaints] = useState(false)
  const [loadingDistricts, setLoadingDistricts] = useState(false)
  const [loadingComposition, setLoadingComposition] = useState(false)
  const [loadingSources, setLoadingSources] = useState(false)
  const [error, setError] = useState(null)
  const [showExportModal, setShowExportModal] = useState(false)
  const [selectedDistrict, setSelectedDistrict] = useState(null)

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch((e) => console.error('Failed to load categories:', e))
  }, [])

  const loadComplaints = useCallback(async () => {
    setLoadingComplaints(true)
    setError(null)
    try {
      const result = await fetchComplaints({ startDate, endDate, category, granularity })
      setComplaintsData(result)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoadingComplaints(false)
    }
  }, [startDate, endDate, category, granularity])

  const loadDistricts = useCallback(async () => {
    setLoadingDistricts(true)
    try {
      const result = await fetchDistricts({ startDate, endDate })
      setDistrictsData(result)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoadingDistricts(false)
    }
  }, [startDate, endDate])

  const loadComposition = useCallback(async () => {
    setLoadingComposition(true)
    try {
      const result = await fetchComposition({ startDate, endDate, granularity })
      setCompositionData(result)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoadingComposition(false)
    }
  }, [startDate, endDate, granularity])

  const loadSources = useCallback(async () => {
    setLoadingSources(true)
    try {
      const result = await fetchSources({ startDate, endDate })
      setSourcesData(result)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoadingSources(false)
    }
  }, [startDate, endDate])

  const loadSummary = useCallback(async () => {
    try {
      const result = await fetchSummary({ startDate, endDate })
      setSummaryData(result)
    } catch (e) {
      console.error('Failed to load summary:', e)
    }
  }, [startDate, endDate])

  // Only fetch data relevant to the active section to speed up initial load/ avoid unnecessary calls when switching sections
  useEffect(() => { loadComplaints() }, [loadComplaints])
  useEffect(() => { loadSummary() }, [loadSummary])
  useEffect(() => {
    if (activeSection === 'overview') {
      loadComposition()
      loadSources()
    }
  }, [activeSection, loadComposition, loadSources])
  useEffect(() => {
    if (activeSection === 'districts') loadDistricts()
  }, [activeSection, loadDistricts])

  // CSV / JSON Export
  const handleExport = (format = 'csv') => {
    let content = ''
    let filename = ''
    let mimeType = ''

    if (activeSection === 'overview' && complaintsData?.data?.length) {
      const rows = complaintsData.data
      if (format === 'json') {
        content = JSON.stringify(rows, null, 2)
        filename = `sf311_timeline_${startDate}_${endDate}.json`
        mimeType = 'application/json'
      } else {
        content = 'Period,Count\n'
        content += rows.map((r) => `${r.period},${r.count}`).join('\n')
        filename = `sf311_timeline_${startDate}_${endDate}.csv`
        mimeType = 'text/csv;charset=utf-8;'
      }
    } else if (activeSection === 'districts' && districtsData?.data?.length) {
      const rows = districtsData.data
      if (format === 'json') {
        content = JSON.stringify(rows, null, 2)
        filename = `sf311_districts_${startDate}_${endDate}.json`
        mimeType = 'application/json'
      } else {
        content = 'District,Requests,Resolved,Resolution Rate,Median Resolution Hours,Distinguishing Category\n'
        content += rows.map((r) =>
          `${r.district},${r.total_requests},${r.resolved_count},${(r.resolution_rate * 100).toFixed(1)}%,${r.median_resolution_hours ?? ''},${r.distinguishing_category ?? ''}`
        ).join('\n')
        filename = `sf311_districts_${startDate}_${endDate}.csv`
        mimeType = 'text/csv;charset=utf-8;'
      }
    } else {
      return
    }

    const blob = new Blob([content], { type: mimeType })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="min-h-screen bg-[var(--color-surface-alt)]">
      <Navbar activeSection={activeSection} onSectionChange={setActiveSection} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* Summary banner */}
        <SummaryBanner
          complaintsData={complaintsData}
          districtsData={districtsData}
          sourcesData={sourcesData}
          summaryData={summaryData}
          startDate={startDate}
          endDate={endDate}
          activeSection={activeSection}
        />

        {/* Filters */}
        <FilterBar
          startDate={startDate}
          endDate={endDate}
          category={category}
          granularity={granularity}
          categories={categories}
          activeSection={activeSection}
          onStartDateChange={setStartDate}
          onEndDateChange={setEndDate}
          onCategoryChange={setCategory}
          onGranularityChange={setGranularity}
          onExport={() => setShowExportModal(true)}
        />

        {activeSection === 'overview' && (
          <>
            <ComplaintTimeline
              data={complaintsData}
              compositionData={compositionData}
              loading={loadingComplaints}
              loadingComposition={loadingComposition}
              granularity={granularity}
            />

            <SourceBreakdown
              data={sourcesData}
              loading={loadingSources}
              startDate={startDate}
              endDate={endDate}
            />

            <CategoryResolution
              data={summaryData?.category_rates}
            />
          </>
        )}

        {activeSection === 'districts' && (
          <>
            <DistrictMap
              data={districtsData}
              loading={loadingDistricts}
              onDistrictClick={(dist) => {
                setSelectedDistrict(dist)
              }}
            />

            <div id="district-scorecard">
              <DistrictScorecard
                data={districtsData}
                loading={loadingDistricts}
                startDate={startDate}
                endDate={endDate}
                selectedDistrict={selectedDistrict}
                onSelectedDistrictClear={() => setSelectedDistrict(null)}
              />
            </div>
          </>
        )}
      </main>

      <ExportModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        onExport={handleExport}
        activeSection={activeSection}
        startDate={startDate}
        endDate={endDate}
        complaintsData={complaintsData}
        districtsData={districtsData}
      />
    </div>
  )
}
