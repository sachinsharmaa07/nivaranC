import { useState, useEffect, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../utils/api'
import { useAuth } from '../context/AuthContext'
import { getRoleDashboard, getRoleDisplayName } from '../utils/roleUtils'
import { motion, AnimatePresence } from 'framer-motion'
import {
  TrendingUp, CheckCircle2, FileText, Clock, Shield,
  RefreshCw, AlertTriangle, Award,
  BarChart2, Activity, Zap, ArrowRight,
  Eye, Search, Building2, Flame, Scale, Check,
  SlidersHorizontal, ChevronRight, MapPin, LogOut
} from 'lucide-react'

/* ─────────── Animated count-up ─────────── */
function useCountUp(target, duration = 1600, delay = 0) {
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (!target && target !== 0) return
    const t = setTimeout(() => {
      const steps = 60
      const increment = target / steps
      const iv = duration / steps
      let cur = 0
      const timer = setInterval(() => {
        cur += increment
        if (cur >= target) {
          setCount(target)
          clearInterval(timer)
        } else {
          setCount(Math.floor(cur))
        }
      }, iv)
      return () => clearInterval(timer)
    }, delay)
    return () => clearTimeout(t)
  }, [target, duration, delay])
  return count
}

/* ─────────── Status Badge (Muted, warm-tinted tones) ─────────── */
function StatusPill({ rate }) {
  if (rate >= 80) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#EBF7EE] text-[#1E743A] border border-[#C5E8CE]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#2E9B4E]" />
        High Performing
      </span>
    )
  }
  if (rate >= 50) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#FDF5E6] text-[#A2620A] border border-[#F3DFB8]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#D97706]" />
        Active Resolution
      </span>
    )
  }
  if (rate > 0) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#FFF0E6] text-[#B84E07] border border-[#FED7AA]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#E65100]" />
        In Triage
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#EAE7DF] text-[#6B7280] border border-[#D5D0C5]">
      <span className="w-1.5 h-1.5 rounded-full bg-[#9CA3AF]" />
      Standby
    </span>
  )
}

/* ─────────── Soft Warm Neutral KPI Tile ─────────── */
function KpiTile({ value, label, subtext, icon: Icon, delay = 0, suffix = '', indicatorColor = '#C25E00' }) {
  const count = useCountUp(typeof value === 'number' ? value : 0, 1600, delay)
  const display = typeof value === 'number' ? count : value

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: delay / 1000 }}
      className="group relative flex flex-col justify-between rounded-2xl bg-[#FFFFFF] border border-[#DDD8CF] p-6 sm:p-7 shadow-[0_2px_12px_-2px_rgba(70,60,50,0.06)] transition-all duration-300 hover:border-[#C8C2B5] hover:shadow-[0_12px_28px_-6px_rgba(70,60,50,0.1)]"
    >
      <div className="flex items-start justify-between">
        <div>
          <span className="text-[11px] font-bold text-[#8C8476] tracking-wider uppercase font-mono">
            {subtext}
          </span>
          <div className="font-display text-4xl sm:text-5xl font-extrabold text-[#1F2937] tracking-tight mt-2 tabular-nums">
            {display}{suffix}
          </div>
        </div>
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F4F1EA] border border-[#DDD8CE] text-[#4B5563] transition-colors duration-300 group-hover:bg-[#C25E00] group-hover:text-white group-hover:border-[#C25E00]">
          <Icon className="h-5 w-5 stroke-[1.8]" />
        </div>
      </div>
      <div className="mt-5 pt-4 border-t border-[#EAE6DE] flex items-center justify-between text-xs">
        <span className="font-semibold text-[#374151]">{label}</span>
        <span className="flex items-center gap-1.5 font-mono text-[11px] text-[#78716C]">
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: indicatorColor }} />
          Verified
        </span>
      </div>
    </motion.div>
  )
}

