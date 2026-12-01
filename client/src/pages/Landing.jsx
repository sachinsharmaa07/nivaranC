import { useEffect, useState, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence, useScroll, useSpring } from 'framer-motion'
import confetti from 'canvas-confetti'
import { Circle, CircleMarker, MapContainer, Polygon, TileLayer, Tooltip, ZoomControl, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import {
  ShieldCheck,
  Sparkles,
  MapPin,
  ArrowRight,
  Radio,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Building2,
  Eye,
  Layers,
  ChevronRight,
  ChevronLeft,
  Cpu,
  SlidersHorizontal,
  Compass,
  Users2,
  BookOpen,
  Truck,
  FileCheck,
  Scale,
  Landmark,
  Check,
  Flame,
  AlertCircle,
  LogOut,
  User,
  Camera
} from 'lucide-react'
import api from '../utils/api'
import { useAuth } from '../context/AuthContext'
import { getRoleDashboard, getRoleDisplayName } from '../utils/roleUtils'

/* ── Count Up Hook ────────────────────────────────────── */
function useCountUp(target, duration = 2000, delay = 300) {
  const [count, setCount] = useState(0)
  const [started, setStarted] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setStarted(true), delay)
    return () => clearTimeout(t)
  }, [delay])
  useEffect(() => {
    if (!started) return
    let start = null
    const step = (timestamp) => {
      if (!start) start = timestamp
      const progress = Math.min((timestamp - start) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setCount(Math.floor(eased * target))
      if (progress < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }, [started, target, duration])
  return count
}

/* ── Interactive 3D Tilt Glass Card ───────────────────── */
function TiltGlassCard({ children, className = '', glowColor = 'rgba(230, 81, 0, 0.2)', lightTheme = false }) {
  const cardRef = useRef(null)
  const [rotateX, setRotateX] = useState(0)
  const [rotateY, setRotateY] = useState(0)
  const [glare, setGlare] = useState({ x: 50, y: 50, opacity: 0 })

  const handleMouseMove = (e) => {
    if (!cardRef.current) return
    const rect = cardRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const centerX = rect.width / 2
    const centerY = rect.height / 2
    const rotX = ((y - centerY) / centerY) * -6
    const rotY = ((x - centerX) / centerX) * 6
    setRotateX(rotX)
    setRotateY(rotY)
    setGlare({
      x: (x / rect.width) * 100,
      y: (y / rect.height) * 100,
      opacity: lightTheme ? 0.22 : 0.35,
    })
  }

  const handleMouseLeave = () => {
    setRotateX(0)
    setRotateY(0)
    setGlare((prev) => ({ ...prev, opacity: 0 }))
  }

  return (
    <div style={{ perspective: '1000px' }} className="relative transition-transform duration-200">
      <div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          transform: `rotateX(${rotateX}deg) rotateY(${rotateY}deg)`,
          transition: 'transform 0.15s ease-out, box-shadow 0.25s ease-out',
        }}
        className={`relative overflow-hidden rounded-3xl transition-all duration-300 ${lightTheme
          ? 'landing-light-surface hover:border-orange-500/50 hover:shadow-[0_25px_50px_-10px_rgba(230,81,0,0.18)]'
          : 'glass-surface specular-rim hover:border-orange-500/40 hover:shadow-[0_25px_60px_rgba(0,0,0,0.7),0_0_30px_rgba(230,81,0,0.15)]'
          } ${className}`}
      >
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-300 mix-blend-overlay"
          style={{
            background: `radial-gradient(circle 320px at ${glare.x}% ${glare.y}%, rgba(255,255,255,${lightTheme ? '0.6' : '0.4'}), transparent 75%)`,
            opacity: glare.opacity,
          }}
        />
        <div className={`pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent ${lightTheme ? 'via-orange-300/60' : 'via-amber-200/50'} to-transparent`} />
        <div
          className="pointer-events-none absolute -inset-1 opacity-35 blur-2xl"
          style={{ background: `radial-gradient(circle at 50% 0%, ${glowColor}, transparent 70%)` }}
        />
        <div className="relative z-10">{children}</div>
      </div>
    </div>
  )
}

/* ── Interactive Before / After Resolution Evidence Carousel ──── */
const DEFAULT_SHOWCASE_ITEM = {
  id: 'default-demo',
  ticketId: 'CIV-JAL-0014',
  title: 'Pothole & Surface Resurfacing',
  cityName: 'Municipal Corporation',
  wardDisplay: 'City Center',
  deptName: 'Roads & Infrastructure',
  beforePhoto: '/pothole_before.jpg',
  afterPhoto: '/pothole_after.jpg',
  beforeLabel: 'Reported Issue · City Center',
  afterLabel: 'Resolved & Audited · 36h SLA',
  resolutionNote: 'Geo-tagged photographic evidence certified by Municipal Assistant Engineer.',
}

