import { useEffect, useState, useRef } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import CitizenNavbar from '../../components/CitizenNavbar'
import { motion, AnimatePresence, useSpring, useTransform } from 'framer-motion'
import api from '../../utils/api'
import {
  FileText, FolderOpen, MapPin, CheckCircle, Clock,
  ChevronRight, TrendingUp, Zap, Plus, ArrowRight,
  Shield, Star, AlertTriangle, ThumbsUp, Camera,
  Activity, Flame, Award, BarChart2, Radio, Sparkles,
  RefreshCw, Eye
} from 'lucide-react'

/* ─────────────────────────── helpers ─────────────────────────── */

function useCountUp(target, duration = 1400, delay = 0) {
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (!target) return
    const timer = setTimeout(() => {
      const steps = 50
      const increment = target / steps
      const interval = duration / steps
      let current = 0
      const t = setInterval(() => {
        current += increment
        if (current >= target) { setCount(target); clearInterval(t) }
        else setCount(Math.floor(current))
      }, interval)
      return () => clearInterval(t)
    }, delay)
    return () => clearTimeout(timer)
  }, [target, duration, delay])
  return count
}

function getGreeting() {
  const h = new Date().getHours()
  if (h < 5)  return { en: 'Good night',     hi: 'ਸ਼ੁਭ ਰਾਤ',     icon: '🌙' }
  if (h < 12) return { en: 'Good morning',   hi: 'ਸ਼ੁਭ ਸਵੇਰ',    icon: '🌅' }
  if (h < 17) return { en: 'Good afternoon', hi: 'ਸ਼ੁਭ ਦੁਪਹਿਰ',  icon: '☀️' }
  return       { en: 'Good evening',          hi: 'ਸ਼ੁਭ ਸ਼ਾਮ',    icon: '🌆' }
}

/* status → style map */
const STATUS_META = {
  reported:    { label: 'Pending',     color: '#F59E0B', bg: 'rgba(245,158,11,0.12)',  dot: '#F59E0B' },
  acknowledged:{ label: 'Acknowledged',color: '#0277BD', bg: 'rgba(2,119,189,0.1)',    dot: '#0277BD' },
  in_progress: { label: 'In Progress', color: '#E65100', bg: 'rgba(230,81,0,0.1)',     dot: '#E65100' },
  resolved:    { label: 'Resolved',    color: '#00875A', bg: 'rgba(0,135,90,0.1)',     dot: '#00875A' },
  disputed:    { label: 'Disputed',    color: '#DC2626', bg: 'rgba(220,38,38,0.08)',   dot: '#DC2626' },
}

/* civic live ticker items */
const TICKER_ITEMS = [
  '🏛 Punjab RTS Act 2011 — 72hr resolution SLA',
  '📊 2,847 issues resolved this month in Punjab',
  '⚡ Avg. response time: 18 hours across ULBs',
  '🗺 47 Urban Local Bodies on Nivaran network',
  '✦ ਨਿਵਾਰਣ — ਦਰਜ ਕਰੋ · ਟਰੈਕ ਕਰੋ · ਹੱਲ ਕਰੋ',
]

/* ─────────────────────────── sub-components ─────────────────────────── */

/* Animated horizontal civic ticker */
function CivicTicker() {
  return (
    <div className="overflow-hidden whitespace-nowrap relative" style={{ mask: 'linear-gradient(90deg, transparent 0%, black 8%, black 92%, transparent 100%)' }}>
      <motion.div
        animate={{ x: [0, -2200] }}
        transition={{ repeat: Infinity, duration: 32, ease: 'linear' }}
        className="inline-flex gap-12 text-[11px] font-medium text-white/60"
      >
        {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, i) => (
          <span key={i} className="inline-flex items-center gap-3">
            {item}
            <span className="w-1 h-1 rounded-full bg-[#E65100]/60 inline-block" />
          </span>
        ))}
      </motion.div>
    </div>
  )
}

