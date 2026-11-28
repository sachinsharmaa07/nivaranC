import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { MapContainer, TileLayer, Marker } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import icon from 'leaflet/dist/images/marker-icon.png'
import iconShadow from 'leaflet/dist/images/marker-shadow.png'
import {
  ArrowLeft, Navigation, Camera, CheckCircle2,
  Clock, ShieldAlert, AlertCircle, MessageSquare,
  Send, Users, Eye, Sparkles, ChevronRight,
  MapPin, Check, Upload, Flame, FileText, X
} from 'lucide-react'
import api from '../../utils/api'
import StatusBadge from '../../components/StatusBadge'
import StaffNavbar from '../../components/StaffNavbar'
import { getDeptColor } from '../../utils/deptColors'
import { extractExifGps } from '../../utils/exifGps'

L.Icon.Default.mergeOptions({ iconUrl: icon, shadowUrl: iconShadow })

function roleBadgeClass(role) {
  if (role === 'staff') return 'bg-blue-50 text-[#0284C7] border border-blue-200'
  if (role === 'admin') return 'bg-purple-50 text-purple-700 border border-purple-200'
  return 'bg-gray-100 text-gray-700 border border-gray-200'
}

// ── Haversine distance (metres) between two lat/lng points ───────
function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000
  const toRad = d => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// ── Interactive Glassmorphic Resolution Form ───────────────────