/* ─────────── Warm Neutral Department Card ─────────── */
function DepartmentCard({ dept, index }) {
  const rate = dept.resolutionRate ?? 0

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.04, 0.4) }}
      className="group relative flex flex-col justify-between rounded-2xl bg-[#FFFFFF] border border-[#DDD8CF] p-6 sm:p-7 shadow-[0_2px_10px_-2px_rgba(70,60,50,0.05)] transition-all duration-300 hover:-translate-y-1 hover:border-[#C5BFB2] hover:shadow-[0_16px_30px_-6px_rgba(70,60,50,0.09)]"
    >
      <div>
        {/* Top meta row */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex-1 min-w-0">
            <h3 className="font-display font-bold text-[#1F2937] text-lg leading-snug truncate group-hover:text-[#C25E00] transition-colors">
              {dept.department}
            </h3>
            <p className="text-xs text-[#6B7280] mt-1 line-clamp-1 font-normal leading-relaxed">
              {dept.description || 'Municipal civic operations & infrastructure'}
            </p>
          </div>
          <StatusPill rate={rate} />
        </div>

        {/* Resolution Rate Progress */}
        <div className="mt-5 mb-6">
          <div className="flex justify-between items-baseline mb-2">
            <span className="text-xs font-semibold text-[#4B5563]">SLA Resolution Rate</span>
            <span className="font-mono text-sm font-bold text-[#1F2937]">
              {rate}%
            </span>
          </div>

          <div className="w-full h-2 rounded-full bg-[#ECE8DF] overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(rate, 100)}%` }}
              transition={{ duration: 1, ease: 'easeOut', delay: 0.2 }}
              className={`h-full rounded-full ${
                rate >= 80
                  ? 'bg-[#2E9B4E]'
                  : rate >= 40
                  ? 'bg-[#C25E00]'
                  : rate > 0
                  ? 'bg-[#D97706]'
                  : 'bg-[#B4ACA0]'
              }`}
            />
          </div>

          <div className="flex justify-between text-[10px] text-[#78716C] mt-2 font-mono">
            <span>{dept.totalResolved ?? 0} resolved</span>
            <span>{dept.openIssues ?? 0} active in field</span>
          </div>
        </div>
      </div>

      {/* Mini metric triplet */}
      <div className="pt-4 border-t border-[#EAE6DE] grid grid-cols-3 gap-2 text-center mt-auto">
        <div className="rounded-xl bg-[#F5F2EA] border border-[#DDD8CE] py-2.5 px-1.5">
          <div className="font-display font-bold text-sm text-[#1F2937] tabular-nums">
            {dept.totalReported ?? 0}
          </div>
          <div className="text-[10px] text-[#78716C] uppercase font-mono tracking-wider mt-0.5">
            Total
          </div>
        </div>

        <div className="rounded-xl bg-[#F5F2EA] border border-[#DDD8CE] py-2.5 px-1.5">
          <div className="font-display font-bold text-sm text-[#1F2937] tabular-nums">
            {dept.openIssues ?? 0}
          </div>
          <div className="text-[10px] text-[#78716C] uppercase font-mono tracking-wider mt-0.5">
            Open
          </div>
        </div>

        <div className="rounded-xl bg-[#F5F2EA] border border-[#DDD8CE] py-2.5 px-1.5">
          <div className="font-display font-bold text-sm text-[#1F2937] tabular-nums">
            {dept.avgResolutionHours > 0 ? `${dept.avgResolutionHours}h` : '—'}
          </div>
          <div className="text-[10px] text-[#78716C] uppercase font-mono tracking-wider mt-0.5">
            Avg Turn
          </div>
        </div>
      </div>
    </motion.div>
  )
}