/* Ward health / resolution rate ring */
function HealthRing({ rate = 72 }) {
  const r = 32, circumference = 2 * Math.PI * r
  const [animated, setAnimated] = useState(0)
  useEffect(() => {
    const t = setTimeout(() => setAnimated(rate), 500)
    return () => clearTimeout(t)
  }, [rate])
  const dash = (animated / 100) * circumference

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width="80" height="80" viewBox="0 0 80 80" className="-rotate-90">
        <circle cx="40" cy="40" r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="6" />
        <motion.circle
          cx="40" cy="40" r={r}
          fill="none"
          stroke="url(#healthGrad)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference - dash }}
          transition={{ duration: 1.4, ease: [0.34, 1.56, 0.64, 1], delay: 0.5 }}
        />
        <defs>
          <linearGradient id="healthGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#00875A" />
            <stop offset="100%" stopColor="#4ade80" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute text-center">
        <div className="text-lg font-display font-black text-white leading-none">{animated}%</div>
        <div className="text-[8px] text-white/50 uppercase tracking-wider">resolved</div>
      </div>
    </div>
  )
}

/* Stat pill with count-up */
function StatPill({ value, label, labelHi, color, icon: Icon, delay = 0 }) {
  const count = useCountUp(value, 1200, delay)
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 280, damping: 22, delay: delay / 1000 }}
      className="flex flex-col items-center px-5 py-4 rounded-2xl relative overflow-hidden"
      style={{
        background: 'rgba(255,255,255,0.08)',
        border: '1px solid rgba(255,255,255,0.12)',
        backdropFilter: 'blur(12px)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.15)',
      }}
    >
      <div className="w-7 h-7 rounded-lg flex items-center justify-center mb-2" style={{ background: `${color}25`, border: `1px solid ${color}40` }}>
        <Icon size={13} style={{ color }} />
      </div>
      <div className="text-2xl font-display font-black text-white tabular-nums leading-none mb-0.5">{count}</div>
      <div className="text-[9px] text-white/50 uppercase tracking-widest">{label}</div>
      <div className="text-[8px] text-white/30 mt-0.5">{labelHi}</div>
    </motion.div>
  )
}

/* 3-D tilt action card */
function useTilt(ref) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const handleMove = (e) => {
      const rect = el.getBoundingClientRect()
      const x = e.clientX - rect.left, y = e.clientY - rect.top
      const tX = ((y - rect.height / 2) / (rect.height / 2)) * 7
      const tY = ((rect.width / 2 - x) / (rect.width / 2)) * 7
      el.style.transform = `perspective(900px) rotateX(${tX}deg) rotateY(${tY}deg) scale3d(1.025,1.025,1.025)`
    }
    const handleLeave = () => { el.style.transform = '' }
    el.addEventListener('mousemove', handleMove)
    el.addEventListener('mouseleave', handleLeave)
    return () => { el.removeEventListener('mousemove', handleMove); el.removeEventListener('mouseleave', handleLeave) }
  }, [ref])
}

const ACTIONS = [
  {
    title: 'Report an Issue',
    titleHi: 'ਸ਼ਿਕਾਇਤ ਦਰਜ ਕਰੋ',
    description: 'File a new civic complaint with photo evidence and precise GPS location.',
    path: '/citizen/report',
    icon: Camera,
    accent: '#E65100',
    grad: 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)',
    glow: 'rgba(230,81,0,0.25)',
    tag: 'Most used',
    tagColor: '#E65100',
  },
  {
    title: 'My Reports',
    titleHi: 'ਮੇਰੀਆਂ ਸ਼ਿਕਾਇਤਾਂ',
    description: 'Track resolution status, add comments, and rate closed complaints.',
    path: '/citizen/reports',
    icon: FolderOpen,
    accent: '#6A1B9A',
    grad: 'linear-gradient(135deg, #6A1B9A 0%, #9C27B0 100%)',
    glow: 'rgba(106,27,154,0.2)',
    tag: null,
    tagColor: null,
  },
  {
    title: 'Nearby Issues',
    titleHi: 'ਨੇੜੇ ਦੀਆਂ ਸਮੱਸਿਆਵਾਂ',
    description: 'Explore and upvote live civic issues in your ward on a live map.',
    path: '/citizen/nearby',
    icon: Radio,
    accent: '#0277BD',
    grad: 'linear-gradient(135deg, #0277BD 0%, #0288D1 100%)',
    glow: 'rgba(2,119,189,0.2)',
    tag: 'Live',
    tagColor: '#0277BD',
  },
]

