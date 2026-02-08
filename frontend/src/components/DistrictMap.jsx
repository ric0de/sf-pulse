import { useEffect, useRef, useState, useCallback } from 'react'
import { Spinner, DISTRICT_NAMES } from '../utils'

const COLOR_SCALE = ['#ddd5ff', '#bca4ff', '#9b7eff', '#7c5cfc', '#5b3de0', '#3b1f8e']
// Index 0 = lightest (lowest), index 5 = darkest (highest)

function getColor(value, min, max) {
  if (value == null || max === min) return '#d1d5db'
  const normalized = (value - min) / (max - min)
  const index = Math.min(Math.floor(normalized * COLOR_SCALE.length), COLOR_SCALE.length - 1)
  return COLOR_SCALE[index]
}

function getDistrictNum(properties) {
  // Handle different possible property names in the GeoJSON
  const raw = properties.sup_dist_num || properties.district || properties.DISTRICT || properties.sup_dist || properties.DIST_NUM
  return raw != null ? parseInt(raw) : null
}

function loadLeaflet() {
  return new Promise((resolve, reject) => {
    // Already loaded
    if (window.L) { resolve(window.L); return }

    // CSS
    if (!document.getElementById('leaflet-css')) {
      const css = document.createElement('link')
      css.id = 'leaflet-css'
      css.rel = 'stylesheet'
      css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'
      document.head.appendChild(css)
    }

    // JS; check if script tag already exists
    const existing = document.getElementById('leaflet-js')
    if (existing) {
      const check = setInterval(() => {
        if (window.L) { clearInterval(check); resolve(window.L) }
      }, 50)
      setTimeout(() => { clearInterval(check); reject(new Error('Leaflet load timeout')) }, 10000)
      return
    }

    const script = document.createElement('script')
    script.id = 'leaflet-js'
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
    script.onload = () => {
      // Small delay to ensure window.L is available
      const check = setInterval(() => {
        if (window.L) { clearInterval(check); resolve(window.L) }
      }, 50)
      setTimeout(() => { clearInterval(check); reject(new Error('Leaflet not on window')) }, 5000)
    }
    script.onerror = () => reject(new Error('Failed to load Leaflet script'))
    document.head.appendChild(script)
  })
}

