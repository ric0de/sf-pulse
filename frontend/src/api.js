const BASE = '/api'

export async function fetchCategories() {
  const res = await fetch(`${BASE}/categories`)
  if (!res.ok) throw new Error('Failed to fetch categories')
  const json = await res.json()
  return json.categories
}

export async function fetchComplaints({ startDate, endDate, category, granularity }) {
  const params = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
    granularity,
  })
  if (category) params.set('category', category)
  const res = await fetch(`${BASE}/complaints?${params}`)
  if (!res.ok) throw new Error('Failed to fetch complaints')
  return res.json()
}

export async function fetchDistricts({ startDate, endDate }) {
  const params = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
  })
  const res = await fetch(`${BASE}/districts?${params}`)
  if (!res.ok) throw new Error('Failed to fetch districts')
  return res.json()
}

export async function fetchComposition({ startDate, endDate, granularity, topN = 5 }) {
  const params = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
    granularity,
    top_n: String(topN),
  })
  const res = await fetch(`${BASE}/composition?${params}`)
  if (!res.ok) throw new Error('Failed to fetch composition')
  return res.json()
}

export async function fetchSources({ startDate, endDate }) {
  const params = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
  })
  const res = await fetch(`${BASE}/sources?${params}`)
  if (!res.ok) throw new Error('Failed to fetch sources')
  return res.json()
}

export async function fetchNeighborhoods({ startDate, endDate, district }) {
  const params = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
    district: String(district),
  })
  const res = await fetch(`${BASE}/neighborhoods?${params}`)
  if (!res.ok) throw new Error('Failed to fetch neighborhoods')
  return res.json()
}

export async function fetchSourceCategories({ startDate, endDate, source }) {
  const params = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
    source,
  })
  const res = await fetch(`${BASE}/source_categories?${params}`)
  if (!res.ok) throw new Error('Failed to fetch source categories')
  return res.json()
}

export async function fetchSummary({ startDate, endDate }) {
  const params = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
  })
  const res = await fetch(`${BASE}/summary?${params}`)
  if (!res.ok) throw new Error('Failed to fetch summary')
  return res.json()
}
