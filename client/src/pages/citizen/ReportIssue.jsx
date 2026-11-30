import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MapContainer, TileLayer, Marker, Circle, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import icon from 'leaflet/dist/images/marker-icon.png'
import iconShadow from 'leaflet/dist/images/marker-shadow.png'
import api from '../../utils/api'
import { extractExifGps } from '../../utils/exifGps'
import CitizenNavbar from '../../components/CitizenNavbar'
import { useAuth } from '../../context/AuthContext'
import { motion, AnimatePresence } from 'framer-motion'
import confetti from 'canvas-confetti'
import {
  Camera, MapPin, Tag, FileText, Send, AlertTriangle,
  CheckCircle, X, Eye, EyeOff, Users, Shield, ChevronRight,
  Loader2, RefreshCw, UserX
} from 'lucide-react'

L.Icon.Default.mergeOptions({ iconUrl: icon, shadowUrl: iconShadow })

const MAX_FENCE_METERS = 75

function clampTo75mFence(anchor, lat, lng) {
  if (!anchor) return { lat, lng, clamped: false }
  const R = 6371000
  const toRad = (deg) => (deg * Math.PI) / 180
  const dLat = toRad(lat - anchor.lat)
  const dLng = toRad(lng - anchor.lng)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(anchor.lat)) * Math.cos(toRad(lat)) * Math.sin(dLng / 2) ** 2
  const dist = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))

  if (dist <= MAX_FENCE_METERS) return { lat, lng, clamped: false }

  const ratio = MAX_FENCE_METERS / dist
  return {
    lat: anchor.lat + (lat - anchor.lat) * ratio,
    lng: anchor.lng + (lng - anchor.lng) * ratio,
    clamped: true,
  }
}

function LocationMarker({ position, onPinMove }) {
  useMapEvents({
    click(e) { onPinMove(e.latlng.lat, e.latlng.lng) },
  })
  return position === null ? null : (
    <Marker position={position} draggable eventHandlers={{
      dragend(e) {
        const ll = e.target.getLatLng()
        onPinMove(ll.lat, ll.lng)
      },
    }} />
  )
}

/* ── Radar pulse CSS animation injected inline ── */
const RADAR_STYLE = `
  @keyframes ri-ping { 0%{transform:scale(0.5);opacity:0.8} 100%{transform:scale(2.8);opacity:0} }
  .ri-radar-ring { animation: ri-ping 2s cubic-bezier(0,0,0.2,1) infinite; }
  .ri-radar-ring2 { animation: ri-ping 2s cubic-bezier(0,0,0.2,1) infinite 0.7s; }
`

/* ── Step config ── */
const STEPS = [
  { id: 1, label: 'Category',  labelHi: 'ਸ਼੍ਰੇਣੀ',  icon: Tag },
  { id: 2, label: 'Photo',     labelHi: 'ਫ਼ੋਟੋ',      icon: Camera },
  { id: 3, label: 'Location',  labelHi: 'ਸਥਾਨ',      icon: MapPin },
  { id: 4, label: 'Submit',    labelHi: 'ਜਮ੍ਹਾਂ',    icon: Send },
]