/* ─────────── Skeleton Loading Tile ─────────── */
function SkeletonCard() {
  return (
    <div className="rounded-2xl border border-[#DDD8CE] bg-white p-7 shadow-xs animate-pulse">
      <div className="h-5 w-44 rounded-md bg-[#ECE8DF] mb-3" />
      <div className="h-3 w-64 rounded-md bg-[#ECE8DF] mb-6" />
      <div className="h-2 w-full rounded-full bg-[#ECE8DF] mb-8" />
      <div className="grid grid-cols-3 gap-2">
        <div className="h-14 rounded-xl bg-[#ECE8DF]" />
        <div className="h-14 rounded-xl bg-[#ECE8DF]" />
        <div className="h-14 rounded-xl bg-[#ECE8DF]" />
      </div>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════
   MAIN COMPONENT: PublicTransparency
══════════════════════════════════════════════════════════ */
export default function PublicTransparency() {
  const { user, isAuthenticated, logout } = useAuth()
  const navigate = useNavigate()
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastRefresh, setLastRefresh] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterActiveOnly, setFilterActiveOnly] = useState(false)
  const [sortBy, setSortBy] = useState('rate-desc')

  const isUserLoggedIn = Boolean((isAuthenticated ? isAuthenticated() : Boolean(user)) && user)
  const userPortalPath = isUserLoggedIn ? getRoleDashboard(user.role) : '/register'
  const userRoleLabel = isUserLoggedIn ? getRoleDisplayName(user.role) : ''

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async (manual = false) => {
    try {
      if (manual) setRefreshing(true)
      else setLoading(true)
      const res = await api.get('/api/public/transparency')
      setData(res.data)
      setLastRefresh(new Date())
      setError('')
    } catch {
      setError('Failed to fetch public accountability records. Please try again.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const summary = data?.summary || {}
  const rawDepartments = data?.departments || []

  // Filter & Search processing
  const filteredDepartments = useMemo(() => {
    let list = [...rawDepartments]

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      list = list.filter(
        d =>
          d.department.toLowerCase().includes(q) ||
          (d.description && d.description.toLowerCase().includes(q))
      )
    }

    if (filterActiveOnly) {
      list = list.filter(d => (d.totalReported || 0) > 0)
    }

    if (sortBy === 'rate-desc') {
      list.sort((a, b) => (b.resolutionRate || 0) - (a.resolutionRate || 0))
    } else if (sortBy === 'rate-asc') {
      list.sort((a, b) => (a.resolutionRate || 0) - (b.resolutionRate || 0))
    } else if (sortBy === 'reported-desc') {
      list.sort((a, b) => (b.totalReported || 0) - (a.totalReported || 0))
    } else if (sortBy === 'name-asc') {
      list.sort((a, b) => a.department.localeCompare(b.department))
    }

    return list
  }, [rawDepartments, searchQuery, filterActiveOnly, sortBy])

  const topPerformer = useMemo(() => {
    const withReports = rawDepartments.filter(d => (d.totalReported || 0) > 0)
    if (withReports.length === 0) return null
    return [...withReports].sort((a, b) => (b.resolutionRate || 0) - (a.resolutionRate || 0))[0]
  }, [rawDepartments])

  return (
    <div className="min-h-screen flex flex-col bg-[#F3EFE6] text-[#1F2937] font-body selection:bg-orange-200 selection:text-orange-950">

      {/* ── Top Sovereign Tricolor Accent Ribbon ───────────── */}
      <div className="fixed top-0 left-0 right-0 z-[90] h-[3.5px] grid grid-cols-3">
        <div className="bg-[#E65100]" />
        <div className="bg-white/90" />
        <div className="bg-[#00875A]" />
      </div>

      {/* ── Sovereign National Civic Header (Matching Landing Page) ────────── */}
      <header
        className={`fixed inset-x-0 top-[3.5px] z-50 transition-all duration-300 ${
          scrolled
            ? 'landing-nav-glass-scrolled py-3 shadow-[0_15px_40px_rgba(0,0,0,0.6)]'
            : 'landing-nav-glass py-4.5'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-10">

          {/* Sovereign Brand Mark */}
          <Link to="/" className="flex items-center gap-3.5 group" aria-label="Nivaran National Portal">
            {/* Ashoka Chakra Motif Emblem */}
            <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E65100] via-[#FF7A00] to-[#E65100] font-display text-2xl font-black text-white shadow-[0_0_25px_rgba(230,81,0,0.5)] group-hover:scale-105 transition-transform border border-amber-300/40">
              <span>ਨ</span>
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
                  ਨਿਵਾਰਣ • निवारण
                </span>
              </div>
              <p className="text-[10px] uppercase tracking-wider text-slate-300 font-semibold flex items-center gap-1.5">
                <span>National Civic Issue Resolution Platform</span>
                <span className="text-orange-400">·</span>
                <span className="text-emerald-400">RTS Act</span>
              </p>
            </div>
          </Link>

          {/* Navigation Links */}
          <nav className="hidden items-center gap-1 rounded-full glass-pill p-1.5 md:flex border border-white/15">
            <Link
              to="/#how-it-works"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/15 hover:text-white"
            >
              How It Works
            </Link>
            <Link
              to="/#evidence"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/15 hover:text-white"
            >
              Ground Proof
            </Link>
            <Link
              to="/#chapters"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/15 hover:text-white"
            >
              Civic Atelier
            </Link>
            <Link
              to="/#pathways"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/15 hover:text-white"
            >
              ULB Portals
            </Link>
            <Link
              to="/transparency"
              className="rounded-full px-4 py-1.5 text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-400/30 flex items-center gap-1.5"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              Public Ledger
            </Link>
          </nav>

          {/* Quick Actions & CTAs */}
          <div className="flex items-center gap-3">
            {/* Sync telemetry button */}
            <button
              onClick={() => fetchData(true)}
              disabled={refreshing}
              title="Refresh ledger telemetry"
              className="hidden lg:inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-full border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white transition active:scale-95 disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin text-amber-300' : 'text-slate-300'}`} />
              <span>Sync Telemetry</span>
            </button>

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

            {/* Mobile menu hamburger toggle */}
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
              <Link
                to="/#how-it-works"
                onClick={() => setMenuOpen(false)}
                className="block text-sm font-semibold text-slate-200 py-2 border-b border-white/10"
              >
                How It Works
              </Link>
              <Link
                to="/#evidence"
                onClick={() => setMenuOpen(false)}
                className="block text-sm font-semibold text-slate-200 py-2 border-b border-white/10"
              >
                Ground Proof
              </Link>
              <Link
                to="/#chapters"
                onClick={() => setMenuOpen(false)}
                className="block text-sm font-semibold text-slate-200 py-2 border-b border-white/10"
              >
                Civic Atelier
              </Link>
              <Link
                to="/#pathways"
                onClick={() => setMenuOpen(false)}
                className="block text-sm font-semibold text-slate-200 py-2 border-b border-white/10"
              >
                Municipal & Citizen Portals
              </Link>
              <Link
                to="/transparency"
                onClick={() => setMenuOpen(false)}
                className="block text-sm font-semibold text-amber-300 py-2 border-b border-white/10"
              >
                Public Transparency Ledger
              </Link>
              <div className="pt-2 flex items-center justify-between">
                <button
                  onClick={() => {
                    fetchData(true)
                    setMenuOpen(false)
                  }}
                  className="text-xs font-semibold text-slate-300 flex items-center gap-1.5"
                >
                  <RefreshCw size={12} className={refreshing ? 'animate-spin text-amber-300' : ''} />
                  <span>Sync Telemetry</span>
                </button>
                {isUserLoggedIn ? (
                  <button
                    onClick={() => {
                      logout()
                      navigate('/')
                      setMenuOpen(false)
                    }}
                    className="text-xs font-semibold text-rose-400"
                  >
                    Logout
                  </button>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                    className="text-xs font-semibold text-slate-200"
                  >
                    Sign In
                  </Link>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* ── Spacer for fixed header ── */}
      <div className="h-20 sm:h-24" />

      {/* ── Hero / Editorial Title Section in Warm Linen ── */}
      <section className="relative pt-12 pb-10 sm:pt-16 sm:pb-12 border-b border-[#DDD8CF] bg-[#FAF8F5] overflow-hidden">
        {/* Subtle warm dot pattern */}
        <div
          className="absolute inset-0 opacity-[0.4] pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(circle, #D5CFBF 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 z-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="max-w-2xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#DDD8CF] bg-[#EFECE3] px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                <Shield className="h-3.5 w-3.5 text-[#78716C]" />
                <span>Statutory Civic Auditing</span>
                <span className="h-1 w-1 rounded-full bg-[#C8C2B5]" />
                <span className="text-[10px] text-[#78716C] font-mono">ALL WARDS STREAMED</span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold text-[#1F2937] tracking-tight leading-[1.08]">
                Municipal Department{' '}
                <span className="bg-gradient-to-r from-[#C25E00] via-[#D97706] to-[#B45309] bg-clip-text text-transparent">
                  Performance Ledger.
                </span>
              </h1>

              <p className="mt-4 text-base text-[#4B5563] leading-relaxed font-normal">
                Verifiable aggregate metrics on civic grievance resolution across municipal departments under the{' '}
                <strong className="text-[#1F2937] font-semibold">Punjab Right to Service Act 2011</strong>.
                Raw telemetry updated in real time with complete public accessibility.
              </p>
            </div>

            {/* Freshness & Metadata Chip */}
            <div className="flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-2.5 text-xs text-[#6B7280] font-mono">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#EFECE3] border border-[#DDD8CF] text-[#4B5563]">
                <Clock className="h-3.5 w-3.5 text-[#78716C]" />
                <span>
                  Ledger Updated:{' '}
                  {lastRefresh ? lastRefresh.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : 'Live'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#1E743A] bg-[#EBF7EE] border border-[#C5E8CE] px-2.5 py-1 rounded-lg font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-[#2E9B4E]" />
                100% Non-PII Public Audit Data
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── KPI Strip Section ── */}
      <section className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <KpiTile
            value={summary.totalReported ?? 0}
            label="Grievances Registered"
            subtext="TOTAL REPORTED"
            icon={FileText}
            delay={80}
            indicatorColor="#374151"
          />
          <KpiTile
            value={summary.totalResolved ?? 0}
            label="Verified Redressals"
            subtext="CITIZEN VERIFIED"
            icon={CheckCircle2}
            delay={160}
            indicatorColor="#2E9B4E"
          />
          <KpiTile
            value={summary.overallResolutionRate ?? 0}
            label="Overall Resolution Rate"
            subtext="COMPLIANCE INDEX"
            icon={TrendingUp}
            delay={240}
            suffix="%"
            indicatorColor="#C25E00"
          />
        </div>
      </section>

      {/* ── Main Data Explorer ── */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pb-16 space-y-8">
        
        {/* Error notification */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center justify-between gap-3 px-5 py-4 rounded-xl text-sm font-medium bg-[#FDE8E8] text-[#9B1C1C] border border-[#F8B4B4]"
            >
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 text-[#9B1C1C] shrink-0" />
                <span>{error}</span>
              </div>
              <button
                onClick={() => fetchData(true)}
                className="text-xs font-bold text-[#771D1D] underline hover:no-underline"
              >
                Retry
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Top Performer Feature Strip */}
        {!loading && topPerformer && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl bg-white border border-[#DDD8CF] p-6 sm:p-7 shadow-[0_2px_12px_-2px_rgba(70,60,50,0.06)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#EBF7EE] text-[#1E743A] border border-[#C5E8CE] shrink-0 shadow-2xs">
                <Award className="h-6 w-6 stroke-[2]" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#1E743A] bg-[#EBF7EE] border border-[#C5E8CE] px-2 py-0.5 rounded">
                    Top Operational Performer
                  </span>
                </div>
                <h2 className="font-display font-bold text-[#1F2937] text-xl leading-tight mt-1">
                  {topPerformer.department}
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Highest grievance turnaround and compliance rate across all active jurisdictions
                </p>
              </div>
            </div>

            <div className="flex items-center gap-6 sm:border-l sm:border-[#EAE6DE] sm:pl-8 shrink-0">
              <div className="text-left sm:text-right">
                <div className="font-display font-black text-2xl sm:text-3xl text-[#1E743A] tabular-nums">
                  {topPerformer.resolutionRate}%
                </div>
                <div className="text-[10px] text-[#78716C] uppercase font-mono tracking-wider mt-0.5">
                  Resolution Rate
                </div>
              </div>
              <div className="text-left sm:text-right">
                <div className="font-display font-black text-2xl sm:text-3xl text-[#1F2937] tabular-nums">
                  {topPerformer.totalResolved}
                </div>
                <div className="text-[10px] text-[#78716C] uppercase font-mono tracking-wider mt-0.5">
                  Cases Closed
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* ── Search, Filter & Controls Toolbar ── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-2">
          
          <div>
            <h2 className="font-display font-bold text-[#1F2937] text-2xl tracking-tight">
              Departmental Scorecard
            </h2>
            <p className="text-xs text-[#6B7280] mt-1">
              Showing {filteredDepartments.length} of {rawDepartments.length} departments monitored in municipal registry
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative min-w-[220px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#78716C]" />
              <input
                type="text"
                placeholder="Search department..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3.5 py-2 rounded-xl text-xs bg-white border border-[#DDD8CF] text-[#1F2937] placeholder-[#78716C] focus:outline-none focus:border-[#C25E00] transition"
              />
            </div>

            {/* Filter Active Toggle */}
            <button
              onClick={() => setFilterActiveOnly(!filterActiveOnly)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition ${
                filterActiveOnly
                  ? 'bg-[#1F2937] text-white border-[#1F2937] shadow-2xs'
                  : 'bg-white text-[#374151] border-[#DDD8CF] hover:bg-[#F5F2EA]'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              <span>With Reports ({rawDepartments.filter(d => (d.totalReported || 0) > 0).length})</span>
            </button>

            {/* Sort Select */}
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value)}
              className="px-3 py-2 rounded-xl text-xs bg-white border border-[#DDD8CF] text-[#374151] font-semibold focus:outline-none focus:border-[#C25E00] cursor-pointer transition"
            >
              <option value="rate-desc">Highest Rate</option>
              <option value="rate-asc">Lowest Rate</option>
              <option value="reported-desc">Most Reports</option>
              <option value="name-asc">Alphabetical</option>
            </select>
          </div>
        </div>

        {/* ── Cards Grid ── */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : filteredDepartments.length === 0 ? (
          <div className="rounded-2xl border border-[#DDD8CF] bg-white p-12 text-center shadow-xs">
            <Building2 className="mx-auto h-10 w-10 text-[#A8A29E] mb-3" />
            <h3 className="font-display font-bold text-[#1F2937] text-base">No departments match your filter</h3>
            <p className="text-xs text-[#6B7280] mt-1 max-w-sm mx-auto">
              Try adjusting your search query or clear the active reports filter to inspect all municipal divisions.
            </p>
            <button
              onClick={() => {
                setSearchQuery('')
                setFilterActiveOnly(false)
              }}
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-xl bg-[#EAE6DE] hover:bg-[#DDD8CE] text-[#1F2937] transition"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDepartments.map((dept, index) => (
              <DepartmentCard key={dept.department} dept={dept} index={index} />
            ))}
          </div>
        )}

        {/* ── Bottom Explanatory & Engagement Modules ── */}
        <div className="grid gap-6 lg:grid-cols-3 pt-6 border-t border-[#DDD8CF]">
          
          {/* Transparency Mandate Card */}
          <div className="lg:col-span-2 rounded-2xl bg-white border border-[#DDD8CF] p-7 sm:p-8 shadow-[0_2px_12px_-2px_rgba(70,60,50,0.06)] flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F5F2EA] border border-[#DDD8CE] text-[#4B5563]">
                  <Scale className="h-5 w-5 stroke-[1.8]" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-[#1F2937] text-lg leading-tight">
                    Statutory Transparency Guarantee
                  </h3>
                  <p className="text-[11px] text-[#78716C] font-mono mt-0.5">
                    Punjab Right to Service Act 2011 · Section 7
                  </p>
                </div>
              </div>

              <p className="text-xs text-[#4B5563] leading-relaxed font-normal mb-6">
                Under the sovereign mandate of Punjab Right to Service Act 2011, municipal authorities are statutory-bound to resolve notified civic issues within defined turnaround limits (24h to 72h). Nivaran provides an open verifiable audit trail without exposing citizen personal identifiable information (PII).
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl p-3.5 bg-[#F5F2EA] border border-[#DDD8CE]">
                  <span className="text-[10px] font-mono font-bold text-[#78716C] uppercase tracking-wider block mb-1">
                    01 · Privacy First
                  </span>
                  <div className="text-xs font-semibold text-[#1F2937]">100% Anonymized</div>
                  <div className="text-[11px] text-[#6B7280] mt-0.5">Strict zero-PII public ledger</div>
                </div>

                <div className="rounded-xl p-3.5 bg-[#F5F2EA] border border-[#DDD8CE]">
                  <span className="text-[10px] font-mono font-bold text-[#78716C] uppercase tracking-wider block mb-1">
                    02 · Ground Truth
                  </span>
                  <div className="text-xs font-semibold text-[#1F2937]">Photo Proof</div>
                  <div className="text-[11px] text-[#6B7280] mt-0.5">Verified before-after evidence</div>
                </div>

                <div className="rounded-xl p-3.5 bg-[#F5F2EA] border border-[#DDD8CE]">
                  <span className="text-[10px] font-mono font-bold text-[#78716C] uppercase tracking-wider block mb-1">
                    03 · Escalation
                  </span>
                  <div className="text-xs font-semibold text-[#1F2937]">48h Sign-Off</div>
                  <div className="text-[11px] text-[#6B7280] mt-0.5">Automatic commissioner alert</div>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-[#EAE6DE] flex items-center justify-between text-xs text-[#78716C] font-mono">
              <span>National Civic Infrastructure</span>
              <span className="text-[#1E743A] font-medium">● System Operating Normal</span>
            </div>
          </div>

          {/* Quick Action Box */}
          <div className="rounded-2xl bg-white border border-[#DDD8CF] p-7 sm:p-8 shadow-[0_2px_12px_-2px_rgba(70,60,50,0.06)] flex flex-col justify-between">
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF0E6] text-[#C25E00] border border-[#FED7AA] mb-5">
                <Zap className="h-5 w-5 stroke-[2]" />
              </div>

              <h3 className="font-display font-bold text-[#1F2937] text-lg leading-tight mb-2">
                Encountering an issue in your ward?
              </h3>
              
              <p className="text-xs text-[#6B7280] leading-relaxed font-normal mb-6">
                Capture photo evidence with GPS coordinates. Your grievance is automatically routed to the responsible ward engineer with statutory resolution deadlines.
              </p>
            </div>

            <div className="space-y-2.5">
              <Link
                to="/register"
                className="group flex items-center justify-between w-full px-5 py-3 rounded-xl bg-[#C25E00] text-white text-xs font-bold transition hover:bg-[#A34F00] active:scale-95 shadow-2xs"
              >
                <span>Report an Issue Now</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>

              <Link
                to="/login"
                className="flex items-center justify-center w-full px-5 py-2.5 rounded-xl border border-[#DDD8CF] bg-[#F5F2EA] text-[#374151] text-xs font-semibold hover:bg-[#EAE6DE] transition"
              >
                <span>Already Registered? Sign In</span>
              </Link>
            </div>
          </div>

        </div>

      </main>

      {/* ── Official Sovereign Footer in Warm Neutral ── */}
      <footer className="border-t border-[#DDD8CF] bg-[#FAF8F5] px-5 py-10 text-[#6B7280]">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 sm:flex-row sm:items-center">
          
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#C25E00] font-display font-black text-white text-xs">
              ਨ
            </div>
            <div>
              <span className="font-display text-base font-bold text-[#1F2937] tracking-tight">
                Nivaran<span className="text-[#C25E00]">.</span>
              </span>
              <p className="text-[11px] text-[#78716C]">
                National Civic Redressal & Public Transparency Platform · Punjab RTS Act 2011
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-5 text-xs font-semibold text-[#4B5563]">
            <Link to="/" className="hover:text-[#1F2937] transition">
              Home
            </Link>
            <Link to="/transparency" className="text-[#C25E00] hover:text-[#A34F00] transition">
              Public Ledger
            </Link>
            <Link to="/privacy" className="hover:text-[#1F2937] transition">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-[#1F2937] transition">
              Terms
            </Link>
            <Link to="/grievance" className="hover:text-[#1F2937] transition">
              Grievance Officer
            </Link>
            <Link to="/login" className="hover:text-[#1F2937] transition">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-[#1F2937] transition">
              Register
            </Link>
          </div>

          <p className="text-xs text-[#78716C] font-mono">
            © {new Date().getFullYear()} Nivaran · Open Public Accountability
          </p>

        </div>
      </footer>

    </div>
  )
}