export default function DistrictMap({ data, loading, onDistrictClick }) {
  const mapRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const layerRef = useRef(null)
  const [geojson, setGeojson] = useState(null)
  const [metric, setMetric] = useState('total_requests')
  const [L, setL] = useState(null)
  const [mapError, setMapError] = useState(null)

  // Load Leaflet
  useEffect(() => {
    loadLeaflet()
      .then(setL)
      .catch(() => setMapError('Failed to load map library'))
  }, [])

  // Load GeoJSON
  useEffect(() => {
    fetch('/sf-districts.geojson')
      .then((r) => {
        if (!r.ok) throw new Error('GeoJSON not found')
        return r.json()
      })
      .then(setGeojson)
      .catch((e) => {
        console.error('Failed to load district GeoJSON:', e)
        setMapError('District boundaries file not found. Place sf-districts.geojson in frontend/public/')
      })
  }, [])

  // Initialize map once Leaflet and the container are ready
  useEffect(() => {
    if (!L || !L.map || !mapRef.current || mapInstanceRef.current) return

    try {
      // Lock map to SF area
      const sfBounds = L.latLngBounds(
        L.latLng(37.70, -122.52),  // Southwest corner
        L.latLng(37.82, -122.35)   // Northeast corner
      )

      const map = L.map(mapRef.current, {
        center: [37.76, -122.44],
        zoom: 12,
        zoomControl: true,
        scrollWheelZoom: true,
        maxBounds: sfBounds.pad(0.1),  // 10% padding so it doesn't feel too tight
        maxBoundsViscosity: 1.0,       // hard lock so u can't drag outside
        minZoom: 11,
        maxZoom: 16,
      })

      L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OSM &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 19,
      }).addTo(map)

      mapInstanceRef.current = map
    } catch (e) {
      console.error('Map init error:', e)
      setMapError('Failed to initialize map')
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove()
        mapInstanceRef.current = null
      }
    }
  }, [L])

  // Stable click handler ref
  const clickHandlerRef = useRef(onDistrictClick)
  clickHandlerRef.current = onDistrictClick

  // Update district layer when data/geojson/metric changes
  useEffect(() => {
    if (!L || !L.geoJSON || !mapInstanceRef.current || !geojson || !data?.data?.length) return

    const map = mapInstanceRef.current
    const rows = data.data.filter((r) => r.district > 0)

    const lookup = {}
    rows.forEach((r) => { lookup[r.district] = r })

    const values = rows.map((r) => r[metric]).filter((v) => v != null)
    if (values.length === 0) return
    const min = Math.min(...values)
    const max = Math.max(...values)

    // Remove old layer
    if (layerRef.current) {
      map.removeLayer(layerRef.current)
      layerRef.current = null
    }

    try {
      const layer = L.geoJSON(geojson, {
        style: (feature) => {
          const dist = getDistrictNum(feature.properties)
          const row = dist != null ? lookup[dist] : null
          const value = row ? row[metric] : null

          let color
          if (metric === 'median_resolution_hours') {
            color = value != null ? getColor(max - value + min, min, max) : '#d1d5db'
          } else {
            color = getColor(value, min, max)
          }

          return {
            fillColor: color,
            fillOpacity: 0.65,
            weight: 2,
            color: '#fff',
            opacity: 1,
          }
        },
        onEachFeature: (feature, featureLayer) => {
          const dist = getDistrictNum(feature.properties)
          const row = dist != null ? lookup[dist] : null
          const name = DISTRICT_NAMES[dist] || `District ${dist}`

          let tooltipHtml = `<div style="font-size:13px;font-weight:600;margin-bottom:4px;">D${dist}: ${name}</div>`
          if (row) {
            tooltipHtml += `<div style="font-size:12px;color:#aaa;">
              ${row.total_requests?.toLocaleString()} requests<br/>
              ${(row.resolution_rate * 100).toFixed(1)}% resolved<br/>
              ${row.median_resolution_hours != null ? row.median_resolution_hours + 'h median resolution' : ''}
            </div>`
          }

          featureLayer.bindTooltip(tooltipHtml, {
            sticky: true,
            className: 'district-tooltip',
          })

          featureLayer.on('mouseover', () => {
            featureLayer.setStyle({ fillOpacity: 0.85, weight: 3 })
          })
          featureLayer.on('mouseout', () => {
            featureLayer.setStyle({ fillOpacity: 0.65, weight: 2 })
          })

          featureLayer.on('click', () => {
            if (clickHandlerRef.current && dist > 0) {
              clickHandlerRef.current(dist)
            }
          })
        },
      }).addTo(map)

      layerRef.current = layer
    } catch (e) {
      console.error('GeoJSON layer error:', e)
    }
  }, [L, geojson, data, metric])

  const metricLabels = {
    total_requests: 'Request Volume',
    resolution_rate: 'Resolution Rate',
    median_resolution_hours: 'Resolution Speed',
  }

  return (
    <section className="bg-white rounded-xl shadow-sm border border-[var(--color-border)] overflow-hidden">
      <div className="px-5 pt-5 pb-3 flex items-start justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">District Map</h2>
          <p className="text-sm text-[var(--color-muted)] mt-0.5">
            Click a district to drill into neighborhoods
          </p>
        </div>

        <div className="flex rounded-lg overflow-hidden border border-[var(--color-border)] flex-shrink-0">
          {Object.entries(metricLabels).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setMetric(key)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                metric === key
                  ? 'bg-[var(--color-rise-500)] text-white'
                  : 'bg-white text-[var(--color-muted)] hover:bg-gray-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative" style={{ height: 480 }}>
        {loading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/80">
            <Spinner />
          </div>
        )}
        {mapError ? (
          <div className="h-full flex items-center justify-center text-[var(--color-muted)] text-sm">
            {mapError}
          </div>
        ) : (
          <div ref={mapRef} className="w-full h-full" />
        )}
      </div>

      <div className="px-5 py-3 border-t border-[var(--color-border)] flex items-center gap-3 text-xs text-[var(--color-muted)]">
        <span>{metric === 'median_resolution_hours' ? 'Slower' : 'Lower'}</span>
        <div className="flex">
          {COLOR_SCALE.map((c) => (
            <span key={c} className="w-6 h-3" style={{ background: c }} />
          ))}
        </div>
        <span>{metric === 'median_resolution_hours' ? 'Faster' : 'Higher'}</span>
      </div>
    </section>
  )
}