function BeforeAfterSlider() {
  const [items, setItems] = useState([DEFAULT_SHOWCASE_ITEM])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [sliderPos, setSliderPos] = useState(50)
  const [isPaused, setIsPaused] = useState(false)
  const containerRef = useRef(null)
  const isDragging = useRef(false)

  // Fetch real resolved reports from the public showcase endpoint
  useEffect(() => {
    let isMounted = true
    const fetchRealShowcase = async () => {
      try {
        const res = await api.get('/api/public/resolved-showcase?limit=5')
        if (isMounted && res.data?.reports && res.data.reports.length > 0) {
          // Always keep the original / default image at position 0, followed by real reports
          setItems([DEFAULT_SHOWCASE_ITEM, ...res.data.reports])
        }
      } catch (err) {
        console.warn('Using default showcase items:', err.message)
      }
    }
    fetchRealShowcase()
    return () => { isMounted = false }
  }, [])

  // Auto-advancing carousel interval (6 seconds, pauses on hover / drag)
  useEffect(() => {
    if (items.length <= 1 || isPaused) return
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % items.length)
      setSliderPos(50) // Reset partition line for fresh view
    }, 6000)
    return () => clearInterval(timer)
  }, [items.length, isPaused])

  const currentItem = items[currentIndex] || DEFAULT_SHOWCASE_ITEM

  const handlePrev = (e) => {
    e.stopPropagation()
    setCurrentIndex((prev) => (prev === 0 ? items.length - 1 : prev - 1))
    setSliderPos(50)
  }

  const handleNext = (e) => {
    e.stopPropagation()
    setCurrentIndex((prev) => (prev + 1) % items.length)
    setSliderPos(50)
  }

  const handleMove = (clientX) => {
    if (!containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const rawX = clientX - rect.left
    const percentage = Math.max(0, Math.min(100, (rawX / rect.width) * 100))
    setSliderPos(percentage)
  }

  const handlePointerDown = (e) => {
    isDragging.current = true
    handleMove(e.clientX)
  }

  const triggerCelebration = () => {
    confetti({
      particleCount: 90,
      spread: 75,
      origin: { y: 0.65 },
      colors: ['#E65100', '#00875A', '#FFB300', '#0B2545', '#FFFFFF'],
    })
  }

  return (
    <div
      className="space-y-4"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* ── Carousel Card Frame ── */}
      <div
        ref={containerRef}
        onMouseDown={currentItem.beforePhoto && currentItem.afterPhoto ? handlePointerDown : undefined}
        onMouseUp={() => (isDragging.current = false)}
        onMouseLeave={() => (isDragging.current = false)}
        onMouseMove={(e) => isDragging.current && currentItem.beforePhoto && currentItem.afterPhoto && handleMove(e.clientX)}
        onTouchMove={(e) => e.touches[0] && currentItem.beforePhoto && currentItem.afterPhoto && handleMove(e.touches[0].clientX)}
        className={`group relative h-[420px] sm:h-[480px] w-full select-none overflow-hidden rounded-3xl glass-surface specular-rim ${currentItem.beforePhoto && currentItem.afterPhoto ? 'cursor-ew-resize' : ''} border border-white/20 shadow-2xl`}
      >
        {currentItem.beforePhoto && currentItem.afterPhoto ? (
          <>
            {/* Resolved / After layer (underneath base) */}
            <img
              key={`after-${currentItem.id}`}
              src={currentItem.afterPhoto}
              alt={currentItem.title ? `Resolved: ${currentItem.title}` : "Civic issue repaired and verified"}
              className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500"
            />

            {/* Top-Right Badge: RESOLVED */}
            <div className="absolute top-4 right-4 z-20 flex items-center gap-2 rounded-full glass-pill px-4 py-1.5 border border-emerald-400/50 bg-[#00875A]/60 text-emerald-100 shadow-xl backdrop-blur-md">
              <CheckCircle2 className="h-4 w-4 text-emerald-300 flex-shrink-0" />
              <span className="text-[11px] font-bold uppercase tracking-wider">
                {currentItem.afterLabel || 'Resolved & Audited'}
              </span>
            </div>

            {/* Reported / Before layer (clipped by sliderPos width) */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ width: `${sliderPos}%` }}
            >
              <img
                key={`before-${currentItem.id}`}
                src={currentItem.beforePhoto}
                alt={currentItem.title ? `Reported: ${currentItem.title}` : "Citizen reported issue"}
                className="absolute inset-0 h-full w-full max-w-none object-cover transition-opacity duration-500"
                style={{ width: containerRef.current ? `${containerRef.current.offsetWidth}px` : '100%' }}
              />

              {/* Top-Left Badge: REPORTED ISSUE */}
              <div className="absolute top-4 left-4 z-20 flex items-center gap-2 rounded-full glass-pill px-4 py-1.5 border border-amber-400/50 bg-black/80 text-amber-200 shadow-xl backdrop-blur-md">
                <AlertTriangle className="h-4 w-4 text-amber-400 flex-shrink-0" />
                <span className="text-[11px] font-bold uppercase tracking-wider">
                  {currentItem.beforeLabel || 'Reported Issue'}
                </span>
              </div>
            </div>

            {/* Partitioning Effect / Frosted Handle Bar */}
            <div
              className="absolute top-0 bottom-0 z-30 w-1 bg-gradient-to-b from-orange-400 via-white to-emerald-400 shadow-[0_0_20px_rgba(255,255,255,0.95)]"
              style={{ left: `${sliderPos}%` }}
            >
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex h-12 w-12 items-center justify-center rounded-full glass-elevated specular-rim text-white shadow-2xl group-hover:scale-110 transition-transform border border-amber-300/40">
                <SlidersHorizontal className="h-5 w-5 text-orange-400" />
              </div>
            </div>
          </>
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#0B2545] via-[#13335d] to-[#0d4a3a] flex flex-col items-center justify-center p-8 text-center">
            <div className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold uppercase tracking-wider mb-4">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              <span>{currentItem.afterLabel || 'Resolved & Audited'}</span>
            </div>
            <h4 className="font-display text-2xl sm:text-3xl font-bold text-white max-w-lg">
              {currentItem.title || currentItem.deptName || 'Civic Issue Resolved'}
            </h4>
            <p className="text-sm text-slate-300 mt-2 max-w-md">
              {currentItem.beforeLabel} · Privacy-protected public ledger (citizen photos remain restricted to municipal review).
            </p>
          </div>
        )}

        {/* Bottom Action & Certification Strip */}
        <div className="absolute bottom-4 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl glass-elevated p-3.5 sm:p-4 border border-white/15 backdrop-blur-xl">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500/20 text-orange-400 border border-orange-500/30 flex-shrink-0">
              <Radio className="h-4 w-4 animate-pulse" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white flex items-center gap-2 truncate">
                <span>{currentItem.cityName} • {currentItem.deptName || 'Public Works'}</span>
                <span className="text-[9px] font-mono text-emerald-400 border border-emerald-500/40 px-1.5 py-0.2 rounded bg-emerald-500/10 flex-shrink-0">
                  SLA VERIFIED
                </span>
              </p>
              <p className="text-[10px] text-slate-300 truncate mt-0.5">
                {currentItem.resolutionNote || 'Geo-tagged photographic evidence certified by Municipal Assistant Engineer'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              triggerCelebration()
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-orange-400/40 bg-gradient-to-r from-orange-500/30 to-amber-500/20 px-3.5 py-1.5 text-xs font-bold text-orange-200 transition hover:bg-orange-500/40 hover:scale-105 active:scale-95 shadow-lg flex-shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            <span>Celebrate Resolution</span>
          </button>
        </div>
      </div>

      {/* ── Carousel Bottom Navigation Indicators & Controls ── */}
      {items.length > 1 && (
        <div className="flex items-center justify-between px-2 pt-1">
          {/* Slide Indicator Pills */}
          <div className="flex items-center gap-2">
            {items.map((it, idx) => (
              <button
                key={it.id || idx}
                onClick={() => {
                  setCurrentIndex(idx)
                  setSliderPos(50)
                }}
                className={`transition-all duration-300 rounded-full ${idx === currentIndex
                  ? 'w-8 h-2.5 bg-gradient-to-r from-[#E65100] to-amber-400 shadow-[0_0_12px_rgba(230,81,0,0.8)]'
                  : 'w-2.5 h-2.5 bg-white/20 hover:bg-white/40'
                  }`}
                title={`Resolution proof #${idx + 1}`}
              />
            ))}
          </div>

          {/* Quick Counter & Manual Navigation Pills */}
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-slate-400 font-semibold">
              <span className="text-amber-400 font-bold">{currentIndex + 1}</span> / {items.length} Proofs
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrev}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition border border-white/10"
                title="Previous"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition border border-white/10"
                title="Next"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ── Live Status Cycling Text ───────────────────────── */
const liveStatuses = [
  'India Public Service Guarantee Commission Online',
  'Real-Time Municipal Telemetry Active Across Active Cities',
  'Citizen Grievance Resolution Under Statutory SLA',
  'Rule-Based Duplicate Issue Grouping Active Across ULBs',
]

function CyclingStatus() {
  const [index, setIndex] = useState(0)
  const [fade, setFade] = useState(true)
  useEffect(() => {
    const interval = setInterval(() => {
      setFade(false)
      setTimeout(() => {
        setIndex((i) => (i + 1) % liveStatuses.length)
        setFade(true)
      }, 300)
    }, 3500)
    return () => clearInterval(interval)
  }, [])
  return (
    <span
      className={`text-xs font-bold uppercase tracking-[.2em] text-amber-200 transition-all duration-300 ${fade ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1'
        }`}
    >
      {liveStatuses[index]}
    </span>
  )
}

/* ── Civic Hero Metrics ─────────────────────────────── */
function HeroStats() {
  const [liveStats, setLiveStats] = useState({ totalReports: null, resolutionRate: null })

  useEffect(() => {
    let active = true
    api.get('/api/public/transparency')
      .then((res) => {
        if (!active || !res.data) return
        const total = res.data.summary?.totalReports ?? res.data.totalReports ?? 0
        const resolved = res.data.summary?.resolvedReports ?? res.data.resolvedReports ?? 0
        const rate = total > 0 ? Math.round((resolved / total) * 100) : 0
        setLiveStats({ totalReports: total, resolutionRate: rate })
      })
      .catch(() => {})
    return () => { active = false }
  }, [])

  const totalReports = liveStats.totalReports
  const resolutionRate = liveStats.resolutionRate

  return (
    <div className="mt-12 grid max-w-xl grid-cols-3 rounded-3xl glass-surface specular-rim p-5 shadow-[0_20px_50px_rgba(0,0,0,0.6)] border border-white/15">
      <div className="pr-3 sm:pr-4">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </span>
          <p className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">Live</p>
        </div>
        <p className="mt-1 text-[10px] font-bold uppercase tracking-[.18em] text-slate-300">Civic Portal</p>
      </div>

      <div className="border-l border-white/15 px-3 sm:px-5">
        <div className="flex items-center gap-0.5">
          <p className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white tabular-nums">
            {totalReports !== null ? totalReports.toLocaleString('en-IN') : '—'}
          </p>
        </div>
        <p className="mt-1 text-[10px] font-bold uppercase tracking-[.18em] text-slate-300">Total Reports</p>
      </div>

      <div className="border-l border-white/15 pl-3 sm:pl-5">
        <div className="flex items-center gap-0.5">
          <p className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white tabular-nums">
            {resolutionRate !== null ? `${resolutionRate}%` : '—'}
          </p>
        </div>
        <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-amber-400 to-orange-500 transition-all duration-[1.2s] ease-out shadow-[0_0_10px_rgba(0,135,90,0.6)]"
            style={{ width: `${resolutionRate ?? 0}%` }}
          />
        </div>
        <p className="mt-1 text-[10px] font-bold uppercase tracking-[.18em] text-slate-300">Resolution Rate</p>
      </div>
    </div>
  )
}

const signals = [
  { label: 'Road Hazards', value: '142', color: 'bg-orange-400' },
  { label: 'Water & Leaks', value: '68', color: 'bg-cyan-400' },
  { label: 'Sanitation & Solid Waste', value: '91', color: 'bg-emerald-400' },
]

const steps = [
  {
    number: '01',
    title: 'Spot & Geo-Tag',
    body: 'Notice a pothole, overflow dump, or broken streetlight? Capture a geo-tagged photograph and pin the location. Location-based duplicate detection checks nearby open reports of the same category in your city.',
    icon: <MapPin className="h-6 w-6 text-orange-400" />,
  },
  {
    number: '02',
    title: 'Municipal SLA Routing',
    body: 'The report is automatically routed to your Urban Local Body (ULB) department with strict SLA binding clock timers (48–72 hours).',
    icon: <Building2 className="h-6 w-6 text-amber-400" />,
  },
  {
    number: '03',
    title: 'Photo Verification & Closure',
    body: 'Field staff upload timestamped completion evidence. If unsatisfied, citizens hold statutory rights to dispute and escalate directly to the Zonal Commissioner.',
    icon: <CheckCircle2 className="h-6 w-6 text-emerald-400" />,
  },
]

const DEFAULT_LIVE_REPORTS = [
  {
    id: 'CIV-JAL-DUP-1',
    title: 'Pothole breakdown',
    location: 'Jalandhar Municipal Corp',
    status: 'Reported',
    rawStatus: 'reported',
    tone: 'orange',
    time: 'Just now',
    ulb: 'Roads Dept',
  },
  {
    id: 'CIV-LUD-DUP-2',
    title: 'Commercial sanitation overflow',
    location: 'Ludhiana Municipal Corp',
    status: 'Crew Assigned',
    rawStatus: 'in_progress',
    tone: 'orange',
    time: '14 mins ago',
    ulb: 'Sanitation Dept',
  },
  {
    id: 'CIV-2026-20226',
    title: 'Illegal dumping',
    location: 'Jalandhar Municipal Corp',
    status: 'Verified Resolved',
    rawStatus: 'resolved',
    tone: 'green',
    time: '38 mins ago',
    ulb: 'Sanitation Dept',
  },
]

function formatRelativeTime(dateString) {
  if (!dateString) return 'Recent'
  const diffMs = Date.now() - new Date(dateString).getTime()
  const diffMins = Math.floor(diffMs / 60000)
  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  const diffHrs = Math.floor(diffMins / 60)
  if (diffHrs < 24) return `${diffHrs}h ago`
  return `${Math.floor(diffHrs / 24)}d ago`
}

function MapWheelHandler() {
  const map = useMap()

  useEffect(() => {
    const container = map.getContainer()
    if (!container) return

    let isThrottled = false

    const handleWheel = (e) => {
      // Always prevent page zoom (Ctrl + wheel) or page scrolling when over the map
      e.preventDefault()
      e.stopPropagation()

      if (isThrottled) return
      isThrottled = true

      // Detect zoom direction:
      // Note: On pinch-to-zoom (trackpads), browsers set e.ctrlKey=true and deltaY reflects pinch direction.
      // deltaY < 0 is zoom in (pinch out / scroll up)
      // deltaY > 0 is zoom out (pinch in / scroll down)
      const currentZoom = map.getZoom()
      const minZoom = map.getMinZoom() || 3
      const maxZoom = map.getMaxZoom() || 18

      if (e.deltaY < 0) {
        if (currentZoom < maxZoom) {
          map.setZoom(Math.min(maxZoom, currentZoom + 1), { animate: true })
        }
      } else if (e.deltaY > 0) {
        if (currentZoom > minZoom) {
          map.setZoom(Math.max(minZoom, currentZoom - 1), { animate: true })
        }
      }

      setTimeout(() => {
        isThrottled = false
      }, 100)
    }

    // Attach non-passive wheel listener directly to map container
    container.addEventListener('wheel', handleWheel, { passive: false, capture: true })

    return () => {
      container.removeEventListener('wheel', handleWheel, { capture: true })
    }
  }, [map])

  return null
}

function LiveTelemetryMap({ mapPins, activePoint }) {
  // Center roughly on active cluster
  const center = [31.15, 75.75]

  return (
    <div className="absolute inset-0 select-none" style={{ touchAction: 'none' }}>
      <MapContainer
        center={center}
        zoom={9}
        minZoom={3}
        maxZoom={18}
        zoomControl={false}
        attributionControl={false}
        scrollWheelZoom={false}
        dragging={true}
        touchZoom={true}
        doubleClickZoom={true}
        className="h-full w-full cursor-grab active:cursor-grabbing"
      >
        <MapWheelHandler />
        <ZoomControl position="bottomright" />
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          className="map-dark-tiles"
        />

        {mapPins.map((pin) => {
          const isSelected = activePoint && activePoint.id === pin.ticketId
          return (
            <CircleMarker
              key={pin.id || pin.ticketId}
              center={[pin.lat, pin.lng]}
              radius={isSelected ? 9 : 5}
              pathOptions={{
                color: isSelected ? '#ffffff' : (pin.tone || '#f59e0b'),
                fillColor: pin.tone || '#f59e0b',
                fillOpacity: 0.9,
                weight: isSelected ? 3 : 1.5,
              }}
            >
              <Tooltip direction="top" offset={[0, -6]} opacity={0.95}>
                <div className="text-xs font-sans">
                  <div className="font-bold text-slate-900">{pin.ticketId}</div>
                  <div className="text-slate-600">{pin.label} · {pin.city}</div>
                </div>
              </Tooltip>
            </CircleMarker>
          )
        })}
      </MapContainer>
    </div>
  )
}


const pathways = [
  {
    id: 'citizen',
    number: '01',
    roleTag: 'Citizen Experience',
    title: 'Citizen Redressal',
    tagline: 'Direct municipal agency with photo proof & statutory sign-off.',
    link: '/register',
    action: 'Enter Portal',
    stat: '100% Geo-Verified',
    statSub: 'Tamper-evident camera logs',
    icon: User,
    features: [
      'Pinpoint GPS logging with live camera capture',
      'Rule-Based duplicate grouping to fast-track municipal action',
      'Statutory 48-hour citizen dispute & escalation window',
    ],
  },
  {
    id: 'ledger',
    number: '02',
    roleTag: 'Public Transparency',
    title: 'Independent Ledger',
    tagline: 'Real-time telemetry, city SLAs & unfiltered municipal audit.',
    link: '/transparency',
    action: 'View Ledger',
    stat: 'Live City Telemetry',
    statSub: 'Live telemetry & SLA timers',
    icon: Activity,
    features: [
      'Unrestricted public inspection of active city SLA timers',
      'Metropolitan GIS heatmaps of localized civic friction',
      'Full open data transparency under Municipal SLA Framework',
    ],
  },
  {
    id: 'municipal',
    number: '03',
    roleTag: 'Field Operations',
    title: 'Municipal Command',
    tagline: 'Dispatch workflows for field teams, JEs & Commissioners.',
    link: '/login',
    action: 'Officer Access',
    stat: '48h Statutory SLA',
    statSub: 'Enforced SLA turnaround',
    icon: Building2,
    features: [
      'Automated zone routing and work-order assignment',
      'Verified before-and-after photo audit for ticket closure',
      'Automatic escalation to commissioner upon breach warnings',
    ],
  },
]

const chapters = [
  {
    label: 'The Signal',
    title: 'Notice the details.',
    body: 'A cracked manhole on GT Road. A quiet streetlight near a girls’ school. The everyday hazards that shape an Indian city are often the easiest for bureaucracy to neglect.',
    image: '/pothole_before.jpg',
  },
  {
    label: 'The Response',
    title: 'Make the invisible visible.',
    body: 'Nivaran gives every complaint an immutable geo-coordinate, an location-deduplicated urgency score, and statutory SLA accountability—so municipal teams must act.',
    image: '/hero_city_grid.jpg',
  },
  {
    label: 'The Outcome',
    title: 'Leave a better trace.',
    body: 'When a repair finishes, the resolution record remains public on the ledger. Progress transforms from an empty official promise into tangible, verified neighborhood proof.',
    image: '/pothole_after.jpg',
  },
]

const mapIncidents = [
  { position: [28.6358, 77.2249], label: 'Road hazard · Sector 18', tone: '#E65100' },
  { position: [28.6129, 77.2295], label: 'Main pipe surge · Zone 4', tone: '#06b6d4' },
  { position: [28.6042, 77.1911], label: 'Dark streetlight junction', tone: '#f59e0b' },
  { position: [28.6517, 77.1881], label: 'Solid waste overflow alert', tone: '#00875A' },
  { position: [28.5755, 77.2073], label: 'Storm drainage obstruction', tone: '#E65100' },
  { position: [28.6262, 77.2089], label: 'Open electrical feeder box', tone: '#dc2626' },
]

function CivicRadarMap() {
  return (
    <div className="landing-map-shell absolute inset-0">
      <MapContainer
        center={[28.6139, 77.209]}
        zoom={12}
        minZoom={11}
        maxZoom={14}
        zoomControl={false}
        attributionControl={false}
        dragging={false}
        scrollWheelZoom={false}
        doubleClickZoom={false}
        touchZoom={false}
        keyboard={false}
        className="h-full w-full"
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          className="map-dark-tiles"
        />
        <Polygon
          positions={[
            [28.668, 77.154],
            [28.674, 77.262],
            [28.594, 77.274],
            [28.558, 77.186],
          ]}
          pathOptions={{
            color: '#E65100',
            weight: 1.5,
            opacity: 0.8,
            fillColor: '#FF7A00',
            fillOpacity: 0.15,
          }}
        />
        <Circle
          center={[28.6139, 77.209]}
          radius={4400}
          pathOptions={{
            color: '#38bdf8',
            weight: 1,
            opacity: 0.45,
            fillOpacity: 0.05,
            fillColor: '#38bdf8',
          }}
        />
        <Circle
          center={[28.6139, 77.209]}
          radius={2200}
          pathOptions={{
            color: '#fb923c',
            weight: 1.2,
            opacity: 0.55,
            fillOpacity: 0.08,
            fillColor: '#fb923c',
          }}
        />
        {mapIncidents.map((incident) => (
          <CircleMarker
            key={incident.label + incident.position.join('-')}
            center={incident.position}
            radius={7}
            pathOptions={{
              color: '#ffffff',
              fillColor: incident.tone,
              fillOpacity: 1,
              weight: 2,
            }}
          >
            <Tooltip direction="top" offset={[0, -6]} opacity={0.95}>
              {incident.label}
            </Tooltip>
          </CircleMarker>
        ))}
      </MapContainer>

      {/* Map FX */}
      <div className="landing-map-vignette pointer-events-none absolute inset-0" />
      <div className="landing-map-scan pointer-events-none absolute left-1/2 top-1/2 h-[140%] w-[140%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-orange-400/30" />

      {/* Telemetry Capsule */}
      <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between text-[10px] font-bold uppercase tracking-[.18em] text-white/90">
        <span className="flex items-center gap-2 rounded-full glass-kesariya px-3.5 py-1.5 shadow-xl text-orange-200">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-orange-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-orange-400" />
          </span>
          <span>6 Active Signals In City Grid</span>
        </span>
        <span className="rounded-full glass-pill px-3.5 py-1.5 font-mono text-cyan-300 shadow-xl border border-cyan-400/30">
          28.6139° N · 77.2090° E
        </span>
      </div>
    </div>
  )
}

export default function Landing() {
  const { user, isAuthenticated, logout } = useAuth()
  const navigate = useNavigate()
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeReport, setActiveReport] = useState(0)
  const [activePathway, setActivePathway] = useState(0)
  const [activeChapter, setActiveChapter] = useState(0)
  const [civicUpdates, setCivicUpdates] = useState([])

  // Real live telemetry feed
  const [liveStream, setLiveStream] = useState(DEFAULT_LIVE_REPORTS)
  const [mapPins, setMapPins] = useState([])
  const [activeIncidentCount, setActiveIncidentCount] = useState(48)

  const isUserLoggedIn = Boolean(isAuthenticated() && user)
  const userPortalPath = isUserLoggedIn ? getRoleDashboard(user.role) : '/register'
  const userReportPath = isUserLoggedIn
    ? (user.role === 'citizen' ? '/citizen/report' : getRoleDashboard(user.role))
    : '/register'
  const userRoleLabel = isUserLoggedIn ? getRoleDisplayName(user.role) : ''

  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 100,
    damping: 30,
    restDelta: 0.001,
  })

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Fetch real live telemetry feed
  useEffect(() => {
    let isMounted = true
    const fetchLiveFeed = async () => {
      try {
        const res = await api.get('/api/public/live-feed')
        if (isMounted && res.data) {
          if (Array.isArray(res.data.triage) && res.data.triage.length > 0) {
            setLiveStream(res.data.triage.slice(0, 3))
          }
          if (Array.isArray(res.data.mapPins)) {
            setMapPins(res.data.mapPins)
          }
          if (typeof res.data.activeCount === 'number') {
            setActiveIncidentCount(res.data.activeCount)
          }
        }
      } catch (err) {
        // Fallback silently to mock reports on network disconnect
      }
    }

    fetchLiveFeed()
    // Poll every 15 seconds for fresh municipal dispatches
    const pollInterval = window.setInterval(fetchLiveFeed, 15000)
    return () => {
      isMounted = false
      window.clearInterval(pollInterval)
    }
  }, [])

  useEffect(() => {
    const streamLen = liveStream.length || 1
    const timer = window.setInterval(() => {
      setActiveReport((current) => (current + 1) % streamLen)
    }, 4000)
    return () => window.clearInterval(timer)
  }, [liveStream.length])

  // Fetch live Civic Atelier updates from DB (appended after static chapters)
  useEffect(() => {
    let isMounted = true
    api.get('/api/public/civic-updates')
      .then(res => {
        if (isMounted && Array.isArray(res.data?.updates)) {
          setCivicUpdates(res.data.updates)
        }
      })
      .catch(() => { }) // fail silently — static chapters always show
    return () => { isMounted = false }
  }, [])

  // DB-first: once defaults are seeded to DB, use DB records; fall back to static 3 only if DB is empty
  const allChapters = civicUpdates.length > 0 ? civicUpdates : chapters

  // Auto-rotate the Civic Atelier carousel every 6s
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const len = allChapters.length || 1
    const timer = window.setInterval(() => {
      setActiveChapter((prev) => (prev + 1) % len)
    }, 6000)
    return () => window.clearInterval(timer)
    // We intentionally only re-create the interval when the chapter count changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allChapters.length])

  return (
    <main className="landing-page relative min-h-screen overflow-x-hidden bg-[#060911] text-slate-100 selection:bg-orange-600 selection:text-white font-body">

      {/* ── Subtle Noise & Texture ─────────────────────────── */}
      <div className="landing-noise opacity-30" />

      {/* ── Top Sovereign Tricolor Accent Ribbon ───────────── */}
      <div className="fixed top-0 left-0 right-0 z-[90] h-[3.5px] grid grid-cols-3">
        <div className="bg-[#E65100]" />
        <div className="bg-white/90" />
        <div className="bg-[#00875A]" />
      </div>

      {/* ── Top Scroll Progress ────────────────────────────── */}
      <motion.div
        className="fixed top-[3.5px] left-0 right-0 z-[85] h-[2px] bg-gradient-to-r from-orange-500 via-amber-300 to-emerald-400 origin-left"
        style={{ scaleX }}
      />

      {/* ── Sovereign National Civic Header ────────────────── */}
      <header
        className={`fixed inset-x-0 top-[3.5px] z-50 transition-all duration-300 ${scrolled
          ? 'landing-nav-glass-scrolled py-3 shadow-[0_15px_40px_rgba(0,0,0,0.6)]'
          : 'landing-nav-glass py-4.5'
          }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-10">

          {/* Sovereign Brand Mark */}
          <Link to="/" className="flex items-center gap-3.5 group" aria-label="Nivaran National Portal">
            {/* Ashoka Chakra Motif Emblem */}
            <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E65100] via-[#FF7A00] to-[#E65100] font-display text-2xl font-black text-white shadow-[0_0_25px_rgba(230,81,0,0.5)] group-hover:scale-105 transition-transform border border-amber-300/40">
              <span>N</span>
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-500 border border-[#060911]" />
              </span>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-2xl font-black tracking-tight text-white">
                  Nivaran<span className="text-[#FF7A00]">.</span>
                </span>
                <span className="rounded-md border border-orange-400/40 bg-orange-500/15 px-2 py-0.5 text-[9px] font-bold text-amber-300 uppercase tracking-widest font-mono">
                  N • N
                </span>
              </div>
              <p className="text-[10px] uppercase tracking-wider text-slate-300 font-semibold flex items-center gap-1.5">
                <span>National Civic Issue Resolution Platform</span>
                <span className="text-orange-400">·</span>
                <span className="text-emerald-400">SLA</span>
              </p>
            </div>
          </Link>

          {/* Navigation Links */}
          <nav className="hidden items-center gap-1 rounded-full glass-pill p-1.5 md:flex border border-white/15">
            <a
              href="#how-it-works"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/15 hover:text-white"
            >
              How It Works
            </a>
            <a
              href="#evidence"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/15 hover:text-white"
            >
              Ground Proof
            </a>
            <a
              href="#chapters"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/15 hover:text-white"
            >
              Civic Atelier
            </a>
            <a
              href="#pathways"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/15 hover:text-white"
            >
              ULB Portals
            </a>
            <Link
              to="/about"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/15 hover:text-white"
            >
              About
            </Link>
            <Link
              to="/contact"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/15 hover:text-white"
            >
              Contact
            </Link>
            <Link
              to="/transparency"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20 hover:text-amber-100 flex items-center gap-1.5"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              Public Ledger
            </Link>
          </nav>

          {/* CTAs */}
          <div className="flex items-center gap-3">
            {isUserLoggedIn ? (
              <div className="flex items-center gap-2 sm:gap-3">
                <Link
                  to={userPortalPath}
                  className="group relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-gradient-to-r from-[#E65100] via-[#FF7A00] to-[#E65100] px-4 sm:px-5 py-2 text-xs font-bold text-white shadow-[0_0_25px_rgba(230,81,0,0.4)] transition hover:scale-105 hover:shadow-[0_0_35px_rgba(230,81,0,0.6)] active:scale-95 border border-amber-300/40"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Go to {userRoleLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </Link>

                <button
                  onClick={() => {
                    logout()
                    navigate('/')
                  }}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-rose-400 hover:bg-rose-500/10 border border-white/10 transition"
                  title="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout</span>
                </button>
              </div>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden sm:inline-flex rounded-full px-4 py-2 text-xs font-bold text-slate-200 transition hover:text-white hover:bg-white/10"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="group relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-gradient-to-r from-[#E65100] via-[#FF7A00] to-[#E65100] px-5 py-2.5 text-xs font-bold text-white shadow-[0_0_25px_rgba(230,81,0,0.4)] transition hover:scale-105 hover:shadow-[0_0_35px_rgba(230,81,0,0.6)] active:scale-95 border border-amber-300/40"
                >
                  <span>Report Issue</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </Link>
              </>
            )}
            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMenuOpen(!menuOpen)}
              className="flex h-10 w-10 flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/20 bg-white/5 md:hidden"
            >
              <span className={`h-0.5 w-4 bg-white transition ${menuOpen ? 'translate-y-1.5 rotate-45' : ''}`} />
              <span className={`h-0.5 w-4 bg-white transition ${menuOpen ? 'opacity-0' : ''}`} />
              <span className={`h-0.5 w-4 bg-white transition ${menuOpen ? '-translate-y-1.5 -rotate-45' : ''}`} />
            </button>
          </div>

        </div>

        {/* Mobile menu dropdown */}
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-t border-white/10 bg-[#060911]/95 backdrop-blur-2xl md:hidden px-6 py-4 space-y-3"
            >
              <a
                href="#how-it-works"
                onClick={() => setMenuOpen(false)}
                className="block text-sm font-semibold text-slate-200 py-2 border-b border-white/10"
              >
                How It Works
              </a>
              <a
                href="#evidence"
                onClick={() => setMenuOpen(false)}
                className="block text-sm font-semibold text-slate-200 py-2 border-b border-white/10"
              >
                Resolution Ground Proof
              </a>
              <a
                href="#chapters"
                onClick={() => setMenuOpen(false)}
                className="block text-sm font-semibold text-slate-200 py-2 border-b border-white/10"
              >
                Civic Atelier
              </a>
              <a
                href="#pathways"
                onClick={() => setMenuOpen(false)}
                className="block text-sm font-semibold text-slate-200 py-2 border-b border-white/10"
              >
                Municipal & Citizen Portals
              </a>
              <Link
                to="/about"
                onClick={() => setMenuOpen(false)}
                className="block text-sm font-semibold text-slate-200 py-2 border-b border-white/10"
              >
                About Nivaran
              </Link>
              <Link
                to="/contact"
                onClick={() => setMenuOpen(false)}
                className="block text-sm font-semibold text-slate-200 py-2 border-b border-white/10"
              >
                Contact & Inquiries
              </Link>
              <Link
                to="/transparency"
                onClick={() => setMenuOpen(false)}
                className="block text-sm font-semibold text-amber-300 py-2 border-b border-white/10"
              >
                Public Transparency Ledger
              </Link>
              <div className="pt-2 flex items-center justify-between">
                {isUserLoggedIn ? (
                  <>
                    <button
                      onClick={() => {
                        logout()
                        setMenuOpen(false)
                        navigate('/')
                      }}
                      className="text-xs font-bold uppercase tracking-wider text-rose-400"
                    >
                      Sign Out
                    </button>
                    <Link
                      to={userPortalPath}
                      onClick={() => setMenuOpen(false)}
                      className="rounded-full bg-[#E65100] px-4 py-2 text-xs font-bold text-white shadow-lg shadow-orange-500/30"
                    >
                      My Dashboard →
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      to="/login"
                      onClick={() => setMenuOpen(false)}
                      className="text-xs font-bold uppercase tracking-wider text-slate-300"
                    >
                      Sign In
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setMenuOpen(false)}
                      className="rounded-full bg-[#E65100] px-4 py-2 text-xs font-bold text-white"
                    >
                      Join Nivaran
                    </Link>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* ── Sub-Header Sovereign Telemetry Ribbon ─────────────*/}
      <div className={`fixed inset-x-0 z-40 hidden border-y border-white/10 bg-[#0B2545]/45 px-5 py-2 text-[10px] font-bold uppercase tracking-[.2em] text-slate-300 backdrop-blur-2xl lg:block transition-all duration-300 ${scrolled ? 'top-[64px] shadow-lg bg-[#0B2545]/60' : 'top-[76px] shadow-sm'
        }`}>
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-white">National Civic Redressal Infrastructure (India Right to Service Act Enforced)</span>
          </div>
          <div className="flex items-center gap-6">
            <span className="flex items-center gap-1.5 text-amber-300">
              <Activity className="h-3.5 w-3.5" /> Live City Grid
            </span>
            <span className="flex items-center gap-1.5 text-slate-200">
              <Users2 className="h-3.5 w-3.5" /> 8,420 Citizens Registered
            </span>
            <span className="text-emerald-300 font-mono">SLA: 48–72H STATUTORY ESCALATION</span>
          </div>
        </div>
      </div>

      {/* ── Hero Section (Cinematic Indian Urban Context) ────── */}
      <section id="top" className="relative isolate min-h-[900px] overflow-hidden pt-40 pb-24 lg:min-h-[960px] lg:pt-48">

        {/* Real-World Background Imagery */}
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <img
            src="/hero.jpg"
            alt="Indian metropolitan civic infrastructure illuminated at dusk"
            className="hero-bg-image h-full w-full object-cover object-center opacity-60 filter contrast-115 brightness-95"
          />
          {/* Deep Sovereign Scrims */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#060911]/98 via-[#060911]/85 to-[#060911]/50" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#060911] via-transparent to-[#060911]/70" />
          <div className="hero-scanline absolute inset-0" />
        </div>

        {/* Ambient Warm Kesariya & Sovereign Glows */}
        <div className="pointer-events-none absolute -top-40 left-[12%] h-[600px] w-[600px] rounded-full bg-gradient-to-br from-[#E65100]/25 via-amber-600/15 to-transparent blur-[140px]" />
        <div className="pointer-events-none absolute top-20 right-[5%] h-[650px] w-[650px] rounded-full bg-gradient-to-bl from-[#00875A]/20 via-[#0B2545]/30 to-transparent blur-[140px]" />

        {/* Grid Overlay */}
        <div className="landing-grid absolute inset-0 opacity-20 pointer-events-none" />

        {/* Hero Grid Container */}
        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-8">

            {/* Left Content Column */}
            <div className="lg:col-span-7">

              {/* Sovereign National Pill */}
              <div className="mb-7 inline-flex items-center gap-3 rounded-full glass-kesariya px-4 py-2 shadow-[0_0_30px_rgba(230,81,0,0.3)]">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-orange-400 opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-orange-500" />
                </span>
                <CyclingStatus />
                <span className="rounded-full bg-orange-600/30 px-2.5 py-0.5 text-[9px] font-mono font-bold text-amber-200 border border-orange-500/40">
                  SLA-2026
                </span>
              </div>

              {/* Tagline Headline */}
              <h1 className="font-display text-5xl font-extrabold leading-[.96] tracking-[-.04em] text-white sm:text-7xl lg:text-[6.2rem]">
                Report it.<br />
                <span className="bg-gradient-to-r from-slate-100 via-slate-300 to-slate-400 bg-clip-text text-transparent">
                  Track it.{' '}
                </span>
                <span className="relative inline-block bg-gradient-to-r from-amber-300 via-orange-400 to-amber-200 bg-clip-text text-transparent drop-shadow-[0_0_40px_rgba(230,81,0,0.5)]">
                  Nivaran — Resolved.
                  <span className="absolute -bottom-2 left-0 right-0 h-1.5 bg-gradient-to-r from-[#E65100] to-transparent rounded-full" />
                </span>
              </h1>

              {/* English Subtitle */}
              <p className="mt-4 text-sm sm:text-base font-bold text-amber-400 font-mono">
                Report, Track & Resolve
              </p>

              {/* Mission Statement */}
              <p className="mt-6 max-w-xl text-base leading-8 text-slate-300 sm:text-lg font-normal">
                A multi-tenant municipal platform for Indian citizens to report broken roads, garbage dumps, contaminated water lines, and dark streetlights with photo proof and GPS coordinates. Directly connected to cities engineers with legally enforceable SLA resolution deadlines.
              </p>

              {/* Action Buttons */}
              <div className="mt-10 flex flex-wrap items-center gap-4">
                <Link
                  to={userReportPath}
                  className="group relative inline-flex items-center gap-2.5 overflow-hidden rounded-full bg-gradient-to-r from-[#E65100] via-[#FF7A00] to-[#E65100] px-8 py-4 text-sm font-bold text-white shadow-[0_0_35px_rgba(230,81,0,0.5)] transition-all hover:scale-105 hover:shadow-[0_0_50px_rgba(230,81,0,0.7)] active:scale-95 border border-amber-300/40"
                >
                  <MapPin className="h-4 w-4" />
                  <span>
                    {isUserLoggedIn
                      ? (user.role === 'citizen' ? 'Report An Issue' : `Enter ${userRoleLabel}`)
                      : 'Report An Issue'}
                  </span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1.5" />
                </Link>

                <a
                  href="#evidence"
                  className="inline-flex items-center gap-2 rounded-full glass-elevated px-7 py-4 text-sm font-semibold text-white transition hover:border-amber-400/60 hover:text-amber-200"
                >
                  <Eye className="h-4 w-4 text-amber-300" />
                  <span>Inspect Ground Evidence</span>
                </a>

                <Link
                  to="/transparency"
                  className="hidden sm:inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300 hover:text-amber-300 transition ml-2"
                >
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>View Public City Ledger</span>
                </Link>
              </div>

              {/* Hero Stats */}
              <HeroStats />
            </div>

            {/* Right Column: City GIS Radar HUD */}
            <div className="relative lg:col-span-5">
              <div className="relative h-[530px] w-full overflow-hidden rounded-[2.5rem] glass-elevated specular-rim border border-orange-500/30">
                <CivicRadarMap />

                {/* Top Radar Bar */}
                <div className="absolute left-5 right-5 top-5 flex items-center justify-between pointer-events-none z-10">
                  <div className="flex items-center gap-2 rounded-full glass-kesariya px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-100 shadow-xl">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-orange-400 opacity-75" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-orange-400" />
                    </span>
                    <span>Municipal City GIS Monitor</span>
                  </div>

                  <div className="flex items-center gap-1.5 rounded-full glass-pill border-emerald-400/40 px-3 py-1 text-[9px] font-mono font-medium text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>ULB ONLINE</span>
                  </div>
                </div>

                {/* Bottom HUD metrics strip */}
                <div className="absolute bottom-5 left-5 right-5 z-10 grid grid-cols-3 gap-2.5 text-[10px]">
                  {signals.map((signal) => (
                    <div
                      key={signal.label}
                      className="group relative overflow-hidden rounded-2xl glass-elevated p-3 transition-all hover:border-amber-400/50 shadow-xl"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className={`block h-1.5 w-6 rounded-full ${signal.color}`} />
                        <span className="font-mono text-[9px] text-slate-300 uppercase font-bold">CITY GRID</span>
                      </div>
                      <strong className="block text-xl font-bold font-display text-white tracking-tight">
                        {signal.value}
                      </strong>
                      <span className="text-[11px] text-slate-300 font-medium">{signal.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Floating Response Dispatch Pill */}
              <motion.div
                whileHover={{ scale: 1.05 }}
                className="absolute -bottom-6 -left-6 z-20 rounded-3xl glass-kesariya p-4 shadow-[0_25px_50px_rgba(0,0,0,0.8)] specular-rim border border-amber-400/40"
              >
                <div className="flex items-center gap-2.5">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-orange-400 opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-orange-500" />
                  </span>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-amber-200">
                    Municipal Rapid Response Squad
                  </p>
                </div>
                <p className="mt-1 font-mono text-sm font-bold text-white">Squad 05 · En Route (ETA 04m)</p>
                <div className="mt-1.5 flex items-center gap-2 text-[10px] text-slate-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <span>Sector 18 · Pothole Surface Cold-Mix Patch</span>
                </div>
              </motion.div>
            </div>

          </div>
        </div>
      </section>

      {/* ── Statutory Sovereign Banner Strip ────────────────── */}
      <div className="overflow-hidden border-y border-white/10 bg-[#07111f] py-3.5 text-[10px] font-bold uppercase tracking-[.25em] text-slate-300">
        <div className="landing-ticker-track flex min-w-max gap-12">
          <span className="text-amber-400">Municipal SLA & Accountability Framework</span>
          <span>•</span>
          <span className="text-white">TIME-BOUND GRIEVANCE REDRESSAL (SEC-7)</span>
          <span>•</span>
          <span className="text-emerald-400">GEO-TAGGED BEFORE & AFTER PHOTO AUDIT</span>
          <span>•</span>
          <span className="text-amber-400">Rule-Based DUPLICATE SUPPRESSION</span>
          <span>•</span>
          <span className="text-white">PUBLIC CITIZEN CHARTER COMPLIANCE</span>
          <span>•</span>
          <span className="text-emerald-400">ZERO GHOST TICKETS</span>
        </div>
      </div>

      {/* ── Section 1: The 3-Step Civic Loop (Light Alabaster Contrast) ───────────────── */}
      <section id="how-it-works" className="relative py-28 sm:py-36 bg-[#F8FAFC] text-slate-800 border-y border-slate-200/80 overflow-hidden">
        {/* Soft Light Atmosphere & Dot Matrix */}
        <div className="landing-light-grid absolute inset-0 opacity-40 pointer-events-none" />
        <div className="pointer-events-none absolute -top-40 right-[10%] h-[500px] w-[500px] rounded-full bg-gradient-to-br from-orange-200/40 via-amber-100/30 to-transparent blur-[120px]" />
        <div className="pointer-events-none absolute -bottom-40 left-[5%] h-[500px] w-[500px] rounded-full bg-gradient-to-tr from-sky-100/50 via-emerald-100/30 to-transparent blur-[120px]" />

        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 z-10">

          <div className="mb-6 inline-flex items-center gap-2.5 rounded-full landing-light-kesariya px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-[#9A3412] shadow-sm">
            <Radio className="h-3.5 w-3.5 text-[#EA580C] animate-pulse" />
            <span>The Nivaran Resolution Engine</span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-16">
            <div>
              <h2 className="font-display text-4xl sm:text-6xl font-extrabold tracking-tight text-[#0F172A] max-w-2xl leading-tight">
                From <span className="text-slate-400">"someone should fix it"</span> to{' '}
                <span className="bg-gradient-to-r from-[#EA580C] via-[#C2410C] to-[#B45309] bg-clip-text text-transparent">
                  statutory resolution.
                </span>
              </h2>
            </div>
            <p className="max-w-md text-sm sm:text-base text-slate-600 leading-relaxed font-medium">
              We eliminate administrative black holes. Every issue is logged with verified GPS, matched by Rule-Based, and audited through statutory municipal workflows under the Right to Service Act.
            </p>
          </div>

          {/* 3 Step Cards - Light Luxe Specular Styling */}
          <div className="grid gap-6 sm:grid-cols-3">
            {steps.map((st) => (
              <TiltGlassCard key={st.number} lightTheme={true} className="p-8 group h-full flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-8">
                    <span className="font-mono text-xs font-bold text-[#EA580C] bg-orange-500/10 px-3 py-1 rounded-xl border border-orange-400/30 shadow-2xs">
                      STEP {st.number}
                    </span>
                    <div className="h-11 w-11 rounded-2xl landing-light-pill flex items-center justify-center transition-transform group-hover:scale-110 shadow-xs border border-slate-200">
                      {st.icon}
                    </div>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-[#0F172A] mb-1">{st.title}</h3>
                  <p className="text-xs font-bold text-[#EA580C] font-mono mb-4">{st.Indiai}</p>
                  <p className="text-sm text-slate-600 leading-relaxed font-normal">{st.body}</p>
                </div>
                <div className="mt-8 pt-4 border-t border-slate-200/80 flex items-center justify-between text-xs font-semibold text-slate-500 group-hover:text-[#EA580C] transition">
                  <span>Tracked SLA Timeline</span>
                  <ChevronRight className="h-4 w-4" />
                </div>
              </TiltGlassCard>
            ))}
          </div>

        </div>
      </section>

      {/* ── Section 2: Ground Proof (Before/After Slider) ──── */}
      <section id="evidence" className="relative py-28 sm:py-36 bg-gradient-to-b from-transparent via-[#081220] to-transparent">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="grid lg:grid-cols-12 gap-12 items-center">

            {/* Left Narrative */}
            <div className="lg:col-span-5">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full glass-pill px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300 border border-emerald-400/40">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span>Ground Truth Verification</span>
              </div>
              <h2 className="font-display text-4xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight">
                Inspect Real Civic Work in your city.
              </h2>
              <p className="mt-6 text-base text-slate-300 leading-relaxed">
                Slide to compare the citizen's initial damage report against the verified completion photograph submitted by the municipal field squad. In Nivaran, tickets cannot be closed without an audited after-photo and GPS verification.
              </p>

              <div className="mt-8 space-y-4">
                <div className="flex items-start gap-3 rounded-2xl glass-elevated p-4">
                  <div className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-orange-500/20 text-orange-400 font-mono text-xs font-bold">
                    ✓
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">Geo-Coordinates & EXIF Validation</h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Both before and after photos are audited against physical proximity to prevent ghost closures.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl glass-elevated p-4">
                  <div className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400 font-mono text-xs font-bold">
                    ✓
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">Statutory Citizen Dispute Window</h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      If the fix is substandard, the citizen can reject resolution within 48 hours to escalate directly to the Commissioner.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-10">
                <Link
                  to="/transparency"
                  className="inline-flex items-center gap-2 text-sm font-bold text-amber-300 hover:text-amber-200 transition"
                >
                  <span>Explore the full transparency ledger</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Right Slider */}
            <div className="lg:col-span-7">
              <BeforeAfterSlider />
            </div>

          </div>
        </div>
      </section>

      {/* ── Section 3: Live Municipal Feed (Light Telemetry Theme) ── */}
      <section id="pulse" className="relative py-28 sm:py-36 bg-[#F8FAFC] border-y border-slate-200/90 landing-light-grid overflow-hidden">
        {/* Soft pastel ambient warmth */}
        <div className="pointer-events-none absolute bottom-10 right-1/4 h-80 w-80 rounded-full bg-emerald-200/20 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-14">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-cyan-900 bg-cyan-50/90 border border-cyan-300/80 shadow-sm backdrop-blur-md">
                <Activity className="h-3.5 w-3.5 text-cyan-600 animate-pulse" />
                <span>Live Municipal Telemetry</span>
              </div>
              <h2 className="font-display text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight">
                Real-Time City Redressal Stream
              </h2>
              <p className="mt-3 text-base text-slate-600 max-w-xl">
                Real-time telemetric dispatch link streaming live field triage, automated route assignments, and city-level SLA resolution updates.
              </p>
            </div>
            <div className="flex items-center gap-2.5 text-xs font-semibold text-emerald-800 bg-emerald-50 px-3.5 py-1.5 rounded-full border border-emerald-200 shadow-sm w-fit">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
              </span>
              <span>Connected to ULB Dispatch API</span>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">

            {/* GIS Sector Monitor - Real Leaflet Telemetry Map */}
            <div className="relative min-h-[480px] overflow-hidden rounded-3xl lg:col-span-7 shadow-[0_20px_50px_rgba(15,23,42,0.12)] border border-slate-200 bg-slate-900">
              {/* Interactive / Live Leaflet Map */}
              <LiveTelemetryMap mapPins={mapPins} activePoint={liveStream[activeReport]} />
            </div>

            {/* Live Triage Stream - Crisp Light Luxe Card */}
            <div className="rounded-3xl landing-light-surface p-6 sm:p-8 lg:col-span-5 shadow-[0_20px_50px_rgba(15,23,42,0.08)] border border-slate-200/90 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between border-b border-slate-200/80 pb-4 mb-4">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-cyan-500 animate-ping" />
                    <p className="text-sm font-bold text-slate-900">Active City Triage Stream</p>
                  </div>
                  <span className="font-mono text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded uppercase tracking-wider">
                    REAL-TIME UPDATES
                  </span>
                </div>

                <div className="space-y-3">
                  {liveStream.map((report, index) => (
                    <button
                      type="button"
                      key={report.id || index}
                      onClick={() => setActiveReport(index)}
                      className={`w-full text-left rounded-2xl p-4 transition-all border ${activeReport === index
                        ? 'bg-white border-orange-400/60 shadow-[0_8px_20px_rgba(249,115,22,0.12)] ring-1 ring-orange-400/30'
                        : 'bg-white/60 border-slate-200/80 hover:bg-white hover:border-slate-300 shadow-sm'
                        }`}
                    >
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-mono font-bold text-orange-600">{report.id}</span>
                        <span className="text-[10px] font-medium text-slate-500">
                          {typeof report.time === 'string' && report.time.includes('ago')
                            ? report.time
                            : formatRelativeTime(report.time)}
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 line-clamp-1">{report.title}</h4>
                      {report.description && (
                        <p className="text-xs text-slate-600 line-clamp-1 mt-0.5 mb-1 italic">
                          "{report.description}"
                        </p>
                      )}
                      <p className="text-xs text-slate-500 mt-1 flex items-center justify-between">
                        <span className="flex items-center gap-1.5 truncate max-w-[200px]">
                          <MapPin className="h-3 w-3 text-slate-400 shrink-0" />
                          <span className="truncate">{report.location}</span>
                        </span>
                        <span className="font-mono text-[10px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded shrink-0">
                          {report.ulb}
                        </span>
                      </p>
                      <div className="mt-3 flex items-center justify-between">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${report.tone === 'orange'
                            ? 'bg-orange-50 text-orange-700 border border-orange-200'
                            : report.tone === 'cyan'
                              ? 'bg-cyan-50 text-cyan-800 border border-cyan-200'
                              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            }`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
                          {report.status}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <Link
                to={userReportPath}
                className="mt-6 flex items-center justify-between rounded-xl bg-gradient-to-r from-orange-500/10 to-amber-500/10 border border-orange-300/40 px-4 py-3 text-xs font-bold text-orange-700 transition hover:bg-orange-500/15 shadow-sm"
              >
                <span>{isUserLoggedIn ? 'Open your live dashboard' : 'Report an issue in your city'}</span>
                <ArrowRight className="h-4 w-4 text-orange-600" />
              </Link>
            </div>

          </div>
        </div>
      </section>

      {/* ── Section 4: A Civic Atelier (The Nivaran Journal) ── */}
      <section id="chapters" className="relative min-h-[780px] overflow-hidden bg-black transition-all duration-1000 sm:min-h-[900px]">
        {allChapters.map((chapter, index) => (
          <img
            key={chapter._id || chapter.id || `${chapter.label}-${index}`}
            src={chapter.image}
            alt={chapter.title}
            className={`absolute inset-0 h-full w-full object-cover transition-all duration-[1400ms] ${activeChapter === index ? 'scale-100 opacity-100' : 'scale-110 opacity-0 pointer-events-none'
              }`}
          />
        ))}

        <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/60 to-black/30" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/40" />

        <div className="relative mx-auto flex min-h-[780px] max-w-7xl flex-col justify-between px-5 py-16 sm:min-h-[900px] sm:px-8 sm:py-24 lg:px-10 z-10">

          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[.25em] text-white/70">
            <span className="flex items-center gap-4">
              <span className="font-mono text-amber-400 bg-orange-500/20 px-2.5 py-0.5 rounded-lg border border-orange-400/30">
                04
              </span>
              <span className="h-px w-12 bg-orange-400/50" />
              <span className="text-white">A Civic Atelier</span>
            </span>
            <span className="hidden sm:flex items-center gap-2 text-slate-400">
              <BookOpen className="h-3.5 w-3.5 text-amber-400" />
              <span>The Nivaran Journal · 2026 Sovereign Edition</span>
            </span>
          </div>

          <div className="grid gap-12 lg:grid-cols-[1fr_320px] lg:items-end">

            <div className="max-w-2xl text-white">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-orange-400/40 bg-orange-500/10 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-300 backdrop-blur-md">
                <span className="h-1.5 w-1.5 rounded-full bg-orange-400 animate-ping" />
                <span>{allChapters[activeChapter]?.label}</span>
              </div>

              <h2
                key={allChapters[activeChapter]?.title}
                className="font-serif text-5xl font-normal leading-[.98] tracking-[-.04em] sm:text-7xl lg:text-[6.2rem] text-white"
              >
                {allChapters[activeChapter]?.title}
              </h2>

              <p className="mt-8 max-w-md text-base leading-relaxed text-white/80 sm:text-lg">
                {allChapters[activeChapter]?.body}
              </p>

              {/* Optional tag badge (from DB civic updates) */}
              {allChapters[activeChapter]?.tag && (
                <div className="mt-4">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 border border-amber-400/30 text-amber-200 uppercase tracking-wider">
                    {allChapters[activeChapter].tag}
                  </span>
                </div>
              )}

              {/* Optional external link (from DB civic updates) */}
              {allChapters[activeChapter]?.link && (
                <a
                  href={allChapters[activeChapter].link}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.18em] text-amber-300 hover:text-white transition"
                >
                  <span>{allChapters[activeChapter].linkText || 'Read More'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              )}

              <div className="mt-10 flex items-center gap-4">
                <Link
                  to="/register"
                  className="group inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 px-6 py-3.5 text-xs font-bold uppercase tracking-[.18em] text-white backdrop-blur-xl transition hover:bg-[#E65100] hover:text-white hover:border-orange-500 hover:scale-105"
                >
                  <span>Begin your report</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </Link>
                <Link
                  to="/transparency"
                  className="text-xs font-bold uppercase tracking-[.18em] text-amber-300 hover:text-white transition"
                >
                  View Public Ledger →
                </Link>
              </div>

              {/* Modern Carousel Controls */}
              <div className="mt-8 pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  {allChapters.map((chapter, index) => (
                    <button
                      key={chapter._id || chapter.id || `${chapter.label}-${index}`}
                      type="button"
                      onClick={() => setActiveChapter(index)}
                      aria-label={`Go to ${chapter.label}`}
                      className={`h-2 rounded-full transition-all duration-300 ${
                        activeChapter === index
                          ? 'w-8 bg-gradient-to-r from-[#E65100] to-amber-400 shadow-[0_0_12px_rgba(230,81,0,0.6)]'
                          : 'w-2 bg-white/25 hover:bg-white/50'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-slate-400">
                    <strong className="text-amber-300">{String(activeChapter + 1).padStart(2, '0')}</strong> / {String(allChapters.length).padStart(2, '0')}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveChapter((prev) => (prev - 1 + allChapters.length) % allChapters.length)}
                      aria-label="Previous chapter"
                      className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center transition-all hover:scale-105 active:scale-95 backdrop-blur-md"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveChapter((prev) => (prev + 1) % allChapters.length)}
                      aria-label="Next chapter"
                      className="w-10 h-10 rounded-full bg-gradient-to-br from-[#E65100] to-[#FF7A00] hover:brightness-110 text-white flex items-center justify-center shadow-[0_6px_18px_rgba(230,81,0,0.35)] transition-all hover:scale-105 active:scale-95"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ── Section 5: Multi-Tenant Stakeholder Pathways (Refined Architectural Light Gallery) ────── */}
      <section id="pathways" className="relative py-28 sm:py-36 bg-[#F8FAFC] text-slate-900 border-t border-slate-200/90 overflow-hidden">
        {/* Soft Background Accents */}
        <div className="landing-light-grid absolute inset-0 opacity-40 pointer-events-none" />
        <div className="pointer-events-none absolute top-10 left-[15%] h-[460px] w-[460px] rounded-full bg-gradient-to-br from-amber-100/50 to-orange-100/30 blur-[130px]" />
        <div className="pointer-events-none absolute bottom-10 right-[10%] h-[500px] w-[500px] rounded-full bg-gradient-to-tl from-orange-100/35 via-amber-50/30 to-transparent blur-[140px]" />

        <div className="relative mx-auto max-w-7xl px-5 sm:px-8 lg:px-10 z-10">

          {/* Section Header */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-16">
            <div className="max-w-2xl">
              <div className="mb-4 inline-flex items-center gap-2.5 rounded-full border border-orange-200 bg-orange-50/80 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-orange-800 shadow-sm backdrop-blur-md">
                <Layers className="h-3.5 w-3.5 text-[#E65100]" />
                <span>Multi-Tenant Architecture</span>
                <span className="h-1 w-1 rounded-full bg-orange-400" />
                <span className="text-[10px] text-orange-700/80 font-mono">3 DEDICATED DOMAINS</span>
              </div>
              <h2 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-[1.08]">
                Sovereign Portals For{' '}
                <span className="bg-gradient-to-r from-[#E65100] via-[#FF7A00] to-amber-600 bg-clip-text text-transparent">
                  Every Civic Stakeholder.
                </span>
              </h2>
            </div>
            <div className="lg:max-w-md">
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-normal">
                Nivaran eliminates administrative friction with tailored operational environments—giving citizens verified agency, the public radical transparency, and field squads sovereign dispatch tools.
              </p>
              <div className="mt-4 flex items-center gap-4 text-xs font-mono text-slate-500">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  Zero Shared Credentials
                </span>
                <span className="text-slate-300">•</span>
                <span>Role-Based Access</span>
              </div>
            </div>
          </div>

          {/* Modern Minimal Architectural Cards Grid */}
          <div className="grid gap-6 lg:grid-cols-3 items-stretch">
            {pathways.map((pw) => {
              const Icon = pw.icon
              const dynamicLink = isUserLoggedIn
                ? (pw.link === '/transparency' ? '/transparency' : userPortalPath)
                : pw.link

              return (
                <div
                  key={pw.id}
                  className="group relative flex flex-col justify-between rounded-2xl bg-white border border-slate-200/90 shadow-[0_2px_12px_-2px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_16px_32px_-8px_rgba(15,23,42,0.08)]"
                >
                  <div className="p-7 sm:p-8 flex-1 flex flex-col justify-between">
                    <div>
                      {/* Top Row: Icon + Role Tag + Domain Index */}
                      <div className="flex items-center justify-between pb-5 border-b border-slate-100 mb-6">
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-50 border border-slate-200/80 text-slate-700 shadow-2xs transition-all duration-300 group-hover:bg-[#E65100] group-hover:text-white group-hover:border-[#E65100]">
                            <Icon className="h-5 w-5 stroke-[1.8]" />
                          </div>
                          <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold tracking-wide text-slate-600 bg-slate-50 border border-slate-200/70">
                            {pw.roleTag}
                          </span>
                        </div>
                        <span className="font-mono text-xs font-semibold text-slate-400">
                          {pw.number}
                        </span>
                      </div>

                      {/* Title & Tagline */}
                      <div className="mb-5">
                        <h3 className="font-display text-xl font-bold text-slate-900 tracking-tight mb-1.5 group-hover:text-[#E65100] transition-colors">
                          {pw.title}
                        </h3>
                        <p className="text-xs text-slate-500 leading-relaxed font-normal">
                          {pw.tagline}
                        </p>
                      </div>

                      {/* Features List */}
                      <div className="space-y-2.5 mb-8">
                        {pw.features.map((feat, fIdx) => (
                          <div key={fIdx} className="flex items-start gap-2.5">
                            <span className="mt-1.5 h-1 w-1 rounded-full bg-slate-400 shrink-0 group-hover:bg-[#E65100] transition-colors" />
                            <span className="text-xs text-slate-600 leading-relaxed">
                              {feat}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Bottom Row: Key Metric + Direct Action */}
                    <div className="pt-5 border-t border-slate-100 flex items-center justify-between mt-auto">
                      <div>
                        <div className="text-sm font-bold font-display tracking-tight text-slate-900">
                          {pw.stat}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                          {pw.statSub}
                        </div>
                      </div>

                      <Link
                        to={dynamicLink}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200/80 transition-all duration-200 hover:bg-[#E65100] hover:text-white hover:border-[#E65100] shadow-2xs group-hover:border-slate-300"
                      >
                        <span>{pw.action}</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

        </div>
      </section>

      {/* ── Section 6: Sovereign Civic Infrastructure CTA ─── */}
      <section className="relative overflow-hidden bg-[#F8FAFC] border-t border-slate-200/80">

        {/* Top tricolor accent bar */}
        <div className="absolute top-0 left-0 right-0 h-[3px] flex">
          <div className="flex-1 bg-[#E65100]" />
          <div className="flex-1 bg-slate-300/60" />
          <div className="flex-1 bg-[#00875A]" />
        </div>

        {/* Subtle warm grid */}
        <div className="pointer-events-none absolute inset-0 landing-light-grid opacity-70" />
        {/* Warm ambient pastel blobs */}
        <div className="pointer-events-none absolute -top-32 -right-32 h-72 w-72 rounded-full bg-orange-100/60 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-32 h-72 w-72 rounded-full bg-emerald-100/50 blur-3xl" />

        <div className="relative mx-auto max-w-6xl px-5 sm:px-8 lg:px-10 pt-20 pb-16 sm:pt-28 sm:pb-24">

          {/* ── Top badge row ── */}
          <div className="flex flex-col items-center text-center mb-16">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-orange-50 border border-orange-200/80 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-orange-800 shadow-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-orange-500 animate-pulse" />
              Sovereign Civic Infrastructure
            </div>

            <h2 className="font-display text-4xl sm:text-5xl lg:text-6xl font-black text-slate-900 tracking-tight leading-[1.08] max-w-3xl">
              Your city.
              <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#E65100] via-[#FF7A00] to-amber-500">
                Your voice.
              </span>
              <br />
              <span className="text-slate-500 font-light italic">On the record.</span>
            </h2>

            <p className="mt-6 max-w-lg text-base text-slate-600 leading-relaxed">
              Built on India's Right to Service Act — every complaint carries legal weight, a binding 48-hour SLA clock, and a public resolution trail.
            </p>
          </div>


          {/* ── Main CTA ── */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            {isUserLoggedIn ? (
              <Link
                to={userPortalPath}
                className="group inline-flex items-center gap-2.5 rounded-full px-8 py-3.5 text-sm font-bold text-white shadow-[0_8px_30px_rgba(230,81,0,0.35)] transition hover:scale-105 hover:shadow-[0_12px_40px_rgba(230,81,0,0.5)] active:scale-95"
                style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 60%, #E65100 100%)' }}
              >
                <span>Open {userRoleLabel} Dashboard</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  className="group inline-flex items-center gap-2.5 rounded-full px-8 py-3.5 text-sm font-bold text-white shadow-[0_8px_30px_rgba(230,81,0,0.35)] transition hover:scale-105 hover:shadow-[0_12px_40px_rgba(230,81,0,0.5)] active:scale-95"
                  style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 60%, #E65100 100%)' }}
                >
                  <span>Create Free Account</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2.5 rounded-full px-8 py-3.5 text-sm font-semibold text-slate-700 border border-slate-300/80 bg-white hover:bg-slate-50 hover:border-slate-400/80 transition shadow-sm"
                >
                  <span>Municipal Staff Login</span>
                </Link>
              </>
            )}
          </div>

          {/* ── Statutory footnote ── */}
          <p className="mt-8 text-center text-[11px] text-slate-400 font-mono tracking-wider">
            Municipal SLA & Accountability Framework · Location-Based Deduplication · Zero Tolerance SLA
          </p>

        </div>
      </section>

      {/* ── Official Sovereign Footer ────────────────────────── */}
      <footer className="border-t border-white/10 bg-[#04070d] px-5 py-12 text-slate-400 sm:px-8 lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-8 sm:flex-row sm:items-center">

          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E65100] font-display font-black text-white border border-amber-300/40">
              N
            </div>
            <div>
              <span className="font-display text-lg font-bold text-white tracking-tight">
                Nivaran<span className="text-[#FF7A00]">.</span>
              </span>
              <p className="text-[11px] text-slate-400">National Civic Issue Reporting & Resolution Platform · Municipal SLA & Accountability Framework</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-xs font-semibold">
            {isUserLoggedIn ? (
              <Link to={userPortalPath} className="text-amber-300 font-bold transition hover:text-white">
                Dashboard ({userRoleLabel})
              </Link>
            ) : (
              <>
                <Link to="/login" className="transition hover:text-white">
                  Sign In
                </Link>
                <Link to="/register" className="transition hover:text-white">
                  Register
                </Link>
              </>
            )}
            <Link to="/about" className="transition hover:text-white">
              About
            </Link>
            <Link to="/contact" className="transition hover:text-white">
              Contact Us
            </Link>
            <Link to="/transparency" className="transition hover:text-white">
              Public Ledger
            </Link>
            <Link to="/privacy" className="transition hover:text-white">
              Privacy Policy
            </Link>
            <Link to="/terms" className="transition hover:text-white">
              Terms
            </Link>
            <a href="#how-it-works" className="transition hover:text-white">
              How It Works
            </a>
            <a href="#chapters" className="transition hover:text-white">
              Civic Atelier
            </a>
          </div>

          <p className="text-xs text-slate-500 font-mono">
            Municipal SLA & Accountability Framework · © {new Date().getFullYear()} Nivaran
          </p>
        </div>
      </footer>

    </main>
  )
}
