import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Building2, AlertTriangle, Clock, CheckCircle2,
  Flame, Map, Ticket, Users2, Shield, Radio,
  ArrowRight, Search, Filter, RefreshCw, ChevronRight,
  TrendingUp, Sparkles, AlertOctagon, HelpCircle,
  BarChart2, FileText, Check, Navigation, Eye,
  Activity, ArrowUpRight, Zap, Award, Layers, PieChart
} from 'lucide-react'
import api from '../../utils/api'
import AdminNavbar from '../../components/AdminNavbar'
import StatusBadge from '../../components/StatusBadge'
import UserAvatar from '../../components/UserAvatar'
import { useSocket } from '../../context/SocketContext'

export default function AdminDashboard() {
  const navigate = useNavigate()
  const { socket } = useSocket()

  const [reports, setReports] = useState([])
  const [disputedReports, setDisputedReports] = useState([])
  const [setupStatus, setSetupStatus] = useState(null)
  const [analyticsOverview, setAnalyticsOverview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [filterType, setFilterType] = useState('all') // 'all' | 'escalated' | 'disputed' | 'unassigned'

  useEffect(() => {
    fetchDashboardData()
  }, [])

  // Live real-time updates via Socket
  useEffect(() => {
    if (!socket) return

    const handleRefresh = () => fetchDashboardData(true)

    socket.on('ticket_escalated', handleRefresh)
    socket.on('new_comment', handleRefresh)
    socket.on('status_update', handleRefresh)
    socket.on('new_report', handleRefresh)

    return () => {
      socket.off('ticket_escalated', handleRefresh)
      socket.off('new_comment', handleRefresh)
      socket.off('status_update', handleRefresh)
      socket.off('new_report', handleRefresh)
    }
  }, [socket])

  const fetchDashboardData = async (silent = false) => {
    try {
      if (!silent) setLoading(true)
      else setRefreshing(true)
      setError('')

      const [reportsRes, disputedRes, setupRes, analyticsRes] = await Promise.allSettled([
        api.get('/api/reports'),
        api.get('/api/reports/disputed'),
        api.get('/api/admin/setup-status'),
        api.get('/api/analytics/overview'),
      ])

      if (reportsRes.status === 'fulfilled') setReports(reportsRes.value.data.reports || [])
      if (disputedRes.status === 'fulfilled') setDisputedReports(disputedRes.value.data.reports || [])
      if (setupRes.status === 'fulfilled') setSetupStatus(setupRes.value.data || null)
      if (analyticsRes.status === 'fulfilled') setAnalyticsOverview(analyticsRes.value.data || null)
    } catch (err) {
      setError('Failed to synchronize municipal command data. Check backend connectivity.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const now = new Date()

  // Phase 8a: Exclude rejected reports from dashboard counts; track flagged separately
  const nonRejectedReports = useMemo(
    () => reports.filter((r) => r.moderation?.state !== 'rejected'),
    [reports]
  )
  const flaggedCount = analyticsOverview?.flaggedReports ?? reports.filter((r) => r.moderation?.state === 'flagged').length

  // Telemetry Calculations
  const openTickets = useMemo(() => nonRejectedReports.filter((r) => r.status !== 'resolved'), [nonRejectedReports])

  const breachingOrNearSla = useMemo(() => {
    return openTickets.filter((r) => {
      if (r.isEscalated) return true
      if (!r.slaDeadline) return false
      const deadline = new Date(r.slaDeadline)
      const diffHours = (deadline - now) / (1000 * 60 * 60)
      return diffHours <= 6
    })
  }, [openTickets, now])

  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
  const resolvedThisWeek = useMemo(() => {
    return nonRejectedReports.filter(
      (r) => r.status === 'resolved' && new Date(r.updatedAt || r.createdAt) >= sevenDaysAgo
    )
  }, [nonRejectedReports, sevenDaysAgo])

  const activeDisputesCount = disputedReports.length
  const unassignedCount = useMemo(() => openTickets.filter(r => !r.assignedTo).length, [openTickets])

  // Department distribution breakdown
  const departmentBreakdown = useMemo(() => {
    const map = {}
    nonRejectedReports.forEach(r => {
      const deptName = r.department?.name || 'General Administration'
      if (!map[deptName]) {
        map[deptName] = { name: deptName, total: 0, open: 0, resolved: 0, escalated: 0 }
      }
      map[deptName].total++
      if (r.status === 'resolved') map[deptName].resolved++
      else map[deptName].open++
      if (r.isEscalated) map[deptName].escalated++
    })
    return Object.values(map).sort((a, b) => b.total - a.total).slice(0, 5)
  }, [nonRejectedReports])

  // SLA Resolution compliance rate
  const complianceRate = useMemo(() => {
    const totalFinished = nonRejectedReports.filter(r => r.status === 'resolved').length
    if (totalFinished === 0) return 100
    const resolvedOnTime = nonRejectedReports.filter(r => r.status === 'resolved' && !r.isEscalated).length
    return Math.round((resolvedOnTime / totalFinished) * 100)
  }, [nonRejectedReports])

  // "Needs Attention" Critical Feed
  const criticalFeed = useMemo(() => {
    let list = nonRejectedReports.filter((r) => r.isEscalated || r.status === 'disputed' || !r.assignedTo)
    if (filterType === 'escalated') list = list.filter(r => r.isEscalated)
    if (filterType === 'disputed') list = list.filter(r => r.status === 'disputed')
    if (filterType === 'unassigned') list = list.filter(r => !r.assignedTo)

    return list
      .sort((a, b) => (b.priorityScore || 0) - (a.priorityScore || 0))
      .slice(0, 10)
  }, [reports, filterType])

  return (
    <div className="min-h-screen bg-[#EDF1F7] flex flex-col font-sans selection:bg-[#B8860B]/20 selection:text-[#1C3557]">
      <AdminNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-6 space-y-6 pb-24">

        {/* ── 1. SOVEREIGN MUNICIPAL EXECUTIVE BANNER ── */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#1C3557] via-[#133E68] to-[#1C3557] p-6 sm:p-8 text-white shadow-xl border border-white/10">
          {/* Subtle Ambient Decorative Glow Blobs */}
          <div className="absolute -top-16 -right-16 w-72 h-72 bg-[#B8860B]/15 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-72 h-72 bg-[#1D6FA4]/20 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[10.5px] font-bold tracking-widest uppercase text-[#FFDF78]">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>Municipal SLA & Accountability Framework • Sovereign Command</span>
              </div>

              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white font-display">
                Municipal Governance Command
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-normal">
                Real-time operational cockpit for service level enforcement, automated grievance dispatch, departmental workload distribution, and citizen dispute arbitration.
              </p>
            </div>

            {/* Quick Command Direct Actions */}
            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => fetchDashboardData(false)}
                disabled={loading || refreshing}
                className="p-3 rounded-2xl bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border border-white/15 transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
                title="Sync Command Engine"
              >
                <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
              </button>

              <button
                onClick={() => navigate('/admin/map')}
                className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#1D6FA4] to-[#145682] text-white text-xs sm:text-sm font-bold shadow-lg shadow-[#1D6FA4]/25 hover:brightness-110 active:scale-95 transition"
              >
                <Map size={15} />
                <span>Live GIS Cockpit</span>
              </button>

              <button
                onClick={() => navigate('/admin/tickets?moderation=flagged')}
                className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-500/20 hover:bg-amber-500/30 backdrop-blur-md text-[#FFDF78] text-xs sm:text-sm font-bold border border-amber-400/30 transition hover:scale-105 active:scale-95"
              >
                <AlertTriangle size={15} />
                <span>Flagged ({flaggedCount})</span>
              </button>

              <button
                onClick={() => navigate('/admin/tickets')}
                className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 backdrop-blur-md text-white text-xs sm:text-sm font-bold border border-white/15 transition hover:scale-105 active:scale-95"
              >
                <Ticket size={15} />
                <span>All Grievances</span>
              </button>
            </div>
          </div>

          {/* Quick Real-Time HUD Telemetry Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/10 text-xs">
            <div className="bg-white/5 backdrop-blur-md rounded-2xl p-3 border border-white/10">
              <span className="text-[10px] uppercase font-bold text-slate-400">Total Registered</span>
              <p className="text-xl font-black text-white mt-0.5">{nonRejectedReports.length}</p>
            </div>
            <div className="bg-white/5 backdrop-blur-md rounded-2xl p-3 border border-white/10">
              <span className="text-[10px] uppercase font-bold text-slate-400">Active Queue</span>
              <p className="text-xl font-black text-[#FFDF78] mt-0.5">{openTickets.length}</p>
            </div>
            <div className="bg-white/5 backdrop-blur-md rounded-2xl p-3 border border-white/10">
              <span className="text-[10px] uppercase font-bold text-slate-400">SLA Compliance</span>
              <p className="text-xl font-black text-emerald-400 mt-0.5">{complianceRate}%</p>
            </div>
            <div className="bg-white/5 backdrop-blur-md rounded-2xl p-3 border border-white/10">
              <span className="text-[10px] uppercase font-bold text-slate-400">Unassigned Squad</span>
              <p className="text-xl font-black text-rose-400 mt-0.5">{unassignedCount}</p>
            </div>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-2xl text-xs sm:text-sm bg-rose-50 text-rose-800 border border-rose-200 flex items-center gap-2.5 font-bold shadow-sm">
            <AlertTriangle size={16} className="flex-shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* ── 2. CITY ONBOARDING CHECKLIST (Shown when ready is false) ── */}
        {setupStatus && !setupStatus.ready && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl p-6 bg-white/90 backdrop-blur-xl border border-amber-300 shadow-md relative overflow-hidden"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-amber-100">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-[#B8860B] flex items-center justify-center font-bold flex-shrink-0 border border-amber-500/20">
                  <Sparkles size={20} />
                </div>
                <div>
                  <h3 className="font-display font-black text-lg text-[#1C3557]">
                    City Setup Readiness ({setupStatus.completion}% Configured)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Municipal departments and sector routes must be fully established before automatic routing executes.
                  </p>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="w-full sm:w-48 bg-slate-100 rounded-full h-3 overflow-hidden p-0.5 border border-slate-200">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${setupStatus.completion}%`,
                    background: 'linear-gradient(90deg, #B8860B, #1D6FA4)',
                  }}
                />
              </div>
            </div>

            {/* Checklist Matrix */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 mt-5">
              {/* Sectors Without Primary */}
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 space-y-2 shadow-sm">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>Sectors Primary:</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${setupStatus.sectorsWithoutPrimary.length === 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
                    {setupStatus.sectorsWithoutPrimary.length === 0 ? '✓ Complete' : `${setupStatus.sectorsWithoutPrimary.length} Missing`}
                  </span>
                </div>
                {setupStatus.sectorsWithoutPrimary.length > 0 && (
                  <button
                    onClick={() => navigate('/admin/departments')}
                    className="text-[11px] font-bold text-[#B8860B] hover:underline block"
                  >
                    Assign Primary Depts →
                  </button>
                )}
              </div>

              {/* External Agencies */}
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 space-y-2 shadow-sm">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>External Agencies:</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${setupStatus.unverifiedAgencies.count === 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                    {setupStatus.unverifiedAgencies.count === 0 ? '✓ Verified' : `${setupStatus.unverifiedAgencies.count} Pending`}
                  </span>
                </div>
                {setupStatus.unverifiedAgencies.count > 0 && (
                  <button
                    onClick={() => navigate('/admin/departments?type=external')}
                    className="text-[11px] font-bold text-[#B8860B] hover:underline block"
                  >
                    Verify Nodal Contacts →
                  </button>
                )}
              </div>

              {/* Unstaffed Departments */}
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 space-y-2 shadow-sm">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>Staff Deployment:</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${setupStatus.municipalDepartmentsWithoutStaff.length === 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                    {setupStatus.municipalDepartmentsWithoutStaff.length === 0 ? '✓ Deployed' : `${setupStatus.municipalDepartmentsWithoutStaff.length} Empty`}
                  </span>
                </div>
                {setupStatus.municipalDepartmentsWithoutStaff.length > 0 && (
                  <button
                    onClick={() => navigate('/admin/staff')}
                    className="text-[11px] font-bold text-[#B8860B] hover:underline block truncate"
                  >
                    Review Staff Queue ({setupStatus.pendingStaffApplications || 0} req) →
                  </button>
                )}
              </div>

              {/* Unroutable Categories */}
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200/80 space-y-2 shadow-sm">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>Category Routing:</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${setupStatus.unroutableCategories.length === 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'}`}>
                    {setupStatus.unroutableCategories.length === 0 ? '✓ Routed' : `${setupStatus.unroutableCategories.length} Blocked`}
                  </span>
                </div>
                {setupStatus.unroutableCategories.length > 0 && (
                  <button
                    onClick={() => navigate('/admin/departments')}
                    className="text-[11px] font-bold text-[#B8860B] hover:underline block"
                  >
                    Resolve Category Routing →
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* ── 3. FOUR EXECUTIVE COMMAND TELEMETRY TILES ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

          {/* Tile 1: Active Open Grievances */}
          <motion.div
            whileHover={{ y: -3 }}
            onClick={() => navigate('/admin/tickets?status=open')}
            className="bg-white/80 backdrop-blur-xl rounded-2xl border border-slate-200/80 p-5 shadow-sm relative overflow-hidden cursor-pointer transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                Active Open Grievances
              </span>
              <div className="w-8 h-8 rounded-xl bg-[#1C3557]/10 text-[#1C3557] flex items-center justify-center font-bold">
                <FileText size={16} />
              </div>
            </div>
            <div className="font-display font-black text-3xl sm:text-4xl text-[#1C3557] mt-3 tabular-nums">
              {openTickets.length}
            </div>
            <p className="text-xs text-slate-500 mt-1 font-medium flex items-center justify-between">
              <span>Awaiting final field resolution</span>
              <ArrowUpRight size={13} className="text-slate-400" />
            </p>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#1C3557]" />
          </motion.div>

          {/* Tile 2: Near SLA / Escalated */}
          <motion.div
            whileHover={{ y: -3 }}
            onClick={() => navigate('/admin/tickets?escalated=true')}
            className={`bg-white/80 backdrop-blur-xl rounded-2xl p-5 shadow-sm relative overflow-hidden cursor-pointer transition-all ${breachingOrNearSla.length > 0 ? 'border border-rose-300' : 'border border-slate-200/80'
              }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-rose-600">
                Near SLA / Escalated
              </span>
              <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold">
                <AlertOctagon size={16} className={breachingOrNearSla.length > 0 ? 'animate-pulse' : ''} />
              </div>
            </div>
            <div className="font-display font-black text-3xl sm:text-4xl text-rose-600 mt-3 tabular-nums">
              {breachingOrNearSla.length}
            </div>
            <p className="text-xs text-rose-600/80 mt-1 font-medium flex items-center justify-between">
              <span>≤ 6h remaining or breach</span>
              <ArrowUpRight size={13} className="text-rose-400" />
            </p>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-rose-500" />
          </motion.div>

          {/* Tile 3: Resolved (7 Days) */}
          <motion.div
            whileHover={{ y: -3 }}
            onClick={() => navigate('/admin/tickets?status=resolved')}
            className="bg-white/80 backdrop-blur-xl rounded-2xl border border-slate-200/80 p-5 shadow-sm relative overflow-hidden cursor-pointer transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-600">
                Resolved (7 Days)
              </span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                <CheckCircle2 size={16} />
              </div>
            </div>
            <div className="font-display font-black text-3xl sm:text-4xl text-emerald-600 mt-3 tabular-nums">
              {resolvedThisWeek.length}
            </div>
            <p className="text-xs text-slate-500 mt-1 font-medium flex items-center justify-between">
              <span>Geo-verified with proof photograph</span>
              <ArrowUpRight size={13} className="text-emerald-500" />
            </p>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-500" />
          </motion.div>

          {/* Tile 4: Active Disputes */}
          <motion.div
            whileHover={{ y: -3 }}
            onClick={() => navigate('/admin/disputes')}
            className={`bg-white/80 backdrop-blur-xl rounded-2xl p-5 shadow-sm relative overflow-hidden cursor-pointer transition-all ${activeDisputesCount > 0 ? 'border border-[#B8860B]/40' : 'border border-slate-200/80'
              }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#B8860B]">
                Active Disputes
              </span>
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-[#B8860B] flex items-center justify-center font-bold">
                <AlertTriangle size={16} />
              </div>
            </div>
            <div className="font-display font-black text-3xl sm:text-4xl text-[#B8860B] mt-3 tabular-nums">
              {activeDisputesCount}
            </div>
            <p className="text-xs text-slate-500 mt-1 font-medium flex items-center justify-between">
              <span>Awaiting executive ruling</span>
              <ArrowUpRight size={13} className="text-[#B8860B]" />
            </p>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#B8860B]" />
          </motion.div>

        </div>

        {/* ── 4. DEPARTMENT BENCHMARK & WORKLOAD MONITOR ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Department Workload Distribution (2 Cols) */}
          <div className="lg:col-span-2 bg-white/80 backdrop-blur-xl rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-sm">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#1C3557]/10 text-[#1C3557] flex items-center justify-center">
                  <Layers size={15} />
                </div>
                <div>
                  <h3 className="font-display font-bold text-sm sm:text-base text-[#1C3557]">
                    Department Workload & SLA Integrity
                  </h3>
                  <p className="text-[11px] text-slate-400">Live operational load distribution across major civic wings</p>
                </div>
              </div>
              <button
                onClick={() => navigate('/admin/departments')}
                className="text-xs font-bold text-[#1D6FA4] hover:underline flex items-center gap-1"
              >
                <span>All Departments</span>
                <ChevronRight size={13} />
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              {departmentBreakdown.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No department activity recorded.
                </div>
              ) : (
                departmentBreakdown.map((dept) => {
                  const resolvedPct = dept.total > 0 ? Math.round((dept.resolved / dept.total) * 100) : 0
                  return (
                    <div key={dept.name} className="p-3 rounded-2xl bg-slate-50/70 border border-slate-200/60 hover:bg-white transition-all">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-bold text-[#1C3557] truncate max-w-[200px] sm:max-w-xs">{dept.name}</span>
                        <div className="flex items-center gap-3 text-[11px]">
                          <span className="text-slate-500 font-medium">{dept.open} Open</span>
                          <span className="text-emerald-600 font-bold">{dept.resolved} Resolved</span>
                          {dept.escalated > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-600 font-mono font-bold text-[10px]">
                              {dept.escalated} Breach
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Stacked Progress Bar */}
                      <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden flex">
                        <div
                          className="bg-emerald-500 h-full transition-all duration-500"
                          style={{ width: `${resolvedPct}%` }}
                          title={`Resolved: ${resolvedPct}%`}
                        />
                        <div
                          className="bg-[#1C3557] h-full transition-all duration-500"
                          style={{ width: `${100 - resolvedPct}%` }}
                          title={`Pending: ${100 - resolvedPct}%`}
                        />
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          {/* Quick Municipal Governance Action Hub (1 Col) */}
          <div className="bg-white/80 backdrop-blur-xl rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-sm flex flex-col justify-between space-y-4">
            <div>
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                <div className="w-7 h-7 rounded-lg bg-[#B8860B]/10 text-[#B8860B] flex items-center justify-center">
                  <Zap size={15} />
                </div>
                <div>
                  <h3 className="font-display font-bold text-sm sm:text-base text-[#1C3557]">
                    Command Hub Directives
                  </h3>
                  <p className="text-[11px] text-slate-400">Statutory governance quick actions</p>
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                <button
                  onClick={() => navigate('/admin/disputes')}
                  className="w-full p-3 rounded-2xl bg-slate-50 hover:bg-[#B8860B]/10 border border-slate-200/70 hover:border-[#B8860B]/30 flex items-center justify-between text-left transition group"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-base">⚖️</span>
                    <div>
                      <p className="text-xs font-bold text-[#1C3557] group-hover:text-[#B8860B]">Arbitrate Disputes</p>
                      <p className="text-[10px] text-slate-400">{activeDisputesCount} contested cases</p>
                    </div>
                  </div>
                  <ChevronRight size={14} className="text-slate-400 group-hover:translate-x-1 transition-transform" />
                </button>

                <button
                  onClick={() => navigate('/admin/staff')}
                  className="w-full p-3 rounded-2xl bg-slate-50 hover:bg-[#1D6FA4]/10 border border-slate-200/70 hover:border-[#1D6FA4]/30 flex items-center justify-between text-left transition group"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-base">👥</span>
                    <div>
                      <p className="text-xs font-bold text-[#1C3557] group-hover:text-[#1D6FA4]">Staff Deployment</p>
                      <p className="text-[10px] text-slate-400">Approve officer rosters & assignments</p>
                    </div>
                  </div>
                  <ChevronRight size={14} className="text-slate-400 group-hover:translate-x-1 transition-transform" />
                </button>

                <button
                  onClick={() => navigate('/admin/analytics')}
                  className="w-full p-3 rounded-2xl bg-slate-50 hover:bg-[#1C3557]/10 border border-slate-200/70 hover:border-[#1C3557]/30 flex items-center justify-between text-left transition group"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-base">📊</span>
                    <div>
                      <p className="text-xs font-bold text-[#1C3557]">Resolution Intelligence</p>
                      <p className="text-[10px] text-slate-400">Hotspot zones, velocity & reports</p>
                    </div>
                  </div>
                  <ChevronRight size={14} className="text-slate-400 group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            </div>

            {/* SLA Statutory Notice Badge */}
            <div className="p-3 rounded-2xl bg-[#1C3557]/05 border border-[#1C3557]/10 text-slate-600 text-[11px] leading-relaxed">
              <span className="font-bold text-[#1C3557] block mb-0.5">⚖️ Municipal SLA Notice:</span>
              Grievance escalations carry statutory administrative penalties. Ensure priority queue cases are addressed within designated SLA windows.
            </div>
          </div>

        </div>

        {/* ── 5. MAIN CRITICAL TRIAGE QUEUE ("Needs Attention" Feed) ── */}
        <div className="rounded-3xl bg-white/80 backdrop-blur-xl border border-slate-200/80 overflow-hidden shadow-sm">

          {/* Header Bar */}
          <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold border border-rose-200/60 shadow-sm">
                <Flame size={18} />
              </div>
              <div>
                <h2 className="font-display font-black text-base sm:text-lg text-[#1C3557]">
                  Critical Incident Triage Queue
                </h2>
                <p className="text-[11px] text-slate-400 font-medium">
                  Auto-Escalated breaches, Citizen Disputes, and Unassigned Emergency Reports
                </p>
              </div>
            </div>

            {/* Quick Filter Pill Switcher */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 p-1 rounded-2xl bg-slate-100/90 border border-slate-200/90 shadow-[inset_0_1px_3px_rgba(0,0,0,0.07)] overflow-x-auto scrollbar-none">
                {[
                  { id: 'all', label: 'All Critical' },
                  { id: 'escalated', label: 'SLA Escalated' },
                  { id: 'disputed', label: 'Disputes' },
                  { id: 'unassigned', label: 'Unassigned' },
                ].map(f => (
                  <button
                    key={f.id}
                    onClick={() => setFilterType(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${filterType === f.id
                      ? 'bg-[#1C3557] text-white shadow-[0_2px_8px_rgba(28,53,87,0.28)]'
                      : 'text-slate-600 hover:text-[#1C3557] hover:bg-white/70'
                      }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <button
                onClick={() => navigate('/admin/tickets')}
                className="text-xs font-bold text-[#B8860B] hover:underline px-2 py-1 flex items-center gap-1 flex-shrink-0"
              >
                <span>Full Queue</span>
                <ChevronRight size={13} />
              </button>
            </div>
          </div>

          {/* List Content */}
          {loading ? (
            <div className="py-16 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
              <div className="w-6 h-6 border-2 border-[#1C3557] border-t-transparent rounded-full animate-spin" />
              <span>Syncing municipal queue…</span>
            </div>
          ) : criticalFeed.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-2 border border-emerald-100">
                <CheckCircle2 size={24} />
              </div>
              <h3 className="font-display font-bold text-sm text-[#1C3557]">
                Zero Critical SLA Breaches
              </h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                All departments currently operating well within the India Right to Service statutory bounds.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {criticalFeed.map((ticket) => {
                const isOverdue = ticket.slaDeadline && new Date(ticket.slaDeadline) < now && ticket.status !== 'resolved'
                const isDisputed = ticket.status === 'disputed'
                const isUnassigned = !ticket.assignedTo

                return (
                  <motion.div
                    key={ticket._id}
                    whileHover={{ backgroundColor: 'rgba(28, 53, 87, 0.02)' }}
                    onClick={() => navigate(`/admin/tickets/${ticket._id}`)}
                    className="p-5 sm:p-6 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4 cursor-pointer"
                  >
                    {/* Left: Identifier, Badges, Title */}
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex items-center flex-wrap gap-2">
                        <span className="font-mono text-xs font-black text-[#1C3557] bg-[#1C3557]/10 px-2 py-0.5 rounded-lg border border-[#1C3557]/15">
                          {ticket.ticketId}
                        </span>

                        <StatusBadge status={ticket.status} size="sm" />

                        {ticket.isEscalated && (
                          <span className="bg-red-50 text-red-700 border border-red-200 text-[10px] font-mono font-black uppercase tracking-wider px-2 py-0.5 rounded-full flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse" />
                            SLA BREACH
                          </span>
                        )}

                        {isDisputed && (
                          <span className="bg-amber-50 text-amber-800 border border-amber-300 text-[10px] font-mono font-black uppercase tracking-wider px-2 py-0.5 rounded-full">
                            CITIZEN CONTESTED
                          </span>
                        )}

                        {isUnassigned && (
                          <span className="bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-mono font-black uppercase tracking-wider px-2 py-0.5 rounded-full">
                            UNASSIGNED SQUAD
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-sm font-bold text-[#1C3557] truncate pt-0.5">
                        <span className="truncate">{ticket.category?.name || 'Civic Grievance'}</span>
                        <span className="text-slate-300">•</span>
                        <span className="text-xs font-medium text-slate-500 truncate">
                          {ticket.department?.name || 'Municipal Agency'}
                        </span>
                      </div>

                      <p className="text-xs text-slate-500 line-clamp-1">
                        {ticket.description}
                      </p>
                    </div>

                    {/* Right: Operational Telemetry Columns */}
                    <div className="flex items-center gap-5 sm:gap-7 justify-between lg:justify-end text-left sm:text-right flex-shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                      <div>
                       <p className="text-[10px] uppercase font-bold text-slate-400">Assigned Officer</p>
                        {ticket.assignedTo ? (
                          <div className="flex items-center justify-end gap-1.5 mt-0.5">
                            <UserAvatar src={ticket.assignedTo.profilePhoto} name={ticket.assignedTo.name} size={20} />
                            <p className="text-xs font-bold text-slate-700 truncate max-w-[130px]">
                              {ticket.assignedTo.name}
                            </p>
                          </div>
                        ) : (
                          <p className="text-xs font-bold text-slate-700 mt-0.5 truncate max-w-[130px]">
                            ⚠️ Pending Assign
                          </p>
                        )}
                      </div>

                      <div>
                        <p className="text-[10px] uppercase font-bold text-slate-400">Priority Score</p>
                        <p className="text-sm font-black text-[#1C3557] mt-0.5 font-mono">
                          {ticket.priorityScore || 0}
                        </p>
                      </div>

                      <div>
                        <p className="text-[10px] uppercase font-bold text-slate-400">SLA Timeline</p>
                        <p className={`text-xs font-black mt-0.5 font-mono ${isOverdue ? 'text-red-600' : 'text-slate-700'}`}>
                          {ticket.slaDeadline
                            ? new Date(ticket.slaDeadline).toLocaleDateString([], {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                            : 'Standard SLA'}
                        </p>
                      </div>

                      <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center transition-transform group-hover:translate-x-1">
                        <ArrowRight size={14} />
                      </div>
                    </div>
                  </motion.div>
                )
              })}
            </div>
          )}
        </div>

      </main>
    </div>
  )
}