function ResolveForm({ reportId, reportLocation, onSuccess, onCancel }) {
  const [note, setNote] = useState('')
  const [photo, setPhoto] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(null)
  const [photoGps, setPhotoGps] = useState(null)
  const [gpsDistance, setGpsDistance] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handlePhoto = async (e) => {
    const file = e.target.files[0]
    if (!file) return

    setError('')
    setGpsDistance(null)
    const gps = await extractExifGps(file, { maxAgeHours: 12 })
    if (!gps || gps.error) {
      setPhoto(null)
      setPhotoPreview(null)
      setPhotoGps(null)
      e.target.value = ''
      setError(
        gps?.error === 'EXIF_TOO_OLD'
          ? 'This photo is older than 12 hours. Upload a fresh geo-tagged photo taken at the site.'
          : gps?.error === 'EXIF_FUTURE'
          ? 'This photo has an invalid future timestamp. Please use your device camera now.'
          : 'This image has no GPS data. Please upload a geo-tagged JPEG taken with location services enabled.'
      )
      return
    }

    // 75-metre proximity check against reported location
    if (reportLocation?.lat != null && reportLocation?.lng != null) {
      const dist = haversineMeters(gps.lat, gps.lng, reportLocation.lat, reportLocation.lng)
      if (dist > 75) {
        setPhoto(null)
        setPhotoPreview(null)
        setPhotoGps(null)
        e.target.value = ''
        setError(
          `Photo taken ${Math.round(dist)} m from the reported location. Must be within 75 m of the site.`
        )
        return
      }
      setGpsDistance(dist)
    }

    setPhoto(file)
    setPhotoPreview(URL.createObjectURL(file))
    setPhotoGps(gps)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!photo || !photoGps) {
      setError('A geo-tagged after-repair photo is mandatory before closing.')
      return
    }
    if (!note.trim()) {
      setError('Please provide a brief operational summary of the work executed.')
      return
    }

    const formData = new FormData()
    formData.append('status', 'resolved')
    formData.append('resolutionNote', note.trim())
    formData.append('resolutionPhoto', photo)
    formData.append('resolutionLat', photoGps.lat)
    formData.append('resolutionLng', photoGps.lng)

    setSubmitting(true)
    setError('')
    try {
      await api.patch(`/api/reports/${reportId}/status`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      onSuccess()
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit resolution. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="rounded-3xl p-5 sm:p-6 overflow-hidden relative"
      style={{
        background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.95) 0%, rgba(240, 253, 244, 0.9) 100%)',
        backdropFilter: 'blur(30px) saturate(190%)',
        border: '1.5px solid rgba(0, 135, 90, 0.3)',
        boxShadow: '0 20px 50px rgba(0, 135, 90, 0.1)',
      }}
    >
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-green-100">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#00875A]/10 text-[#00875A] flex items-center justify-center font-bold">
            ✓
          </div>
          <div>
            <h3 className="font-display font-black text-base text-[#0B2545]">
              Verify & Resolve Grievance
            </h3>
            <p className="text-[10px] text-gray-500 font-medium">
              Submit proof of completion for municipal audit
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="text-xs text-gray-400 hover:text-gray-600 font-bold px-2 py-1"
        >
          Cancel
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Photo Upload Zone */}
        <div>
          <label className="text-[11px] font-black uppercase tracking-wider text-[#0B2545]/70 block mb-1.5">
            After-Work Proof Photo <span className="text-red-500">*</span>
          </label>

          {/* GPS & Timestamp Verification Badges */}
          {photoGps && (
            <div className="flex flex-wrap gap-2 mt-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-green-50 text-green-700 border border-green-200">
                <CheckCircle2 size={12} />
                {gpsDistance !== null
                  ? `GPS: ${Math.round(gpsDistance)} m from site`
                  : 'GPS: location captured'}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-green-50 text-green-700 border border-green-200">
                <Clock size={12} />
                {`Photo taken ${new Date(photoGps.timestamp).toLocaleString()} · within 12 h ✓`}
              </span>
            </div>
          )}

          <label
            htmlFor="resolve-photo-input"
            className="flex flex-col items-center justify-center border-2 border-dashed rounded-2xl p-4 cursor-pointer transition-all hover:bg-green-50/50"
            style={{
              borderColor: photoPreview ? '#00875A' : 'rgba(0, 135, 90, 0.3)',
              background: photoPreview ? 'rgba(0, 135, 90, 0.02)' : 'rgba(255, 255, 255, 0.8)',
            }}
          >
            {photoPreview ? (
              <div className="relative w-full text-center">
                <img
                  src={photoPreview}
                  alt="Resolution Preview"
                  className="h-44 w-full object-cover rounded-xl shadow-md"
                />
                <span className="inline-block mt-2 text-[11px] font-bold text-[#00875A] underline">
                  Tap to change photo
                </span>
              </div>
            ) : (
              <div className="text-center py-4">
                <div className="w-12 h-12 rounded-2xl bg-green-50 flex items-center justify-center text-[#00875A] mx-auto mb-2 shadow-sm border border-green-100">
                  <Camera size={22} />
                </div>
                <p className="text-xs font-bold text-[#0B2545]">
                  Capture or Upload Site After-Photo
                </p>
                <p className="text-[10px] text-gray-400 mt-0.5">
                  Mandatory proof of physical repair completion
                </p>
              </div>
            )}
            <input
              id="resolve-photo-input"
              type="file"
              accept="image/jpeg,image/jpg,image/png"
              capture="environment"
              onChange={handlePhoto}
              className="sr-only"
            />
          </label>
        </div>

        {/* Resolution Operational Note */}
        <div>
          <label className="text-[11px] font-black uppercase tracking-wider text-[#0B2545]/70 block mb-1.5">
            Resolution Brief / Notes <span className="text-red-500">*</span>
          </label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Details of repair executed, materials used, crew members involved…"
            rows={3}
            className="w-full px-4 py-3 rounded-2xl text-xs font-medium text-[#0B2545] border transition-all focus:outline-none focus:ring-2 focus:ring-[#00875A]/30 resize-none"
            style={{
              background: 'rgba(255, 255, 255, 0.95)',
              borderColor: 'rgba(0, 135, 90, 0.25)',
            }}
          />
        </div>

        {/* Error message */}
        {error && (
          <div className="p-3 rounded-xl text-xs text-red-600 bg-red-50 border border-red-200 flex items-center gap-2">
            <AlertCircle size={14} className="flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Action Button */}
        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 rounded-2xl font-black text-sm text-white flex items-center justify-center gap-2 transition-all hover:scale-[1.01] active:scale-[0.98] disabled:opacity-60 cursor-pointer shadow-lg"
          style={{
            background: 'linear-gradient(135deg, #00875A 0%, #006644 100%)',
            boxShadow: '0 8px 25px rgba(0, 135, 90, 0.35)',
          }}
        >
          {submitting ? (
            <>
              <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Uploading Evidence & Closing Ticket…</span>
            </>
          ) : (
            <>
              <CheckCircle2 size={16} />
              <span>Publish Resolution & Complete Job</span>
            </>
          )}
        </button>
      </form>
    </motion.div>
  )
}