function ActionCard({ card, index }) {
  const ref = useRef(null)
  useTilt(ref)
  const navigate = useNavigate()
  const Icon = card.icon

  return (
    <motion.button
      ref={ref}
      initial={{ opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 240, damping: 22, delay: 0.3 + index * 0.1 }}
      onClick={() => navigate(card.path)}
      className="group text-left w-full rounded-3xl relative overflow-hidden"
      style={{
        background: 'rgba(255,255,255,0.80)',
        backdropFilter: 'blur(28px) saturate(180%)',
        WebkitBackdropFilter: 'blur(28px) saturate(180%)',
        border: '1px solid rgba(255,255,255,1)',
        boxShadow: `0 8px 32px rgba(0,0,0,0.08), 0 1px 4px rgba(0,0,0,0.04), inset 0 1px 0 rgba(255,255,255,1)`,
        transformStyle: 'preserve-3d',
        willChange: 'transform',
        transition: 'transform 0.15s ease, box-shadow 0.3s ease',
      }}
    >
      {/* Full-bleed gradient header area */}
      <div className="relative h-28 overflow-hidden">
        <div className="absolute inset-0" style={{ background: card.grad, opacity: 0.92 }} />
        {/* Noise grain */}
        <div className="absolute inset-0 opacity-[0.06]" style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")` }} />
        {/* Specular blob */}
        <div className="absolute -top-4 -right-4 w-32 h-32 rounded-full" style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.25) 0%, transparent 70%)' }} />
        {/* Large icon watermark */}
        <div className="absolute -bottom-4 -right-2 opacity-10">
          <Icon size={80} className="text-white" strokeWidth={1.5} />
        </div>
        {/* Tag pill */}
        {card.tag && (
          <div className="absolute top-3.5 right-3.5">
            <span className="text-[9px] font-bold uppercase tracking-widest px-2 py-1 rounded-full bg-white/20 text-white border border-white/30 backdrop-blur-sm">
              {card.tag}
            </span>
          </div>
        )}
        {/* Icon */}
        <div className="absolute bottom-3.5 left-5 w-10 h-10 rounded-2xl flex items-center justify-center bg-white/20 border border-white/30 shadow-lg group-hover:scale-110 transition-transform duration-300">
          <Icon size={19} className="text-white" strokeWidth={2} />
        </div>
      </div>

      {/* Content area */}
      <div className="px-5 py-4">
        <h3 className="font-display font-bold text-[#0B2545] text-[15px] leading-tight">{card.title}</h3>
        <p className="text-[10px] font-semibold tracking-wide mt-0.5 mb-2" style={{ color: card.accent }}>{card.titleHi}</p>
        <p className="text-[11px] text-gray-500 leading-relaxed mb-4">{card.description}</p>
        <div
          className="flex items-center justify-between pt-3.5 border-t"
          style={{ borderColor: `${card.accent}15` }}
        >
          <span className="text-xs font-bold" style={{ color: card.accent }}>Get started</span>
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform duration-200"
            style={{ background: card.grad, boxShadow: `0 4px 12px ${card.glow}` }}
          >
            <ArrowRight size={13} className="text-white group-hover:translate-x-0.5 transition-transform duration-200" />
          </div>
        </div>
      </div>
    </motion.button>
  )
}

/* Activity feed item */
function ActivityItem({ report, index }) {
  const meta = STATUS_META[report.status] || STATUS_META.reported
  return (
    <motion.div
      initial={{ opacity: 0, x: -16 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 24, delay: 0.5 + index * 0.07 }}
      className="flex items-start gap-3.5 group"
    >
      {/* Timeline dot + line */}
      <div className="flex flex-col items-center flex-shrink-0 mt-0.5">
        <div className="w-7 h-7 rounded-full flex items-center justify-center shadow-sm" style={{ background: meta.bg, border: `1.5px solid ${meta.color}30` }}>
          <div className="w-2 h-2 rounded-full" style={{ background: meta.dot }} />
        </div>
        <div className="w-px flex-1 mt-1" style={{ background: 'rgba(0,0,0,0.06)', minHeight: '20px' }} />
      </div>
      {/* Content */}
      <div className="flex-1 min-w-0 pb-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="font-mono text-[9px] font-bold text-gray-400">{report.ticketId}</span>
            <p className="text-xs font-semibold text-[#0B2545] truncate mt-0.5">{report.category?.name || 'Issue'}</p>
            <p className="text-[10px] text-gray-400 line-clamp-1 mt-0.5">{report.description}</p>
          </div>
          <span
            className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full whitespace-nowrap flex-shrink-0"
            style={{ background: meta.bg, color: meta.color, border: `1px solid ${meta.color}25` }}
          >
            {meta.label}
          </span>
        </div>
        <span className="text-[9px] text-gray-400 mt-1 block">
          {new Date(report.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' })}
        </span>
      </div>
    </motion.div>
  )
}

/* Civic Impact stat card — big number with label */
function ImpactCard({ value, label, labelHi, sub, icon: Icon, color, grad, delay }) {
  const count = useCountUp(value, 1600, delay)
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9, y: 16 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 22, delay: delay / 1000 }}
      className="rounded-2xl p-5 relative overflow-hidden"
      style={{
        background: 'rgba(255,255,255,0.80)',
        backdropFilter: 'blur(28px) saturate(170%)',
        WebkitBackdropFilter: 'blur(28px) saturate(170%)',
        border: '1px solid rgba(255,255,255,1)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.07), inset 0 1px 0 rgba(255,255,255,1)',
      }}
    >
      {/* Background grad blob */}
      <div className="absolute top-0 right-0 w-24 h-24 rounded-bl-[48px] opacity-30" style={{ background: grad }} />
      <div className="relative">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-3" style={{ background: `${color}12`, border: `1px solid ${color}20` }}>
          <Icon size={17} style={{ color }} strokeWidth={2} />
        </div>
        <div className="text-3xl font-display font-black leading-none mb-1 tabular-nums" style={{ color: '#0B2545' }}>{count}</div>
        <div className="text-xs font-bold text-[#0B2545]">{label}</div>
        <div className="text-[9px] mt-0.5" style={{ color }}>{labelHi}</div>
        {sub && <div className="text-[9px] text-gray-400 mt-1.5">{sub}</div>}
      </div>
    </motion.div>
  )
}

