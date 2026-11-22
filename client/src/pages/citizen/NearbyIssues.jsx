import { useState, useEffect } from 'react'
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import icon from 'leaflet/dist/images/marker-icon.png'
import iconShadow from 'leaflet/dist/images/marker-shadow.png'
import api from '../../utils/api'
import StatusBadge from '../../components/StatusBadge'
import CitizenNavbar from '../../components/CitizenNavbar'
import { getDeptColor } from '../../utils/deptColors'
import { useAuth } from '../../context/AuthContext'
import { motion, AnimatePresence } from 'framer-motion'
import {
  MapPin, List, Map, ThumbsUp, AlertTriangle, CheckCircle,
  SlidersHorizontal, Navigation, Loader2
} from 'lucide-react'

L.Icon.Default.mergeOptions({ iconUrl: icon, shadowUrl: iconShadow })

/* ── Custom coloured map markers ── */
function makePriorityIcon(color) {
  return L.divIcon({
    html: `<div style="width:20px;height:20px;border-radius:50%;background:${color};border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3)"><div style="position:absolute;inset:0;border-radius:50%;background:${color};opacity:0.4;animation:nearby-ping 1.8s cubic-bezier(0,0,0.2,1) infinite"></div></div>`,
    className: '',
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    popupAnchor: [0, -14],
  })
}

const HIGH_ICON = makePriorityIcon('#B84A39')
const MED_ICON  = makePriorityIcon('#F59E0B')
const LOW_ICON  = makePriorityIcon('#00875A')

function getPriorityIcon(score) {
  if (score >= 50) return HIGH_ICON
  if (score >= 25) return MED_ICON
  return LOW_ICON
}

function formatDistance(meters) {
  if (meters < 1000) return `${meters} m`
  return `${(meters / 1000).toFixed(1)} km`
}

const RADIUS_OPTIONS = [
  { value: 500,  label: '500 m' },
  { value: 1000, label: '1 km' },
  { value: 2000, label: '2 km' },
  { value: 5000, label: '5 km' },
]

const PRIORITY_DOT = (score) => {
  if (score >= 50) return { dot: 'bg-red-500', label: 'High', color: '#DC2626' }
  if (score >= 25) return { dot: 'bg-amber-400', label: 'Med', color: '#F59E0B' }
  return               { dot: 'bg-[#00875A]', label: 'Low', color: '#00875A' }
}

/* ── Nearby issue list card ── */
function IssueCard({ report, index, onUpvote, isUpvoted }) {
  const priority = PRIORITY_DOT(report.priorityScore || 0)
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 22, delay: index * 0.05 }}
      className="rounded-2xl p-4 relative overflow-hidden"
      style={{
        background: 'rgba(255,255,255,0.78)',
        backdropFilter: 'blur(22px) saturate(160%)',
        WebkitBackdropFilter: 'blur(22px) saturate(160%)',
        border: '1px solid rgba(255,255,255,0.95)',
        boxShadow: '0 4px 16px rgba(0,0,0,0.06), inset 0 1px 0 rgba(255,255,255,1)',
      }}
    >
      {/* Priority left accent */}
      <div className="absolute left-0 top-3 bottom-3 w-[3px] rounded-full" style={{ background: priority.color }} />

      <div className="pl-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] font-bold text-[#0B2545]">{report.ticketId}</span>
            <StatusBadge status={report.status} size="sm" />
            <span className="flex items-center gap-1 text-[10px] text-gray-400">
              <Navigation size={9} />
              {formatDistance(report.distanceMeters)} away
            </span>
          </div>
          <p className="font-display font-semibold text-[#0B2545] text-sm truncate">{report.category}</p>
          <p className="text-xs text-gray-500 line-clamp-1 leading-relaxed">{report.description}</p>
          <div className="flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${priority.dot}`} />
            <span className="text-[9px] text-gray-400 font-medium">{priority.label} priority</span>
          </div>
        </div>

        <button
          onClick={() => onUpvote(report.id)}
          disabled={isUpvoted}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all duration-200 hover:scale-105 active:scale-95 disabled:opacity-70 flex-shrink-0 self-start sm:self-auto"
          style={isUpvoted ? {
            background: 'rgba(0,135,90,0.1)', color: '#00875A', border: '1px solid rgba(0,135,90,0.2)',
          } : {
            background: 'rgba(230,81,0,0.08)', color: '#E65100', border: '1px solid rgba(230,81,0,0.2)',
          }}
        >
          {isUpvoted ? <CheckCircle size={12} /> : <ThumbsUp size={12} />}
          {report.upvoteCount}
        </button>
      </div>
    </motion.div>
  )
}

