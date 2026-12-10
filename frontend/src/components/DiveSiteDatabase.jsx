import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { getAllDives, getDiveSites, getDiveSite } from '../api/diveApi'
import { MapPin, Calendar, Activity, Search, TrendingUp, Droplets, RefreshCw, X, ChevronRight } from 'lucide-react'
import "./DiveSiteDatabase.css"
import { useToast } from "../context/ToastContext"
import EmptyState from "../components/EmptyState"
import ErrorState from "../components/ErrorState"

function gasLabel(gas) {
  if (!gas) return "—"
  const labels = {
    AIR: "Air",
    EANX32: "Nitrox 32%",
    EANX36: "Nitrox 36%",
    EANX40: "Nitrox 40%",
    ENRICHED: "Enriched air",
    TRIMIX: "Trimix",
    REBREATHER: "Rebreather",
  }
  return labels[gas] || gas
}

export default function DiveSiteDatabase() {
  const navigate = useNavigate()
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()

  const isMetric = JSON.parse(localStorage.getItem('useMetric') ?? 'true')
  const [sites, setSites] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedSite, setSelectedSite] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        // Also touch the dive list so the backend has a chance to backfill
        // legacy location text before the aggregation is displayed.
        await getAllDives()
        const res = await getDiveSites()
        if (!cancelled) setSites(res)
      } catch (err) {
        console.error('Failed to load dive sites:', err)
        if (!cancelled) setError(err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  const loadSiteDetail = useCallback(async (id) => {
    try {
      const detail = await getDiveSite(id)
      setSelectedSite(detail)
    } catch (err) {
      console.error('Failed to load site history:', err)
    } finally {
      setDetailLoading(false)
    }
  }, [])

  // Deep links from the map ("/sites?site=12") open the aggregated history.
  useEffect(() => {
    const param = searchParams.get('site')
    const id = Number(param)
    if (!param || !Number.isFinite(id)) return
    if (selectedSite?.id === id) return
    let cancelled = false
    async function fetchDetail() {
      try {
        const detail = await getDiveSite(id)
        if (!cancelled) setSelectedSite(detail)
      } catch (err) {
        console.error('Failed to load site history:', err)
      }
    }
    fetchDetail()
    return () => { cancelled = true }
  }, [searchParams, selectedSite?.id])

  async function refreshSites() {
    setLoading(true)
    setError(null)
    try {
      const res = await getDiveSites()
      setSites(res)
      toast.success('Sites refreshed from your dive logs')
    } catch (err) {
      console.error('Failed to refresh dive sites:', err)
      setError(err)
      toast.error('Could not refresh dive sites')
    } finally {
      setLoading(false)
    }
  }

  function openSite(site) {
    setSelectedSite(site)
    setDetailLoading(true)
    void loadSiteDetail(site.id)
    const next = new URLSearchParams(searchParams)
    next.set('site', String(site.id))
    setSearchParams(next, { replace: true })
  }

  function closeSite() {
    setSelectedSite(null)
    if (searchParams.has('site')) {
      const next = new URLSearchParams(searchParams)
      next.delete('site')
      setSearchParams(next, { replace: true })
    }
  }

  const displayDepth = (meters) => {
    if (meters === null || meters === undefined || isNaN(meters)) return '—'
    return isMetric ? `${meters} m` : `${Math.round(meters * 3.28084)} ft`
  }

  const displayTemp = (celsius) => {
    if (celsius === null || celsius === undefined || isNaN(celsius)) return '—'
    return isMetric ? `${celsius}°C` : `${Math.round(celsius * 9 / 5 + 32)}°F`
  }

  const filteredSites = sites.filter((site) =>
    `${site.name || ''} ${site.region || ''}`.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const totalDives = sites.reduce((sum, site) => sum + (site.diveCount || 0), 0)
  const deepestSite = sites.reduce((deepest, site) => {
    if (site.avgDepthMeters == null) return deepest
    return !deepest || site.avgDepthMeters > deepest.avgDepthMeters ? site : deepest
  }, null)

  return (
    <div className="dive-sites-page">
      <button className="btn btn--ghost" onClick={() => navigate('/')}>
        ← Back to Dashboard
      </button>

      <div className="dive-sites-container">
        <div className="sites-header">
          <div>
            <h3><MapPin size={24} /> Dive Sites</h3>
            <p>Aggregated history for every location in your logbook</p>
          </div>
          <div className="header-buttons">
            <button className="import-btn" onClick={refreshSites} disabled={loading}>
              <RefreshCw size={16} className={loading ? 'spinning' : ''} />
              {loading ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
        </div>

        <div className="search-bar">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search by site name or region..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="sites-stats">
          <div className="stat-badge">
            <span className="stat-value">{sites.length}</span>
            <span className="stat-label">Total Sites</span>
          </div>
          <div className="stat-badge">
            <span className="stat-value">{totalDives}</span>
            <span className="stat-label">Total Dives</span>
          </div>
          <div className="stat-badge">
            <span className="stat-value">{deepestSite ? displayDepth(deepestSite.avgDepthMeters) : '—'}</span>
            <span className="stat-label">Deepest Avg</span>
          </div>
        </div>

        {loading && sites.length === 0 ? (
          <div className="empty-sites-state">
            <RefreshCw size={40} strokeWidth={1} className="spinning" />
            <p>Building site history from your dives…</p>
          </div>
        ) : error ? (
          <ErrorState
            title="Couldn't load dive sites"
            body="Check your connection and try again."
            onRetry={refreshSites}
          />
        ) : sites.length === 0 ? (
          <EmptyState
            icon={MapPin}
            title="No dive sites yet"
            body="Log a dive with a location and Tauche will build a site record and history automatically."
          />
        ) : filteredSites.length === 0 ? (
          <div className="empty-sites-state">
            <Search size={48} strokeWidth={1} />
            <p>No matching dive sites found</p>
            <small>Try a different search term</small>
          </div>
        ) : (
          <div className="sites-grid">
            {filteredSites.map((site) => (
              <div key={site.id} className="site-card" onClick={() => openSite(site)}>
                <div className="site-card-header">
                  <h4>{site.name}</h4>
                  <MapPin size={16} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                </div>

                <p className="site-location">{site.region || 'Unknown location'}</p>

                <div className="site-stats">
                  <div className="site-stat">
                    <Activity size={12} />
                    <span>{site.diveCount || 0} dives</span>
                  </div>
                  <div className="site-stat">
                    <TrendingUp size={12} />
                    <span>{displayDepth(site.avgDepthMeters)} avg</span>
                  </div>
                  <div className="site-stat">
                    <Calendar size={12} />
                    <span>{site.lastDiveDate || '—'}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedSite && (
        <div className="site-modal-overlay" onClick={closeSite}>
          <div className="site-modal" onClick={(e) => e.stopPropagation()}>
            <button className="site-modal-close" onClick={closeSite} aria-label="Close">
              <X size={18} />
            </button>

            <div className="site-modal-header">
              <h2>{selectedSite.name}</h2>
              <p className="modal-subtitle">{selectedSite.region || 'Unknown location'}</p>
              <div className="site-modal-stats">
                <div className="modal-stat">
                  <span className="modal-stat-value">{selectedSite.diveCount || 0}</span>
                  <span className="modal-stat-label">Dives</span>
                </div>
                <div className="modal-stat">
                  <span className="modal-stat-value">{displayDepth(selectedSite.avgDepthMeters)}</span>
                  <span className="modal-stat-label">Avg Depth</span>
                </div>
                <div className="modal-stat">
                  <span className="modal-stat-value">{displayDepth(selectedSite.maxDepthMeters)}</span>
                  <span className="modal-stat-label">Max Depth</span>
                </div>
                <div className="modal-stat">
                  <span className="modal-stat-value">{displayTemp(selectedSite.avgTempCelsius)}</span>
                  <span className="modal-stat-label">Avg Temp</span>
                </div>
              </div>
            </div>

            <div className="site-modal-body">
              {detailLoading && <p className="site-loading-note">Loading dive history…</p>}

              {selectedSite.byMonth?.length > 0 && (
                <div className="site-info-section">
                  <h4><Calendar size={14} /> Monthly history</h4>
                  <div className="site-month-list">
                    {selectedSite.byMonth.map((month) => (
                      <div key={month.month} className="site-month-row">
                        <span className="site-month-label">{month.month}</span>
                        <span>{month.diveCount} dives</span>
                        <span>{displayDepth(month.avgDepthMeters)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="site-info-section">
                <h4><Activity size={14} /> Dive history</h4>
                {selectedSite.dives?.length > 0 ? (
                  <div className="site-dive-list">
                    {selectedSite.dives.map((dive) => (
                      <button
                        key={dive.id}
                        type="button"
                        className="site-dive-row"
                        onClick={() => navigate(`/dives/${dive.id}`)}
                      >
                        <span className="site-dive-date">{dive.date}</span>
                        <span className="site-dive-title">{dive.title || 'Untitled dive'}</span>
                        <span className="site-dive-meta">
                          {displayDepth(dive.depthMeters)} · {dive.durationMinutes} min · {gasLabel(dive.gas)}
                        </span>
                        <ChevronRight size={14} />
                      </button>
                    ))}
                  </div>
                ) : (
                  !detailLoading && <p>No dives recorded at this site.</p>
                )}
              </div>

              {selectedSite.avgTempCelsius != null && (
                <div className="site-info-section">
                  <h4><Droplets size={14} /> Conditions</h4>
                  <p>
                    Average water temperature {displayTemp(selectedSite.avgTempCelsius)} across{' '}
                    {selectedSite.diveCount} logged {selectedSite.diveCount === 1 ? 'dive' : 'dives'}.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