function ReportIssue() {
  const { user, updateUser } = useAuth()
  const navigate = useNavigate()

  const [currentStep, setCurrentStep] = useState(1)
  const [formData, setFormData] = useState({ category: '', description: '', lat: null, lng: null, addressText: '', isAnonymous: false })
  const [photo, setPhoto] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(null)
  const [photoGps, setPhotoGps] = useState(null)
  const [photoError, setPhotoError] = useState('')
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [restrictedUntil, setRestrictedUntil] = useState(user?.reportingRestrictedUntil || null)
  const [position, setPosition] = useState(null)
  const [possibleDuplicate, setPossibleDuplicate] = useState(null)
  const [showDuplicateConfirm, setShowDuplicateConfirm] = useState(false)
  const [pinCity, setPinCity] = useState(null)
  const [detectingCity, setDetectingCity] = useState(false)
  const fileRef = useRef(null)

  const muniCentroid = user?.municipality?.centroid
  const fallbackCenter = muniCentroid ? [muniCentroid.lat, muniCentroid.lng] : [20.5937, 78.9629]
  const fallbackZoom = user?.municipality?.defaultZoom || 13

  useEffect(() => {
    getUserLocation()
    api.get('/api/auth/me')
      .then((res) => {
        if (res.data?.user) {
          setRestrictedUntil(res.data.user.reportingRestrictedUntil || null)
          updateUser({
            reportingRestrictedUntil: res.data.user.reportingRestrictedUntil || null,
            moderationStrikes: res.data.user.moderationStrikes || 0,
          })
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (position) {
      setFormData(prev => ({ ...prev, lat: position[0], lng: position[1] }))
      fetchCityAndCategories(position[0], position[1])
    } else {
      fetchCityAndCategories()
    }
  }, [position])

  const fetchCityAndCategories = async (lat, lng) => {
    try {
      const params = (lat !== undefined && lng !== undefined) ? { lat, lng } : {}
      const catRes = await api.get('/api/categories', { params })
      setCategories(catRes.data.categories)
      if (lat !== undefined && lng !== undefined) {
        setDetectingCity(true)
        try {
          const res = await api.get('/api/municipalities/resolve', { params: { lat, lng } })
          setPinCity(res.data.municipality)
        } catch (resErr) {
          if (resErr.response?.status === 403) {
            setPinCity({ name: resErr.response.data.name, state: resErr.response.data.state, isLive: false, message: resErr.response.data.message })
          } else if (resErr.response?.status === 400) {
            setPinCity({ outOfRange: true, message: resErr.response.data.message || 'Location is outside supported municipal boundaries' })
          } else { setPinCity(null) }
        }
      }
    } catch { /* non-blocking */ } finally { setDetectingCity(false) }
  }

  const getUserLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords
          setPosition([latitude, longitude])
          setFormData(prev => ({ ...prev, lat: latitude, lng: longitude }))
        },
        () => {
          if (muniCentroid) {
            setPosition([muniCentroid.lat, muniCentroid.lng])
            setFormData(prev => ({ ...prev, lat: muniCentroid.lat, lng: muniCentroid.lng }))
          }
        }
      )
    } else if (muniCentroid) {
      setPosition([muniCentroid.lat, muniCentroid.lng])
      setFormData(prev => ({ ...prev, lat: muniCentroid.lat, lng: muniCentroid.lng }))
    }
  }

  const reverseGeocode = async (lat, lng) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`
      )
      if (!res.ok) return
      const data = await res.json()
      if (data?.display_name) {
        setFormData((prev) => ({ ...prev, addressText: data.display_name }))
      }
    } catch {
      // silent fallback — user can type address manually
    }
  }

  const handlePhotoChange = async (e) => {
    const file = e.target.files[0]
    if (!file) return

    setPhotoError('')
    const gps = await extractExifGps(file)
    if (!gps || gps.error) {
      setPhoto(null)
      setPhotoPreview(null)
      setPhotoGps(null)
      if (fileRef.current) fileRef.current.value = ''
      if (gps?.error === 'EXIF_TOO_OLD') {
        setPhotoError(
          'This photo is older than 48 hours. Please upload a fresh geo-tagged photo taken within the last 48 hours.'
        )
      } else if (gps?.error === 'EXIF_FUTURE') {
        setPhotoError(
          'This photo has an invalid future timestamp. Please check your device clock and upload a valid photo.'
        )
      } else {
        setPhotoError(
          'This image is not geo-tagged. Please upload a geo-tagged photo taken with Location/GPS enabled.'
        )
      }
      return
    }

    setPhoto(file)
    setPhotoPreview(URL.createObjectURL(file))
    setPhotoGps(gps)
    setPosition([gps.lat, gps.lng])
    setFormData((prev) => ({ ...prev, lat: gps.lat, lng: gps.lng }))
    reverseGeocode(gps.lat, gps.lng)
  }

  const handlePinMove = (rawLat, rawLng) => {
    const { lat, lng } = clampTo75mFence(photoGps, rawLat, rawLng)
    setPosition([lat, lng])
    setFormData((prev) => ({ ...prev, lat, lng }))
    reverseGeocode(lat, lng)
  }

  const handleSubmit = async (e, forceNew = false) => {
    e?.preventDefault()
    setError(''); setSuccess(''); setSubmitting(true)
    if (!formData.category || !formData.description || !formData.lat || !formData.lng || !photo || !photoGps) {
      setError('Please fill all required fields, upload a geo-tagged photo, and select a location on the map.')
      setSubmitting(false); return
    }
    try {
      const fd = new FormData()
      fd.append('category', formData.category)
      fd.append('description', formData.description)
      fd.append('lat', formData.lat)
      fd.append('lng', formData.lng)
      if (formData.addressText?.trim()) fd.append('addressText', formData.addressText.trim())
      fd.append('isAnonymous', formData.isAnonymous)
      fd.append('forceNew', forceNew)
      if (photo) fd.append('photo', photo)
      const response = await api.post('/api/reports', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      if (response.data.possibleDuplicate) {
        setPossibleDuplicate(response.data.existingReport)
        setShowDuplicateConfirm(true)
        setSubmitting(false); return
      }
      if (response.data.moderation?.state === 'flagged') {
        setSuccess(`${response.data.ticketId}: ${response.data.moderation.notice || 'Your report has been received and will be reviewed before it appears publicly.'}`)
      } else {
        setSuccess(`Your report has been filed as ${response.data.ticketId}`)
      }
      confetti({ particleCount: 80, spread: 65, origin: { y: 0.6 }, colors: ['#E65100', '#00875A', '#FFB300', '#0B2545', '#FFFFFF'] })
      setTimeout(() => navigate('/citizen/reports'), 2400)
    } catch (err) {
      if (err.response?.data?.code === 'REPORTING_RESTRICTED' && err.response?.data?.until) {
        setRestrictedUntil(err.response.data.until)
      }
      setError(err.response?.data?.message || 'Failed to submit report')
    } finally { setSubmitting(false) }
  }

  const handleJoinExisting = async () => {
    if (!possibleDuplicate) return
    try {
      setSubmitting(true)
      await api.post(`/api/reports/${possibleDuplicate.id}/join`, { lat: formData.lat, lng: formData.lng })
      setSuccess(`You have joined ticket ${possibleDuplicate.ticketId}. Report count updated.`)
      setShowDuplicateConfirm(false)
      confetti({ particleCount: 60, spread: 50, origin: { y: 0.6 }, colors: ['#E65100', '#00875A', '#0B2545'] })
      setTimeout(() => navigate('/citizen/reports'), 2200)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to join report')
    } finally { setSubmitting(false) }
  }

  const isReportingRestricted = Boolean(restrictedUntil && new Date(restrictedUntil) > new Date())
  const selectedCategory = categories.find(c => c._id === formData.category)
  const canProceedStep1 = formData.category && formData.description.trim().length >= 10
  const canProceedStep2 = Boolean(photo && photoGps) // geo-tagged photo mandatory
  const canProceedStep3 = formData.lat && formData.lng

  const bgStyle = {
    background: '#FDFBF7',
    backgroundImage: 'radial-gradient(circle at 20% 20%, rgba(230,81,0,0.04) 0%, transparent 50%), radial-gradient(rgba(11,37,69,0.04) 1px, transparent 1px)',
    backgroundSize: 'auto, 28px 28px',
  }

  const glassCard = {
    background: 'rgba(255,255,255,0.80)',
    backdropFilter: 'blur(28px) saturate(160%)',
    WebkitBackdropFilter: 'blur(28px) saturate(160%)',
    border: '1px solid rgba(255,255,255,0.95)',
    boxShadow: '0 8px 32px rgba(0,0,0,0.08), 0 1px 4px rgba(0,0,0,0.04), inset 0 1px 0 rgba(255,255,255,1)',
  }

  return (
    <div style={bgStyle} className="min-h-screen">
      <style>{RADAR_STYLE}</style>
      <CitizenNavbar />

      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">

        {/* Page header */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }} className="mb-8">
          <p className="text-xs font-semibold tracking-widest uppercase text-[#E65100] mb-1">ਸ਼ਿਕਾਇਤ ਦਰਜ ਕਰੋ</p>
          <h1 className="font-display text-3xl font-bold text-[#0B2545]">Report a Civic Issue</h1>
          <p className="text-sm text-gray-400 mt-1">Pin the location, attach a photo, and our team will address it.</p>
        </motion.div>

        {isReportingRestricted && (
          <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-3">
            <AlertTriangle size={18} className="text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Reporting temporarily restricted</p>
              <p className="text-xs mt-1">
                Your account is temporarily restricted from submitting reports or comments until{' '}
                <strong>{new Date(restrictedUntil).toLocaleString()}</strong>. You can still view your existing reports.
              </p>
            </div>
          </div>
        )}

        {/* Step progress bar */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.08 }} className="mb-8">
          <div className="flex items-center gap-0">
            {STEPS.map((step, i) => {
              const Icon = step.icon
              const done = currentStep > step.id
              const active = currentStep === step.id
              return (
                <div key={step.id} className="flex items-center flex-1">
                  <div className="flex flex-col items-center">
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center transition-all duration-300 relative"
                      style={{
                        background: done ? '#00875A' : active ? 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)' : 'rgba(255,255,255,0.7)',
                        border: done ? '1px solid #00875A' : active ? 'none' : '1px solid rgba(0,0,0,0.1)',
                        boxShadow: active ? '0 4px 16px rgba(230,81,0,0.35)' : done ? '0 2px 8px rgba(0,135,90,0.3)' : '0 1px 4px rgba(0,0,0,0.06)',
                      }}
                    >
                      {done
                        ? <CheckCircle size={16} className="text-white" />
                        : <Icon size={15} style={{ color: active ? '#fff' : '#9CA3AF' }} />
                      }
                    </div>
                    <span className={`text-[9px] mt-1 font-semibold tracking-wide ${active ? 'text-[#E65100]' : done ? 'text-[#00875A]' : 'text-gray-400'}`}>{step.label}</span>
                  </div>
                  {i < STEPS.length - 1 && (
                    <div className="flex-1 h-[2px] mx-1 rounded-full transition-all duration-500" style={{ background: currentStep > step.id ? '#00875A' : 'rgba(0,0,0,0.08)' }} />
                  )}
                </div>
              )
            })}
          </div>
        </motion.div>

        {/* Alerts */}
        <AnimatePresence>
          {error && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm font-medium mb-5" style={{ background: 'rgba(220,38,38,0.08)', color: '#DC2626', border: '1px solid rgba(220,38,38,0.15)' }}>
              <AlertTriangle size={14} className="flex-shrink-0" />{error}
            </motion.div>
          )}
          {success && (
            <motion.div initial={{ opacity: 0, y: -8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2.5 px-4 py-4 rounded-xl text-sm font-semibold mb-5" style={{ background: 'rgba(0,135,90,0.1)', color: '#00875A', border: '1px solid rgba(0,135,90,0.2)' }}>
              <CheckCircle size={16} className="flex-shrink-0" />{success}
            </motion.div>
          )}
        </AnimatePresence>

        {/* AI Duplicate warning */}
        <AnimatePresence>
          {showDuplicateConfirm && possibleDuplicate && (
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12 }}
              className="rounded-2xl p-5 mb-6 relative overflow-hidden"
              style={{ background: 'rgba(255,251,235,0.9)', border: '1.5px solid rgba(245,158,11,0.35)', boxShadow: '0 8px 32px rgba(245,158,11,0.15), inset 0 1px 0 rgba(255,255,255,0.8)' }}
            >
              {/* Amber glow */}
              <div className="absolute -top-6 -right-6 w-32 h-32 rounded-full opacity-20 pointer-events-none" style={{ background: 'radial-gradient(circle, #F59E0B 0%, transparent 70%)' }} />
              <div className="flex items-start gap-3 mb-3">
                <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 status-glow-amber" style={{ background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.3)' }}>
                  <AlertTriangle size={15} className="text-amber-600" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-amber-900 text-sm">🤖 AI Detected: Similar Issue Nearby</h3>
                  <p className="text-xs text-amber-700 mt-0.5">A recent report nearby matches your category</p>
                </div>
              </div>
              <div className="rounded-xl p-3 mb-4 text-xs space-y-1" style={{ background: 'rgba(255,255,255,0.7)', border: '1px solid rgba(245,158,11,0.15)' }}>
                <p><span className="font-semibold text-amber-900">Ticket:</span> <span className="font-mono text-amber-800">{possibleDuplicate.ticketId}</span></p>
                <p><span className="font-semibold text-amber-900">Category:</span> {possibleDuplicate.category}</p>
                <p><span className="font-semibold text-amber-900">Description:</span> {possibleDuplicate.description}</p>
                <p><span className="font-semibold text-amber-900">Status:</span> {possibleDuplicate.status}</p>
                <p><span className="font-semibold text-amber-900">Report Count:</span> {possibleDuplicate.reportCount} citizen{possibleDuplicate.reportCount !== 1 ? 's' : ''}</p>
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={handleJoinExisting} disabled={submitting}
                  className="flex-1 py-2.5 px-4 rounded-xl text-sm font-semibold text-white transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)', boxShadow: '0 4px 14px rgba(230,81,0,0.3)' }}>
                  <Users size={13} className="inline mr-1.5" />Join Ticket (+1 Report)
                </button>
                <button type="button" onClick={(e) => { setShowDuplicateConfirm(false); handleSubmit(e, true) }} disabled={submitting}
                  className="flex-1 py-2.5 px-4 rounded-xl text-sm font-medium text-amber-800 transition-all hover:bg-amber-100"
                  style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.2)' }}>
                  File as New Issue
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── STEP PANELS ── */}
        <AnimatePresence mode="wait">

          {/* STEP 1 — Category & Description */}
          {currentStep === 1 && (
            <motion.div key="step1" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ type: 'spring', stiffness: 300, damping: 28 }}
              className="rounded-3xl p-6 space-y-5" style={glassCard}>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-4">Step 1 of 4 · Issue Details</p>

                {/* Category grid */}
                <label className="block text-sm font-semibold text-[#0B2545] mb-3">
                  Category <span className="text-[#E65100]">*</span>
                </label>
                {categories.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2.5">
                    {categories.map((cat) => (
                      <button
                        key={cat._id}
                        type="button"
                        onClick={() => setFormData(p => ({ ...p, category: cat._id }))}
                        className="text-left p-3.5 rounded-xl transition-all duration-200 relative overflow-hidden"
                        style={formData.category === cat._id ? {
                          background: 'linear-gradient(135deg, rgba(230,81,0,0.12) 0%, rgba(255,122,0,0.08) 100%)',
                          border: '1.5px solid rgba(230,81,0,0.4)',
                          boxShadow: '0 4px 16px rgba(230,81,0,0.15)',
                        } : {
                          background: 'rgba(255,255,255,0.6)',
                          border: '1px solid rgba(0,0,0,0.07)',
                        }}
                      >
                        <p className="text-xs font-semibold text-[#0B2545] truncate">{cat.name}</p>
                        <p className="text-[9px] text-gray-400 mt-0.5">{cat.slaHours}h SLA</p>
                        {formData.category === cat._id && (
                          <div className="absolute top-2 right-2">
                            <CheckCircle size={12} className="text-[#E65100]" />
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                ) : (
                  <select value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} className="w-full px-4 py-3 rounded-xl border border-black/08 bg-white/60 text-sm focus:outline-none focus:ring-2 focus:ring-[#E65100]/30 focus:border-[#E65100]">
                    <option value="">Select a category…</option>
                    {categories.map((cat) => <option key={cat._id} value={cat._id}>{cat.name} ({cat.slaHours}h SLA)</option>)}
                  </select>
                )}
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-semibold text-[#0B2545] mb-2">
                  Description <span className="text-[#E65100]">*</span>
                  <span className="ml-2 text-xs font-normal text-gray-400">(min 10 chars)</span>
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  required rows={4}
                  className="w-full px-4 py-3 rounded-xl text-sm resize-none transition-all focus:outline-none focus:ring-2 focus:ring-[#E65100]/30 focus:border-[#E65100]"
                  style={{ background: 'rgba(248,246,243,0.8)', border: '1px solid rgba(0,0,0,0.09)', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.04)' }}
                  placeholder="Describe the issue clearly — what, where, and how long it's been there…"
                />
                <div className="flex justify-between mt-1">
                  <span className="text-[10px] text-gray-400">Be specific to help staff address it faster</span>
                  <span className={`text-[10px] font-mono ${formData.description.length < 10 ? 'text-red-400' : 'text-[#00875A]'}`}>{formData.description.length}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => { if (canProceedStep1) setCurrentStep(2); else setError('Please select a category and describe the issue (min 10 chars).') }}
                className="w-full py-3.5 rounded-xl font-semibold text-sm text-white flex items-center justify-center gap-2 transition-all duration-200 hover:scale-[1.01] active:scale-[0.99]"
                style={{ background: canProceedStep1 ? 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)' : '#D1D5DB', boxShadow: canProceedStep1 ? '0 6px 20px rgba(230,81,0,0.28)' : 'none' }}
              >
                Next: Add Photo <ChevronRight size={16} />
              </button>
            </motion.div>
          )}

          {/* STEP 2 — Photo */}
          {currentStep === 2 && (
            <motion.div key="step2" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ type: 'spring', stiffness: 300, damping: 28 }}
              className="rounded-3xl p-6 space-y-5" style={glassCard}>
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-widest text-gray-400">Step 2 of 4 · Geo-Tagged Photo (Required)</p>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-[#E65100]">
                  Mandatory
                </span>
              </div>

              {photoError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  <span>{photoError}</span>
                </div>
              )}

              <label
                htmlFor="photo"
                className="flex flex-col items-center justify-center border-2 border-dashed rounded-2xl cursor-pointer transition-all p-8 text-center group"
                style={photoPreview ? {} : { borderColor: 'rgba(230,81,0,0.25)', background: 'rgba(230,81,0,0.03)' }}
              >
                {photoPreview ? (
                  <div className="relative w-full">
                    <img src={photoPreview} alt="Preview" className="w-full max-h-56 object-cover rounded-xl" />
                    <div className="absolute inset-0 rounded-xl bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <span className="text-white text-sm font-semibold">Click to change</span>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="w-16 h-16 rounded-2xl mb-4 flex items-center justify-center transition-transform duration-300 group-hover:scale-110" style={{ background: 'linear-gradient(135deg, rgba(230,81,0,0.1) 0%, rgba(255,122,0,0.07) 100%)', border: '1px solid rgba(230,81,0,0.15)' }}>
                      <Camera size={28} className="text-[#E65100] opacity-80" />
                    </div>
                    <p className="text-sm font-semibold text-[#0B2545] mb-1">Upload a geo-tagged photo *</p>
                    <p className="text-xs text-gray-400">JPEG with GPS location metadata — up to 5 MB</p>
                    <p className="text-[10px] text-[#E65100] mt-2 font-medium">ਫ਼ੋਟੋ ਦਰਜ ਕਰੋ · Geo-tagged visual evidence is required</p>
                  </>
                )}
                <input id="photo" ref={fileRef} type="file" onChange={handlePhotoChange} accept="image/jpeg,image/jpg" className="sr-only" />
              </label>

              {photoPreview && photoGps && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <CheckCircle size={14} className="text-[#00875A]" />
                    Geo-tag verified ({photoGps.lat.toFixed(5)}, {photoGps.lng.toFixed(5)})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPhoto(null)
                      setPhotoPreview(null)
                      setPhotoGps(null)
                      setPhotoError('')
                      if (fileRef.current) fileRef.current.value = ''
                    }}
                    className="flex items-center gap-1 text-xs text-red-500 hover:text-red-700 font-medium transition-colors"
                  >
                    <X size={12} />Remove
                  </button>
                </div>
              )}

              {/* Phase 8b: Visible, non-blocking photo privacy notice */}
              <div className="p-3 rounded-xl bg-amber-50/90 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5 leading-relaxed">
                <Shield size={15} className="text-amber-700 flex-shrink-0 mt-0.5" />
                <div>
                  <p>
                    Photos are visible to the city&apos;s staff. Avoid showing faces, vehicle number plates and house numbers.{' '}
                    <Link to="/privacy" className="font-semibold underline text-amber-950 hover:text-[#E65100]">
                      Privacy Policy
                    </Link>
                  </p>
                </div>
              </div>

              <div className="flex gap-3">
                <button type="button" onClick={() => setCurrentStep(1)} className="flex-1 py-3 rounded-xl text-sm font-semibold text-gray-600 border border-black/10 bg-white/60 hover:bg-white/90 transition-all">← Back</button>
                <button
                  type="button"
                  disabled={!canProceedStep2}
                  onClick={() => setCurrentStep(3)}
                  className="flex-1 py-3 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 transition-all hover:scale-[1.01] disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:scale-100"
                  style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)', boxShadow: '0 6px 20px rgba(230,81,0,0.25)' }}
                >
                  Next: Set Location <ChevronRight size={16} />
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 3 — Location */}
          {currentStep === 3 && (
            <motion.div key="step3" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ type: 'spring', stiffness: 300, damping: 28 }}
              className="rounded-3xl p-6 space-y-4" style={glassCard}>
              <p className="text-xs font-bold uppercase tracking-widest text-gray-400">Step 3 of 4 · Pin Location</p>

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-[#0B2545]">Issue Location <span className="text-[#E65100]">*</span></p>
                  <p className="text-xs text-gray-400 mt-0.5">Click on the map or drag the marker to place precisely.</p>
                </div>
                {/* GPS radar indicator */}
                <div className="relative w-10 h-10 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-2 border-[#E65100]/30 ri-radar-ring" />
                  <div className="absolute inset-0 rounded-full border-2 border-[#E65100]/20 ri-radar-ring2" />
                  <div className="w-4 h-4 rounded-full flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)' }}>
                    <MapPin size={8} className="text-white" />
                  </div>
                </div>
              </div>

              {/* Detect GPS button */}
              <button type="button" onClick={getUserLocation} className="flex items-center gap-2 text-xs font-semibold text-[#0277BD] px-3 py-2 rounded-xl transition-all hover:bg-[#0277BD]/08" style={{ border: '1px solid rgba(2,119,189,0.2)', background: 'rgba(2,119,189,0.05)' }}>
                <RefreshCw size={12} />Re-detect my GPS location
              </button>

              {/* Location in words (auto-filled from photo GPS, editable) */}
              <div>
                <label htmlFor="addressText" className="block text-xs font-semibold text-[#0B2545] mb-1.5">
                  Location in Words (Address / Landmark)
                </label>
                <input
                  id="addressText"
                  type="text"
                  value={formData.addressText}
                  onChange={(e) => setFormData((prev) => ({ ...prev, addressText: e.target.value }))}
                  placeholder="e.g., Model Town, Jalandhar, Punjab"
                  maxLength={240}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-white/80 border border-black/10 text-[#0B2545] placeholder-gray-400 focus:outline-none focus:border-[#E65100] focus:ring-2 focus:ring-[#E65100]/15 transition"
                />
                <p className="text-[10px] text-gray-400 mt-1">
                  Auto-filled from your photo&apos;s GPS metadata. Used to route to the matching city (falls back to pin coordinates if unlisted).
                </p>
              </div>

              {/* Map */}
              <div className="h-72 rounded-2xl overflow-hidden" style={{ border: '1px solid rgba(0,0,0,0.08)', boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.05)' }}>
                <MapContainer center={position || fallbackCenter} zoom={fallbackZoom} style={{ height: '100%', width: '100%' }}>
                  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='© OpenStreetMap' />
                  {photoGps && (
                    <Circle
                      center={[photoGps.lat, photoGps.lng]}
                      radius={MAX_FENCE_METERS}
                      pathOptions={{ color: '#E65100', fillColor: '#E65100', fillOpacity: 0.1, weight: 2, dashArray: '5, 5' }}
                    />
                  )}
                  <LocationMarker position={position} onPinMove={handlePinMove} />
                </MapContainer>
              </div>

              {/* Location status */}
              {position ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-[#00875A] font-semibold">
                    <CheckCircle size={13} />
                    Location set: {position[0].toFixed(5)}, {position[1].toFixed(5)}
                  </div>
                  {detectingCity && <p className="text-xs text-gray-400 flex items-center gap-1.5"><Loader2 size={11} className="animate-spin" />Detecting municipality…</p>}
                  {pinCity && pinCity.outOfRange && (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium" style={{ background: 'rgba(220,38,38,0.08)', color: '#DC2626', border: '1px solid rgba(220,38,38,0.15)' }}>
                      <AlertTriangle size={12} />⚠ {pinCity.message}
                    </div>
                  )}
                  {pinCity && pinCity.isLive === false && (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium" style={{ background: 'rgba(245,158,11,0.08)', color: '#B45309', border: '1px solid rgba(245,158,11,0.2)' }}>
                      <AlertTriangle size={12} /><strong>{pinCity.name}, {pinCity.state}</strong> — not live on Nivaran yet
                    </div>
                  )}
                  {pinCity && pinCity.isLive !== false && !pinCity.outOfRange && (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold" style={{ background: 'rgba(0,135,90,0.08)', color: '#00875A', border: '1px solid rgba(0,135,90,0.2)' }}>
                      <CheckCircle size={12} />Assigned to: <strong>{pinCity.name}, {pinCity.state}</strong>
                      {pinCity.name !== user?.municipality?.name && ' (travelling)'}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-amber-600 flex items-center gap-1.5"><AlertTriangle size={12} />No location selected yet — click on the map above</p>
              )}

              <div className="flex gap-3">
                <button type="button" onClick={() => setCurrentStep(2)} className="flex-1 py-3 rounded-xl text-sm font-semibold text-gray-600 border border-black/10 bg-white/60 hover:bg-white/90 transition-all">← Back</button>
                <button type="button" onClick={() => { if (canProceedStep3) { setError(''); setCurrentStep(4) } else setError('Please pin the location on the map.') }}
                  className="flex-1 py-3 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 transition-all hover:scale-[1.01]"
                  style={{ background: canProceedStep3 ? 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)' : '#D1D5DB', boxShadow: canProceedStep3 ? '0 6px 20px rgba(230,81,0,0.25)' : 'none' }}>
                  Review & Submit <ChevronRight size={16} />
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 4 — Review & Submit */}
          {currentStep === 4 && (
            <motion.div key="step4" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ type: 'spring', stiffness: 300, damping: 28 }}
              className="rounded-3xl p-6 space-y-5" style={glassCard}>
              <p className="text-xs font-bold uppercase tracking-widest text-gray-400">Step 4 of 4 · Review & Submit</p>

              {/* Summary */}
              <div className="space-y-3">
                {[
                  { label: 'Category', value: selectedCategory?.name || formData.category, sub: selectedCategory ? `${selectedCategory.slaHours}h SLA guaranteed` : '' },
                  { label: 'Description', value: formData.description },
                  { label: 'Location', value: position ? `${position[0].toFixed(5)}, ${position[1].toFixed(5)}` : '—', sub: pinCity?.name ? `${pinCity.name}${pinCity.state ? ', ' + pinCity.state : ''}` : '' },
                ].map((item) => (
                  <div key={item.label} className="p-3.5 rounded-xl" style={{ background: 'rgba(248,246,243,0.8)', border: '1px solid rgba(0,0,0,0.07)' }}>
                    <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400 mb-0.5">{item.label}</p>
                    <p className="text-sm font-medium text-[#0B2545] leading-snug">{item.value}</p>
                    {item.sub && <p className="text-[10px] text-[#00875A] mt-0.5 font-medium">{item.sub}</p>}
                  </div>
                ))}

                {photoPreview && (
                  <div className="p-3.5 rounded-xl" style={{ background: 'rgba(248,246,243,0.8)', border: '1px solid rgba(0,0,0,0.07)' }}>
                    <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400 mb-2">Photo Evidence</p>
                    <img src={photoPreview} alt="Preview" className="w-full h-32 object-cover rounded-xl" />
                  </div>
                )}
              </div>

              {/* Anonymous toggle */}
              <div className="flex items-center justify-between p-4 rounded-xl" style={{ background: 'rgba(248,246,243,0.8)', border: '1px solid rgba(0,0,0,0.07)' }}>
                <div className="flex items-center gap-2.5">
                  <UserX size={16} className="text-gray-400" />
                  <div>
                    <p className="text-sm font-semibold text-[#0B2545]">Report Anonymously</p>
                    <p className="text-xs text-gray-400">Your name won't be shown to other citizens</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setFormData(p => ({ ...p, isAnonymous: !p.isAnonymous }))}
                  className="relative w-11 h-6 rounded-full transition-all duration-300"
                  style={{ background: formData.isAnonymous ? '#E65100' : '#D1D5DB' }}
                >
                  <div className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-300" style={{ transform: formData.isAnonymous ? 'translateX(20px)' : 'translateX(0)' }} />
                </button>
              </div>

              {/* RTS note */}
              <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl" style={{ background: 'rgba(0,135,90,0.06)', border: '1px solid rgba(0,135,90,0.12)' }}>
                <Shield size={13} className="text-[#00875A] flex-shrink-0" />
                <p className="text-xs text-[#00875A] font-medium">Punjab RTS Act 2011 — time-bound resolution guarantee applies</p>
              </div>

              <div className="flex gap-3">
                <button type="button" onClick={() => setCurrentStep(3)} disabled={submitting} className="flex-1 py-3.5 rounded-xl text-sm font-semibold text-gray-600 border border-black/10 bg-white/60 hover:bg-white/90 transition-all disabled:opacity-50">← Back</button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={submitting || isReportingRestricted}
                  className="flex-1 py-3.5 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-60"
                  style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)', boxShadow: '0 8px 24px rgba(230,81,0,0.3)' }}
                >
                  {submitting
                    ? <><Loader2 size={16} className="animate-spin" />Submitting…</>
                    : <><Send size={15} />File Report</>
                  }
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

export default ReportIssue