// ── Main Mobile-First Ticket Detail Screen ─────────────────────
export default function StaffTicketDetail() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [showResolveForm, setShowResolveForm] = useState(false)
  const [statusUpdating, setStatusUpdating] = useState(false)

  // Comments state
  const [commentText, setCommentText] = useState('')
  const [commentSubmitting, setCommentSubmitting] = useState(false)
  const [lightboxImage, setLightboxImage] = useState(null)
  const [commentError, setCommentError] = useState('')

  useEffect(() => {
    fetchReport()
  }, [id])

  const fetchReport = async () => {
    try {
      setLoading(true)
      const res = await api.get(`/api/reports/${id}`)
      setReport(res.data.report)
    } catch {
      setError('Unable to fetch ticket details from the municipal server.')
    } finally {
      setLoading(false)
    }
  }

  // Forward transition handler (reported -> acknowledged -> in_progress)
  const handleTransitionStatus = async (nextStatus) => {
    setStatusUpdating(true)
    setActionError('')
    try {
      const fd = new FormData()
      fd.append('status', nextStatus)
      await api.patch(`/api/reports/${id}/status`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      await fetchReport()
    } catch (err) {
      setActionError(err.response?.data?.message || `Failed to transition status to ${nextStatus}.`)
    } finally {
      setStatusUpdating(false)
    }
  }

  const handleAddComment = async (e) => {
    e.preventDefault()
    if (!commentText.trim()) return
    setCommentSubmitting(true)
    setCommentError('')
    try {
      const res = await api.post(`/api/reports/${id}/comments`, { text: commentText.trim() })
      setReport((prev) => ({ ...prev, comments: [...(prev.comments || []), res.data.comment] }))
      setCommentText('')
    } catch (err) {
      setCommentError(err.response?.data?.message || 'Failed to submit operational note.')
    } finally {
      setCommentSubmitting(false)
    }
  }

  const mapsUrl = report?.location
    ? `https://www.google.com/maps/dir/?api=1&destination=${report.location.lat},${report.location.lng}`
    : '#'

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col font-body bg-[#F0F4F8]">
        <StaffNavbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-4 border-[#0284C7] border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-bold text-gray-500">Syncing Ticket Telemetry…</p>
          </div>
        </div>
      </div>
    )
  }

  if (error || !report) {
    return (
      <div className="min-h-screen flex flex-col font-body bg-[#F0F4F8]">
        <StaffNavbar />
        <div className="max-w-xl mx-auto px-4 py-8 text-center space-y-4">
          <div className="p-4 rounded-2xl bg-red-50 text-red-600 text-xs border border-red-200">
            {error || 'Ticket not found or access restricted.'}
          </div>
          <button
            onClick={() => navigate('/staff')}
            className="text-xs font-bold text-[#0284C7] hover:underline"
          >
            ← Return to Operations Queue
          </button>
        </div>
      </div>
    )
  }

  const deptColor = getDeptColor(report.department?.name || report.category?.department?.name)
  const isResolved = report.status === 'resolved'
  const isAcknowledged = report.status === 'acknowledged'
  const isInProgress = report.status === 'in_progress'
  const isReported = report.status === 'reported'

  return (
    <div
      className="min-h-screen flex flex-col font-body selection:bg-[#0284C7] selection:text-white pb-16"
      style={{
        background: '#F0F4F8',
        backgroundImage: `
          radial-gradient(ellipse 70% 50% at 15% -10%, rgba(2, 132, 199, 0.07) 0%, transparent 60%),
          radial-gradient(circle at 1px 1px, rgba(11, 37, 69, 0.035) 1px, transparent 0)
        `,
        backgroundSize: 'auto, 24px 24px',
      }}
    >
      <StaffNavbar />

      {/* Main Content Area */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 py-4 space-y-4">
        
        {/* Breadcrumb Navigation Bar */}
        <div className="flex items-center justify-between gap-2 pb-1">
          <button
            onClick={() => navigate('/staff')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/80 hover:bg-white text-xs font-bold text-gray-700 hover:text-[#0284C7] border border-gray-200 shadow-sm transition active:scale-95"
          >
            <ArrowLeft size={14} />
            <span>Field Queue</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-black text-[#0284C7] bg-white px-2.5 py-1 rounded-xl border border-sky-200 shadow-sm">
              {report.ticketId}
            </span>
            <StatusBadge status={report.status} size="sm" />
          </div>
        </div>
        
        {/* Urgent Action Callout if Assigned */}
        {actionError && (
          <div className="p-3.5 rounded-2xl text-xs bg-red-50 border border-red-200 text-red-700 flex items-center gap-2">
            <AlertCircle size={15} className="flex-shrink-0" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Top Ticket Hero Glass Card */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl p-5 relative overflow-hidden"
          style={{
            background: 'rgba(255, 255, 255, 0.92)',
            backdropFilter: 'blur(30px) saturate(180%)',
            WebkitBackdropFilter: 'blur(30px) saturate(180%)',
            border: '1px solid rgba(255, 255, 255, 0.95)',
            boxShadow: '0 15px 40px rgba(2, 132, 199, 0.06), inset 0 1px 0 rgba(255, 255, 255, 1)',
          }}
        >
          {/* Department Ribbon Tag */}
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ background: deptColor.dot }} />
              <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: deptColor.text }}>
                {report.department?.name || 'Department Service'}
              </span>
            </div>

            <span className="text-[10px] font-mono font-semibold text-gray-400">
              Priority: {report.priorityScore || 0}
            </span>
          </div>

          <h2 className="font-display font-black text-xl text-[#0B2545] leading-snug">
            {report.category?.name || 'Civic Grievance'}
          </h2>

          <p className="text-xs text-gray-600 mt-2 leading-relaxed whitespace-pre-line">
            {report.description}
          </p>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-gray-100 text-center">
            <div className="p-2 rounded-xl bg-gray-50/70">
              <p className="text-[9px] uppercase font-bold text-gray-400">Filed By</p>
              <p className="text-xs font-black text-[#0B2545] mt-0.5 truncate">
                {report.reporter?.name || 'Citizen'}
              </p>
            </div>
            <div className="p-2 rounded-xl bg-gray-50/70">
              <p className="text-[9px] uppercase font-bold text-gray-400">Impact Backing</p>
              <p className="text-xs font-black text-[#0284C7] mt-0.5 font-mono">
                {report.reportCount || 1} Citizen(s)
              </p>
            </div>
            <div className="p-2 rounded-xl bg-gray-50/70">
              <p className="text-[9px] uppercase font-bold text-gray-400">Elapsed Time</p>
              <p className="text-xs font-black text-gray-600 mt-0.5 font-mono">
                {Math.floor((Date.now() - new Date(report.createdAt)) / (1000 * 60 * 60))}h
              </p>
            </div>
          </div>
        </motion.div>

        {/* Location & Tactical Navigation Map */}
        <div
          className="rounded-3xl overflow-hidden"
          style={{
            background: 'rgba(255, 255, 255, 0.92)',
            backdropFilter: 'blur(30px)',
            border: '1px solid rgba(255, 255, 255, 0.95)',
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.03)',
          }}
        >
          <div className="p-4 flex items-center justify-between border-b border-gray-100">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#0284C7]/10 text-[#0284C7] flex items-center justify-center">
                <MapPin size={14} />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Incident Location</p>
                <p className="text-xs font-bold text-[#0B2545]">
                  {report.location?.addressText || `${report.location?.lat.toFixed(5)}, ${report.location?.lng.toFixed(5)}`}
                </p>
              </div>
            </div>

            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black text-white shadow-sm transition hover:scale-105 active:scale-95"
              style={{
                background: 'linear-gradient(135deg, #0284C7 0%, #0369A1 100%)',
              }}
            >
              <Navigation size={12} />
              <span>Navigate</span>
            </a>
          </div>

          <div style={{ height: '180px' }} className="w-full relative">
            <MapContainer
              center={[report.location.lat, report.location.lng]}
              zoom={15}
              style={{ height: '100%', width: '100%' }}
              zoomControl={false}
            >
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              <Marker position={[report.location.lat, report.location.lng]} />
            </MapContainer>
          </div>
        </div>

        {/* Visual Inspection Images: Before & After */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Before Photo */}
          <div
            className="rounded-3xl overflow-hidden p-3"
            style={{
              background: 'rgba(255, 255, 255, 0.88)',
              border: '1px solid rgba(255, 255, 255, 0.95)',
            }}
          >
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-gray-500">
                Initial Complaint Photo
              </span>
              <span className="text-[9px] font-mono text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">
                Before
              </span>
            </div>

            {report.photoUrl ? (
              <button
                type="button"
                onClick={() => setLightboxImage({ url: report.photoUrl, label: 'Initial Issue Evidence' })}
                className="relative group h-44 w-full rounded-2xl overflow-hidden bg-gray-100 border border-gray-100 cursor-zoom-in block"
                title="Click to enlarge"
              >
                <img
                  src={report.photoUrl}
                  alt="Initial Issue"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/60 text-white text-[10px] font-semibold opacity-0 group-hover:opacity-100 transition-opacity">
                  Click to enlarge
                </span>
              </button>
            ) : (
              <div className="h-44 w-full rounded-2xl bg-gray-50 border border-dashed border-gray-200 flex flex-col items-center justify-center text-gray-400 text-xs">
                <Camera size={24} className="mb-1 opacity-40" />
                <span>No initial photo provided</span>
              </div>
            )}
          </div>

          {/* After Resolution Photo */}
          <div
            className="rounded-3xl overflow-hidden p-3"
            style={{
              background: 'rgba(255, 255, 255, 0.88)',
              border: isResolved ? '1.5px solid rgba(0, 135, 90, 0.3)' : '1px solid rgba(255, 255, 255, 0.95)',
            }}
          >
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-green-700">
                Resolution Proof
              </span>
              <span className="text-[9px] font-mono text-green-700 bg-green-50 px-1.5 py-0.5 rounded">
                After
              </span>
            </div>

            {report.resolutionPhotoUrl ? (
              <button
                type="button"
                onClick={() => setLightboxImage({ url: report.resolutionPhotoUrl, label: 'Resolution Proof' })}
                className="relative group h-44 w-full rounded-2xl overflow-hidden bg-gray-100 border border-green-100 cursor-zoom-in block"
                title="Click to enlarge"
              >
                <img
                  src={report.resolutionPhotoUrl}
                  alt="Resolution Proof"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/60 text-white text-[10px] font-semibold opacity-0 group-hover:opacity-100 transition-opacity">
                  Click to enlarge
                </span>
              </button>
            ) : (
              <div className="h-44 w-full rounded-2xl bg-gray-50 border border-dashed border-gray-200 flex flex-col items-center justify-center text-gray-400 text-xs text-center p-3">
                <CheckCircle2 size={24} className="mb-1 opacity-40 text-green-600" />
                <span>Awaiting resolution photograph</span>
              </div>
            )}
          </div>
        </div>

        {/* Resolution Note if Closed */}
        {isResolved && report.resolutionNote && (
          <div
            className="rounded-3xl p-4 sm:p-5"
            style={{
              background: 'linear-gradient(135deg, rgba(240, 253, 244, 0.9) 0%, rgba(255, 255, 255, 0.9) 100%)',
              border: '1px solid rgba(0, 135, 90, 0.25)',
            }}
          >
            <div className="flex items-center gap-2 mb-1.5 text-[#00875A] font-black text-xs uppercase tracking-wider">
              <CheckCircle2 size={14} />
              <span>Official Resolution Notes</span>
            </div>
            <p className="text-xs text-gray-700 leading-relaxed font-medium">
              {report.resolutionNote}
            </p>
          </div>
        )}

        {/* ── Operational Workflow Action Buttons ── */}
        <div className="space-y-3 pt-1">
          {/* State 1: Reported -> Acknowledge */}
          {isReported && (
            <div
              className="p-4 rounded-3xl space-y-3"
              style={{
                background: 'rgba(255, 255, 255, 0.9)',
                border: '1.5px solid rgba(217, 119, 6, 0.3)',
              }}
            >
              <div className="flex items-center gap-2 text-xs font-bold text-amber-800">
                <AlertCircle size={15} className="text-amber-600" />
                <span>New Ticket: Acknowledge reception to notify citizen and department.</span>
              </div>

              <button
                type="button"
                onClick={() => handleTransitionStatus('acknowledged')}
                disabled={statusUpdating}
                className="w-full py-3 rounded-2xl font-black text-sm text-white flex items-center justify-center gap-2 transition hover:scale-[1.01] active:scale-[0.98] shadow-md"
                style={{
                  background: 'linear-gradient(135deg, #D97706 0%, #B45309 100%)',
                }}
              >
                {statusUpdating ? 'Transmitting…' : 'Acknowledge Receipt'}
              </button>
            </div>
          )}

          {/* State 2: Acknowledged -> Start Work */}
          {isAcknowledged && (
            <button
              type="button"
              onClick={() => handleTransitionStatus('in_progress')}
              disabled={statusUpdating}
              className="w-full py-3.5 rounded-2xl font-black text-sm text-white flex items-center justify-center gap-2 transition hover:scale-[1.01] active:scale-[0.98] shadow-lg"
              style={{
                background: 'linear-gradient(135deg, #0284C7 0%, #0369A1 100%)',
                boxShadow: '0 8px 25px rgba(2, 132, 199, 0.35)',
              }}
            >
              <Flame size={16} />
              <span>{statusUpdating ? 'Starting Engine…' : 'Deploy Field Squad (Start Work)'}</span>
            </button>
          )}

          {/* State 3: In Progress -> Trigger Resolve Form */}
          {isInProgress && !showResolveForm && (
            <button
              type="button"
              onClick={() => setShowResolveForm(true)}
              className="w-full py-3.5 rounded-2xl font-black text-sm text-white flex items-center justify-center gap-2 transition hover:scale-[1.01] active:scale-[0.98] shadow-lg cursor-pointer"
              style={{
                background: 'linear-gradient(135deg, #00875A 0%, #006644 100%)',
                boxShadow: '0 8px 25px rgba(0, 135, 90, 0.35)',
              }}
            >
              <CheckCircle2 size={16} />
              <span>Mark Grievance Resolved</span>
            </button>
          )}

          {/* Resolve Form Dropdown Drawer */}
          <AnimatePresence>
            {isInProgress && showResolveForm && (
              <ResolveForm
                reportId={id}
                reportLocation={report?.location}
                onSuccess={() => {
                  setShowResolveForm(false)
                  fetchReport()
                }}
                onCancel={() => setShowResolveForm(false)}
              />
            )}
          </AnimatePresence>
        </div>

        {/* ── Shared Citizen-Staff Incident Discussion Thread ── */}
        <div
          className="rounded-3xl p-4 sm:p-5"
          style={{
            background: 'rgba(255, 255, 255, 0.9)',
            backdropFilter: 'blur(30px)',
            border: '1px solid rgba(255, 255, 255, 0.95)',
            boxShadow: '0 10px 30px rgba(0, 0, 0, 0.02)',
          }}
        >
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <MessageSquare size={14} className="text-[#0284C7]" />
              <span className="text-xs font-black text-[#0B2545]">
                Field Crew & Citizen Log ({report.comments?.length || 0})
              </span>
            </div>
            <span className="text-[10px] font-mono text-gray-400">Public Audit</span>
          </div>

          {/* Comments List */}
          <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1 mb-4">
            {(!report.comments || report.comments.length === 0) ? (
              <p className="text-xs text-gray-400 text-center py-4 italic">
                No log updates posted yet.
              </p>
            ) : (
              report.comments.map((comment, idx) => (
                <div key={comment._id || idx} className="p-2.5 rounded-2xl bg-gray-50/80 border border-gray-100 text-xs">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-bold text-[#0B2545]">
                      {comment.author?.name || 'Officer'}
                    </span>
                    <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold font-mono ${roleBadgeClass(comment.authorRole)}`}>
                      {comment.authorRole?.toUpperCase() || 'CREW'}
                    </span>
                  </div>
                  <p className="text-gray-600 leading-relaxed font-medium">
                    {comment.text}
                  </p>
                </div>
              ))
            )}
          </div>

          {/* Add Comment Input */}
          <form onSubmit={handleAddComment} className="flex gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Post a status update or query…"
              className="flex-1 px-4 py-2.5 rounded-2xl text-xs font-semibold text-[#0B2545] bg-gray-50 border border-gray-200 focus:outline-none focus:border-[#0284C7] focus:bg-white"
            />
            <button
              type="submit"
              disabled={commentSubmitting || !commentText.trim()}
              className="px-4 py-2.5 rounded-2xl text-xs font-black text-white flex items-center gap-1.5 transition disabled:opacity-50"
              style={{
                background: 'linear-gradient(135deg, #0284C7 0%, #0369A1 100%)',
              }}
            >
              {commentSubmitting ? '…' : <Send size={12} />}
            </button>
          </form>
          {commentError && <p className="text-xs text-red-500 mt-1">{commentError}</p>}
        </div>

      </main>

      {/* Enlarged Image Lightbox Modal */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full flex flex-col items-center gap-3"
          >
            <div className="w-full flex items-center justify-between text-white px-1">
              <span className="text-xs font-bold uppercase tracking-wider text-white/80">
                {lightboxImage.label}
              </span>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition"
                aria-label="Close image preview"
              >
                <X size={18} />
              </button>
            </div>
            <img
              src={lightboxImage.url}
              alt={lightboxImage.label}
              className="max-h-[82vh] w-auto max-w-full rounded-2xl shadow-2xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  )
}