/* ── Radar CSS ── */
const RADAR_STYLE = `
  @keyframes nearby-ping { 0%{transform:scale(1);opacity:0.6} 100%{transform:scale(2.5);opacity:0} }
  .nb-radar-ring { animation: nearby-ping 1.8s cubic-bezier(0,0,0.2,1) infinite; }
  .nb-radar-ring2 { animation: nearby-ping 1.8s cubic-bezier(0,0,0.2,1) infinite 0.9s; }
`

function NearbyIssues() {
  const { user } = useAuth()
  const [position, setPosition] = useState(null)
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [view, setView] = useState('list')
  const [upvotedIds, setUpvotedIds] = useState(new Set())
  const [radius, setRadius] = useState(2000)

  const muniCentroid = user?.municipality?.centroid
  const fallbackCenter = muniCentroid ? [muniCentroid.lat, muniCentroid.lng] : [20.5937, 78.9629]
  const fallbackZoom = user?.municipality?.defaultZoom || 13

  useEffect(() => { getUserLocation() }, [])

  const getUserLocation = () => {
    if (!navigator.geolocation) {
      if (muniCentroid) {
        setPosition([muniCentroid.lat, muniCentroid.lng])
        fetchNearby(muniCentroid.lat, muniCentroid.lng, radius)
      } else {
        setError('Geolocation is not supported by your browser.')
        setLoading(false)
      }
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords
        setPosition([latitude, longitude])
        fetchNearby(latitude, longitude, radius)
      },
      () => {
        if (muniCentroid) {
          setPosition([muniCentroid.lat, muniCentroid.lng])
          fetchNearby(muniCentroid.lat, muniCentroid.lng, radius)
        } else {
          setError('Could not get your location. Please allow location access.')
          setLoading(false)
        }
      }
    )
  }

  const fetchNearby = async (lat, lng, r) => {
    try {
      setLoading(true)
      setError('')
      const response = await api.get(`/api/reports/nearby?lat=${lat}&lng=${lng}&radius=${r}`)
      setReports(response.data.reports || [])
    } catch {
      setError('Failed to fetch nearby reports')
    } finally {
      setLoading(false)
    }
  }

  const handleRadiusChange = (r) => {
    setRadius(r)
    if (position) fetchNearby(position[0], position[1], r)
  }

  const handleUpvote = async (reportId) => {
    if (upvotedIds.has(reportId)) return
    try {
      const response = await api.post(`/api/reports/${reportId}/upvote`)
      setUpvotedIds(prev => new Set([...prev, reportId]))
      setReports(prev => prev.map(r =>
        r.id === reportId ? { ...r, upvoteCount: response.data.report.upvotes } : r
      ))
    } catch { /* ignore */ }
  }

  const bgStyle = {
    background: '#FDFBF7',
    backgroundImage: 'radial-gradient(circle at 20% 20%, rgba(2,119,189,0.04) 0%, transparent 50%), radial-gradient(rgba(11,37,69,0.04) 1px, transparent 1px)',
    backgroundSize: 'auto, 28px 28px',
  }

  const glassCard = {
    background: 'rgba(255,255,255,0.80)',
    backdropFilter: 'blur(28px) saturate(160%)',
    WebkitBackdropFilter: 'blur(28px) saturate(160%)',
    border: '1px solid rgba(255,255,255,0.95)',
    boxShadow: '0 8px 32px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,1)',
  }

  if (loading && !reports.length) {
    return (
      <div style={bgStyle} className="min-h-screen">
        <style>{RADAR_STYLE}</style>
        <CitizenNavbar />
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="flex flex-col items-center gap-4">
            {/* Radar animation */}
            <div className="relative w-16 h-16 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-2 border-[#0277BD]/30 nb-radar-ring" />
              <div className="absolute inset-0 rounded-full border-2 border-[#0277BD]/20 nb-radar-ring2" />
              <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #0277BD 0%, #0288D1 100%)' }}>
                <MapPin size={14} className="text-white" />
              </div>
            </div>
            <div className="text-center">
              <p className="text-sm font-semibold text-[#0B2545]">Finding nearby issues…</p>
              <p className="text-xs text-gray-400 mt-0.5">ਨੇੜੇ ਦੀਆਂ ਸਮੱਸਿਆਵਾਂ ਖੋਜੀਆਂ ਜਾ ਰਹੀਆਂ ਹਨ</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={bgStyle} className="min-h-screen">
      <style>{RADAR_STYLE}</style>
      <CitizenNavbar />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }}>
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-widest uppercase text-[#0277BD] mb-1">ਨੇੜੇ ਦੀਆਂ ਸਮੱਸਿਆਵਾਂ</p>
              <h1 className="font-display text-3xl font-bold text-[#0B2545]">Nearby Issues</h1>
              <p className="text-sm text-gray-400 mt-1">
                {reports.length} open issue{reports.length !== 1 ? 's' : ''} within {formatDistance(radius)}
              </p>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* Radar indicator */}
              <div className="relative w-8 h-8 flex items-center justify-center mr-1">
                <div className="absolute inset-0 rounded-full border-2 border-[#0277BD]/25 nb-radar-ring" />
                <div className="w-4 h-4 rounded-full flex items-center justify-center" style={{ background: 'rgba(2,119,189,0.15)', border: '1px solid rgba(2,119,189,0.3)' }}>
                  <Navigation size={8} className="text-[#0277BD]" />
                </div>
              </div>

              {/* Radius pills */}
              <div className="flex items-center gap-1">
                {RADIUS_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => handleRadiusChange(opt.value)}
                    className="px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-200"
                    style={radius === opt.value ? {
                      background: 'linear-gradient(135deg, #0277BD 0%, #0288D1 100%)',
                      color: '#fff',
                      boxShadow: '0 2px 8px rgba(2,119,189,0.3)',
                    } : {
                      background: 'rgba(255,255,255,0.72)',
                      color: '#6B7280',
                      border: '1px solid rgba(0,0,0,0.07)',
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* View toggle */}
              <div className="flex rounded-xl overflow-hidden" style={{ border: '1px solid rgba(0,0,0,0.08)', background: 'rgba(255,255,255,0.72)' }}>
                <button
                  onClick={() => setView('list')}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-all"
                  style={view === 'list' ? { background: '#0B2545', color: '#fff' } : { color: '#6B7280' }}
                >
                  <List size={12} /><span className="hidden sm:inline">List</span> ({reports.length})
                </button>
                <button
                  onClick={() => setView('map')}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-all"
                  style={view === 'map' ? { background: '#0B2545', color: '#fff' } : { color: '#6B7280' }}
                >
                  <Map size={12} /><span className="hidden sm:inline">Map</span>
                </button>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm font-medium" style={{ background: 'rgba(220,38,38,0.08)', color: '#DC2626', border: '1px solid rgba(220,38,38,0.15)' }}>
            <AlertTriangle size={14} />{error}
          </div>
        )}

        {/* Loading spinner (refresh) */}
        {loading && reports.length > 0 && (
          <div className="flex items-center gap-2 text-sm text-gray-400">
            <Loader2 size={13} className="animate-spin" />Refreshing…
          </div>
        )}

        {/* LIST VIEW */}
        <AnimatePresence mode="wait">
          {view === 'list' && (
            <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-3">
              {reports.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                  className="rounded-3xl p-14 text-center"
                  style={glassCard}
                >
                  <div className="relative w-16 h-16 mx-auto mb-5 flex items-center justify-center">
                    <div className="absolute inset-0 rounded-full nb-radar-ring" style={{ border: '2px solid rgba(0,135,90,0.3)' }} />
                    <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: 'linear-gradient(135deg, rgba(0,135,90,0.1) 0%, rgba(0,135,90,0.06) 100%)', border: '1px solid rgba(0,135,90,0.2)' }}>
                      <CheckCircle size={18} className="text-[#00875A]" />
                    </div>
                  </div>
                  <h3 className="font-display font-bold text-[#0B2545] text-xl mb-2">No open issues nearby!</h3>
                  <p className="text-xs text-[#00875A] font-semibold mb-2">ਨੇੜੇ ਕੋਈ ਸਮੱਸਿਆ ਨਹੀਂ</p>
                  <p className="text-sm text-gray-500 max-w-sm mx-auto">Your area looks clean 🎉 — no civic issues found within {formatDistance(radius)}. Try a larger radius.</p>
                </motion.div>
              ) : (
                reports.map((report, i) => (
                  <IssueCard key={report.id} report={report} index={i} onUpvote={handleUpvote} isUpvoted={upvotedIds.has(report.id)} />
                ))
              )}
            </motion.div>
          )}

          {/* MAP VIEW */}
          {view === 'map' && (
            <motion.div key="map" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="rounded-3xl overflow-hidden" style={{ ...glassCard, padding: 0 }}>
              {/* Map legend */}
              <div className="flex items-center gap-4 px-5 py-3 border-b border-black/06">
                <SlidersHorizontal size={12} className="text-gray-400" />
                <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Priority</span>
                {[
                  { color: '#B84A39', label: 'High' },
                  { color: '#F59E0B', label: 'Med' },
                  { color: '#00875A', label: 'Low' },
                ].map(p => (
                  <div key={p.label} className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded-full" style={{ background: p.color }} />
                    <span className="text-[10px] text-gray-500 font-medium">{p.label}</span>
                  </div>
                ))}
                <span className="ml-auto text-[10px] text-gray-400">{reports.length} issue{reports.length !== 1 ? 's' : ''}</span>
              </div>

              <div style={{ height: '520px' }}>
                <MapContainer center={position || fallbackCenter} zoom={fallbackZoom} style={{ height: '100%', width: '100%' }}>
                  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="© OpenStreetMap" />

                  {/* Your location marker */}
                  {position && (
                    <Marker position={position} icon={L.divIcon({
                      html: `<div style="width:16px;height:16px;border-radius:50%;background:#0277BD;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3)"></div>`,
                      className: '', iconSize: [16, 16], iconAnchor: [8, 8],
                    })}>
                      <Popup>
                        <div className="text-sm font-semibold text-[#0B2545]">📍 Your Location</div>
                      </Popup>
                    </Marker>
                  )}

                  {/* Issue markers */}
                  {reports.map(report => (
                    <Marker
                      key={report.id}
                      position={[report.location.lat, report.location.lng]}
                      icon={getPriorityIcon(report.priorityScore)}
                    >
                      <Popup>
                        <div className="text-sm min-w-[200px] p-1">
                          <p className="font-bold text-[#0B2545] mb-0.5">{report.ticketId}</p>
                          <p className="text-gray-500 text-xs mb-1">{report.category}</p>
                          <p className="text-gray-700 text-xs line-clamp-2 mb-2">{report.description}</p>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-gray-400 flex items-center gap-1"><Navigation size={9} />{formatDistance(report.distanceMeters)}</span>
                            <button
                              onClick={() => handleUpvote(report.id)}
                              disabled={upvotedIds.has(report.id)}
                              className="text-xs font-semibold text-[#E65100] hover:underline disabled:text-gray-400 flex items-center gap-1"
                            >
                              <ThumbsUp size={10} /> {report.upvoteCount}
                            </button>
                          </div>
                        </div>
                      </Popup>
                    </Marker>
                  ))}
                </MapContainer>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </main>
    </div>
  )
}

export default NearbyIssues