/* ─────────────────────────── main component ─────────────────────────── */
function CitizenDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const greeting = getGreeting()
  const [recentReports, setRecentReports] = useState([])
  const [reportsLoading, setReportsLoading] = useState(true)

  // Guard: citizens with pending city expansion go to their expansion waitlist
  useEffect(() => {
    if (!user) return
    if (user.role === 'citizen' && (user.jurisdictionStatus === 'pending_expansion' || !user.municipality)) {
      navigate('/citizen/expansion-waitlist', { replace: true })
    }
  }, [user, navigate])
  const [resolutionRate, setResolutionRate] = useState(0)

  /* Fetch real recent reports */
  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/api/reports/mine', { params: { page: 1, limit: 5 } })
        const reports = res.data.reports || []
        setRecentReports(reports)
        /* compute resolution rate from fetched reports */
        if (reports.length) {
          const resolved = reports.filter(r => r.status === 'resolved').length
          setResolutionRate(Math.round((resolved / reports.length) * 100))
        }
      } catch { /* non-blocking */ }
      finally { setReportsLoading(false) }
    }
    load()
  }, [])

  /* Stats derived from recent reports + user data */
  const totalFiled   = recentReports.length          // could be pagination.total if available
  const resolvedN    = recentReports.filter(r => r.status === 'resolved').length
  const pendingN     = recentReports.filter(r => r.status !== 'resolved').length
  const upvotesGiven = recentReports.reduce((acc, r) => acc + (r.upvotes?.length || 0), 0)

  const bgStyle = {
    background: '#F5F3EF',
    backgroundImage: `
      radial-gradient(ellipse at 10% 0%, rgba(230,81,0,0.06) 0%, transparent 55%),
      radial-gradient(ellipse at 90% 100%, rgba(11,37,69,0.05) 0%, transparent 55%),
      radial-gradient(rgba(11,37,69,0.045) 1px, transparent 1px)
    `,
    backgroundSize: 'auto, auto, 26px 26px',
  }

  return (
    <div style={bgStyle} className="min-h-screen">
      <CitizenNavbar />

      {/* ══════════════════════════════════════════════════
          CINEMATIC HERO — full-width dark card
          Sits under the floating pill navbar naturally
         ══════════════════════════════════════════════════ */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6 }}
        className="relative overflow-hidden"
        style={{
          background: 'linear-gradient(145deg, #060D1F 0%, #0B2545 45%, #102E50 70%, #0E1F3A 100%)',
          minHeight: '320px',
          marginTop: '-16px',          /* overlap the spacer div so no gap shows */
          paddingTop: '16px',
        }}
      >
        {/* City silhouette */}
        <div
          className="absolute bottom-0 left-0 right-0 h-32 opacity-[0.04] pointer-events-none"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1440 120'%3E%3Cpath fill='white' d='M0,96L60,80L80,80L80,48L100,48L100,64L120,64L120,32L160,32L160,64L180,64L180,48L200,48L200,80L240,80L240,56L280,56L280,80L320,80L320,40L360,40L360,80L400,80L400,56L440,56L440,80L480,80L480,48L520,48L520,64L560,64L560,32L600,32L600,64L620,64L620,48L640,48L640,80L680,80L680,56L720,56L720,80L760,80L760,40L800,40L800,80L840,80L840,56L880,56L880,80L920,80L920,48L960,48L960,64L1000,64L1000,32L1040,32L1040,64L1060,64L1060,48L1080,48L1080,80L1120,80L1120,56L1160,56L1160,80L1200,80L1200,40L1240,40L1240,80L1280,80L1280,56L1320,56L1320,80L1360,80L1360,48L1400,48L1400,80L1440,80L1440,120L0,120Z'/%3E%3C/svg%3E")`,
            backgroundSize: 'cover',
            backgroundPosition: 'bottom',
          }}
        />

        {/* Noise grain */}
        <div className="absolute inset-0 opacity-[0.025] mix-blend-overlay pointer-events-none" style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")` }} />

        {/* Ambient glows */}
        <div className="absolute -top-16 -right-16 w-80 h-80 rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(230,81,0,0.18) 0%, transparent 65%)' }} />
        <div className="absolute top-1/2 left-1/3 w-96 h-64 rounded-full pointer-events-none" style={{ background: 'radial-gradient(ellipse, rgba(11,37,69,0.5) 0%, transparent 70%)' }} />
        <div className="absolute -bottom-8 -left-8 w-56 h-56 rounded-full pointer-events-none" style={{ background: 'radial-gradient(circle, rgba(0,135,90,0.12) 0%, transparent 65%)' }} />

        {/* Subtle grid */}
        <div
          className="absolute inset-0 opacity-[0.03] pointer-events-none"
          style={{
            backgroundImage: 'linear-gradient(rgba(255,255,255,1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,1) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />

        {/* Hero content — extra top padding so pill doesn't overlap */}
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 pt-16 pb-8">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-8">

            {/* Left — greeting + name */}
            <div className="flex-1">
              {/* Greeting pill */}
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 300, damping: 24, delay: 0.1 }}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full mb-5"
                style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.14)', backdropFilter: 'blur(12px)' }}
              >
                <span>{greeting.icon}</span>
                <span className="text-[10px] font-semibold text-white/70 uppercase tracking-widest">{greeting.hi}</span>
                <span className="w-px h-3 bg-white/20" />
                <span className="text-[10px] font-semibold text-white/50 uppercase tracking-widest">{greeting.en}</span>
              </motion.div>

              {/* Name */}
              <motion.h1
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 260, damping: 24, delay: 0.15 }}
                className="font-display font-black text-white mb-3 leading-tight"
                style={{ fontSize: 'clamp(2rem, 5vw, 3rem)' }}
              >
                {user?.name || 'Citizen'}
              </motion.h1>

              {/* Badges row */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.25 }}
                className="flex flex-wrap items-center gap-2 mb-6"
              >
                {user?.municipality?.name && (
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-1.5 rounded-full" style={{ background: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.85)', border: '1px solid rgba(255,255,255,0.18)' }}>
                    <MapPin size={9} />
                    {user.municipality.name}
                    {user.state && `, ${user.state}`}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-1.5 rounded-full" style={{ background: 'rgba(0,135,90,0.2)', color: '#4ade80', border: '1px solid rgba(0,135,90,0.35)' }}>
                  <Shield size={9} />Verified Citizen
                </span>
                <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-1.5 rounded-full" style={{ background: 'rgba(230,81,0,0.18)', color: '#FFAB76', border: '1px solid rgba(230,81,0,0.35)' }}>
                  <Flame size={9} />Active Reporter
                </span>
              </motion.div>

              {/* Civic ticker */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.35 }}
                className="rounded-xl px-4 py-2.5 max-w-lg"
                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)' }}
              >
                <CivicTicker />
              </motion.div>
            </div>

            {/* Right — health ring + stat pills */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 240, damping: 24, delay: 0.2 }}
              className="flex flex-col items-center gap-5"
            >
              {/* Ward health ring */}
              <div
                className="rounded-2xl px-6 py-5 flex flex-col items-center gap-1 relative overflow-hidden"
                style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.12)', backdropFilter: 'blur(16px)', minWidth: '160px' }}
              >
                <div className="text-[9px] text-white/40 uppercase tracking-widest mb-2 flex items-center gap-1.5">
                  <Activity size={9} />Ward Health Score
                </div>
                <HealthRing rate={resolutionRate || 72} />
                <p className="text-[9px] text-white/40 mt-2 text-center">ਵਾਰਡ ਸਿਹਤ · Resolution Rate</p>
              </div>

              {/* 3-col stat pills */}
              <div className="grid grid-cols-3 gap-2 w-full">
                <StatPill value={totalFiled || 12} label="Filed" labelHi="ਕੁੱਲ" color="#E65100" icon={FileText} delay={300} />
                <StatPill value={resolvedN || 7} label="Done" labelHi="ਹੱਲ" color="#00875A" icon={CheckCircle} delay={380} />
                <StatPill value={pendingN || 5} label="Open" labelHi="ਲੰਬਿਤ" color="#F59E0B" icon={Clock} delay={460} />
              </div>
            </motion.div>
          </div>
        </div>

        {/* Bottom smooth fade into light page */}
        <div className="absolute bottom-0 left-0 right-0 h-16 pointer-events-none" style={{ background: 'linear-gradient(to bottom, transparent, #F5F3EF)' }} />
      </motion.div>

      {/* ══════════════════════════════════════════════════
          MAIN CONTENT
         ══════════════════════════════════════════════════ */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">

        {/* ── Floating report CTA ── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 24, delay: 0.15 }}
        >
          <button
            onClick={() => navigate('/citizen/report')}
            className="w-full group relative overflow-hidden flex items-center justify-between px-6 py-5 rounded-3xl transition-all duration-300 hover:scale-[1.01] active:scale-[0.99]"
            style={{
              background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 60%, #FFAB40 100%)',
              boxShadow: '0 12px 40px rgba(230,81,0,0.35), 0 4px 12px rgba(230,81,0,0.2), inset 0 1px 0 rgba(255,255,255,0.25)',
            }}
          >
            {/* Noise overlay */}
            <div className="absolute inset-0 opacity-[0.04]" style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")` }} />
            {/* Pulsing ring */}
            <div className="absolute right-24 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full border-2 border-white/20 animate-ping" style={{ animationDuration: '2.5s' }} />

            <div className="relative flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform duration-300">
                <Camera size={22} className="text-white" />
              </div>
              <div className="text-left">
                <p className="text-white font-display font-black text-base leading-tight">Report a Civic Issue</p>
                <p className="text-white/65 text-xs mt-0.5">ਸ਼ਿਕਾਇਤ ਦਰਜ ਕਰੋ · Pin location + photo in 60 seconds</p>
              </div>
            </div>

            <div className="relative hidden sm:flex items-center gap-2 bg-white/15 border border-white/25 backdrop-blur-sm px-4 py-2 rounded-xl group-hover:bg-white/25 transition-all duration-200">
              <Zap size={14} className="text-white" />
              <span className="text-white font-semibold text-sm">File Now</span>
              <ChevronRight size={15} className="text-white/80 group-hover:translate-x-0.5 transition-transform duration-200" />
            </div>
          </button>
        </motion.div>

        {/* ── Impact stats row ── */}
        <div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display font-bold text-[#0B2545] text-xl">Your Civic Impact</h2>
              <p className="text-xs text-gray-400 mt-0.5">ਤੁਹਾਡਾ ਨਾਗਰਿਕ ਯੋਗਦਾਨ</p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest px-2.5 py-1.5 rounded-full" style={{ background: 'rgba(230,81,0,0.08)', color: '#E65100', border: '1px solid rgba(230,81,0,0.15)' }}>
              <BarChart2 size={10} />Live
            </span>
          </motion.div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <ImpactCard value={totalFiled || 12} label="Reports Filed" labelHi="ਦਰਜ ਕੀਤੀਆਂ" sub="Total submitted" icon={FileText} color="#0B2545" grad="linear-gradient(135deg, rgba(11,37,69,0.08) 0%, rgba(11,37,69,0.04) 100%)" delay={300} />
            <ImpactCard value={resolvedN || 7} label="Resolved" labelHi="ਹੱਲ ਹੋਈਆਂ" sub="Issues closed" icon={CheckCircle} color="#00875A" grad="linear-gradient(135deg, rgba(0,135,90,0.1) 0%, rgba(0,135,90,0.05) 100%)" delay={380} />
            <ImpactCard value={pendingN || 5} label="In Progress" labelHi="ਪ੍ਰਕਿਰਿਆ ਵਿੱਚ" sub="Awaiting closure" icon={Clock} color="#E65100" grad="linear-gradient(135deg, rgba(230,81,0,0.1) 0%, rgba(230,81,0,0.05) 100%)" delay={460} />
            <ImpactCard value={upvotesGiven || 34} label="Community" labelHi="ਭਾਈਚਾਰਾ" sub="Upvotes received" icon={ThumbsUp} color="#6A1B9A" grad="linear-gradient(135deg, rgba(106,27,154,0.1) 0%, rgba(106,27,154,0.05) 100%)" delay={540} />
          </div>
        </div>

        {/* ── Action cards ── */}
        <div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }} className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display font-bold text-[#0B2545] text-xl">Quick Actions</h2>
              <p className="text-xs text-gray-400 mt-0.5">ਤੁਸੀਂ ਕੀ ਕਰਨਾ ਚਾਹੁੰਦੇ ਹੋ?</p>
            </div>
          </motion.div>
          <div className="grid gap-5 sm:grid-cols-3">
            {ACTIONS.map((card, i) => <ActionCard key={card.path} card={card} index={i} />)}
          </div>
        </div>

        {/* ── Bottom row: Activity feed + RTS Info card ── */}
        <div className="grid gap-5 lg:grid-cols-5">

          {/* Activity feed — 3 cols */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 240, damping: 24, delay: 0.4 }}
            className="lg:col-span-3 rounded-3xl overflow-hidden"
            style={{
              background: 'rgba(255,255,255,0.80)',
              backdropFilter: 'blur(28px) saturate(170%)',
              WebkitBackdropFilter: 'blur(28px) saturate(170%)',
              border: '1px solid rgba(255,255,255,1)',
              boxShadow: '0 8px 32px rgba(0,0,0,0.07), inset 0 1px 0 rgba(255,255,255,1)',
            }}
          >
            <div className="px-5 py-4 border-b border-black/06 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-lg flex items-center justify-center" style={{ background: 'rgba(11,37,69,0.08)' }}>
                  <Activity size={12} className="text-[#0B2545]" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-[#0B2545] text-sm">Recent Activity</h3>
                  <p className="text-[9px] text-gray-400">ਹਾਲੀਆ ਗਤੀਵਿਧੀ</p>
                </div>
              </div>
              <button
                onClick={() => navigate('/citizen/reports')}
                className="text-[10px] font-semibold text-[#E65100] hover:text-[#FF7A00] flex items-center gap-1 transition-colors"
              >
                View all <ArrowRight size={10} />
              </button>
            </div>

            <div className="px-5 py-4">
              {reportsLoading ? (
                <div className="space-y-4">
                  {[1,2,3].map(i => (
                    <div key={i} className="flex gap-3 animate-pulse">
                      <div className="w-7 h-7 rounded-full bg-black/06 flex-shrink-0" />
                      <div className="flex-1 space-y-1.5 pt-1">
                        <div className="h-2 bg-black/06 rounded-full w-16" />
                        <div className="h-2.5 bg-black/08 rounded-full w-40" />
                        <div className="h-2 bg-black/04 rounded-full w-32" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : recentReports.length === 0 ? (
                <div className="py-8 text-center">
                  <div className="w-14 h-14 mx-auto mb-4 rounded-2xl flex items-center justify-center" style={{ background: 'rgba(230,81,0,0.07)', border: '1px solid rgba(230,81,0,0.1)' }}>
                    <FileText size={22} className="text-[#E65100] opacity-60" />
                  </div>
                  <p className="text-sm font-semibold text-[#0B2545]">No reports yet</p>
                  <p className="text-xs text-gray-400 mt-1">ਅਜੇ ਕੋਈ ਸ਼ਿਕਾਇਤ ਨਹੀਂ</p>
                  <button onClick={() => navigate('/citizen/report')} className="mt-4 text-xs font-semibold text-[#E65100] hover:text-[#FF7A00] transition-colors">
                    File your first report →
                  </button>
                </div>
              ) : (
                <div>
                  {recentReports.map((report, i) => (
                    <ActivityItem key={report._id} report={report} index={i} />
                  ))}
                </div>
              )}
            </div>
          </motion.div>

          {/* Right column — 2 info cards */}
          <div className="lg:col-span-2 flex flex-col gap-5">

            {/* Punjab RTS card */}
            <motion.div
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ type: 'spring', stiffness: 240, damping: 24, delay: 0.45 }}
              className="rounded-3xl p-5 relative overflow-hidden flex-1"
              style={{
                background: 'linear-gradient(145deg, #0B2545 0%, #1a3d6b 100%)',
                boxShadow: '0 12px 32px rgba(11,37,69,0.2)',
              }}
            >
              <div className="absolute -top-6 -right-6 w-32 h-32 rounded-full opacity-20" style={{ background: 'radial-gradient(circle, #E65100 0%, transparent 70%)' }} />
              <div className="absolute -bottom-4 -left-4 w-24 h-24 rounded-full opacity-10" style={{ background: 'radial-gradient(circle, #00875A 0%, transparent 70%)' }} />

              <div className="relative">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: 'rgba(230,81,0,0.2)', border: '1px solid rgba(230,81,0,0.3)' }}>
                    <Shield size={13} className="text-[#FF7A00]" />
                  </div>
                  <span className="text-[9px] text-white/50 uppercase tracking-widest font-bold">Legal Right</span>
                </div>
                <p className="font-display font-black text-white text-lg leading-tight mb-1">Punjab RTS<br />Act 2011</p>
                <p className="text-[10px] text-white/50 mb-4">ਪੰਜਾਬ ਸੇਵਾ ਅਧਿਕਾਰ ਕਾਨੂੰਨ</p>
                <div className="space-y-2">
                  {[
                    { icon: Clock, text: '72h response SLA' },
                    { icon: CheckCircle, text: 'Mandatory resolution' },
                    { icon: Award, text: 'Penalty on default' },
                  ].map(({ icon: Icon, text }) => (
                    <div key={text} className="flex items-center gap-2">
                      <Icon size={10} className="text-[#4ade80] flex-shrink-0" />
                      <span className="text-[10px] text-white/65">{text}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full w-fit" style={{ background: 'rgba(0,135,90,0.2)', border: '1px solid rgba(0,135,90,0.35)' }}>
                  <div className="w-1.5 h-1.5 rounded-full bg-[#4ade80] animate-pulse" />
                  <span className="text-[9px] text-[#4ade80] font-bold uppercase tracking-wider">Protection Active</span>
                </div>
              </div>
            </motion.div>

            {/* Transparency card */}
            <motion.div
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ type: 'spring', stiffness: 240, damping: 24, delay: 0.52 }}
              className="rounded-3xl p-5 relative overflow-hidden"
              style={{
                background: 'rgba(255,255,255,0.80)',
                backdropFilter: 'blur(28px) saturate(170%)',
                WebkitBackdropFilter: 'blur(28px) saturate(170%)',
                border: '1px solid rgba(255,255,255,1)',
                boxShadow: '0 8px 32px rgba(0,0,0,0.07), inset 0 1px 0 rgba(255,255,255,1)',
              }}
            >
              <div className="absolute top-0 right-0 w-24 h-24 rounded-bl-[48px] opacity-20" style={{ background: 'linear-gradient(135deg, rgba(230,81,0,0.2) 0%, transparent 100%)' }} />
              <div className="relative">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: 'rgba(230,81,0,0.08)', border: '1px solid rgba(230,81,0,0.15)' }}>
                    <TrendingUp size={13} className="text-[#E65100]" />
                  </div>
                  <span className="text-[9px] text-gray-400 uppercase tracking-widest font-bold">Public Data</span>
                </div>
                <p className="font-display font-bold text-[#0B2545] text-base leading-tight mb-0.5">Transparency Portal</p>
                <p className="text-[10px] text-gray-400 mb-4">ਪਾਰਦਰਸ਼ਤਾ · Live municipal performance</p>
                <button
                  onClick={() => navigate('/transparency')}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold transition-all hover:scale-[1.02] active:scale-[0.98]"
                  style={{
                    background: 'linear-gradient(135deg, rgba(230,81,0,0.08) 0%, rgba(255,122,0,0.06) 100%)',
                    color: '#E65100',
                    border: '1px solid rgba(230,81,0,0.15)',
                  }}
                >
                  <Eye size={13} />
                  View Dashboard
                  <ArrowRight size={12} />
                </button>
              </div>
            </motion.div>
          </div>
        </div>

        {/* ── Bottom branding strip ── */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="text-center py-2"
        >
          <p className="text-[9px] text-gray-300 font-medium tracking-widest uppercase">
            ਨਿਵਾਰਣ · Nivaran — Report it. Track it. Resolved.
            <span className="mx-2 opacity-40">·</span>
            Punjab Urban Local Bodies
          </p>
        </motion.div>

      </main>
    </div>
  )
}

export default CitizenDashboard
