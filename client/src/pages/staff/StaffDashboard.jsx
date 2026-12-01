import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  HardHat, Radio, MapPin, Clock, ArrowRight,
  Flame, CheckCircle2, AlertCircle, RefreshCw,
  Search, Filter, Users, Eye, Sparkles, ChevronRight,
  Navigation, ShieldAlert, Zap
} from 'lucide-react'
import { useSocket } from '../../context/SocketContext'
import { useAuth } from '../../context/AuthContext'
import api from '../../utils/api'
import StatusBadge from '../../components/StatusBadge'
import StaffNavbar from '../../components/StaffNavbar'
import { getDeptColor } from '../../utils/deptColors'

/* ── Priority Visual Pill ── */
function PriorityPill({ score = 0 }) {
  const isHigh = score >= 50
  const isMed = score >= 25 && score < 50
  const color = isHigh ? '#E65100' : isMed ? '#D97706' : '#00875A'
  const bg = isHigh ? 'rgba(230, 81, 0, 0.08)' : isMed ? 'rgba(217, 119, 6, 0.08)' : 'rgba(0, 135, 90, 0.08)'
  const border = isHigh ? 'rgba(230, 81, 0, 0.2)' : isMed ? 'rgba(217, 119, 6, 0.2)' : 'rgba(0, 135, 90, 0.2)'
  const label = isHigh ? 'CRITICAL' : isMed ? 'ELEVATED' : 'ROUTINE'

  return (
    <div
      className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black font-mono tracking-wider"
      style={{ background: bg, border: `1px solid ${border}`, color }}
    >
      <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: color }} />
      <span>{label}</span>
      <span className="opacity-60">[{score}]</span>
    </div>
  )
}

/* ── Filter / Status Navigation Tabs ── */
const TABS = [
  { key: 'all', label: 'All Jobs', statuses: null, icon: Zap },
  { key: 'new', label: 'New / Dispatch', statuses: ['reported', 'acknowledged'], icon: AlertCircle },
  { key: 'in_progress', label: 'On Ground', statuses: ['in_progress'], icon: Flame },
  { key: 'resolved', label: 'Completed', statuses: ['resolved'], icon: CheckCircle2 },
]

export default function StaffDashboard() {
  const { socket } = useSocket()
  const navigate = useNavigate()

  const { user } = useAuth()
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('priority') // 'priority' | 'newest' | 'upvotes'

  useEffect(() => {
    fetchAssigned()
  }, [])

  useEffect(() => {
    if (!socket) return
    const handleNew = () => fetchAssigned(true)
    socket.on('new_assignment', handleNew)
    socket.on('report_updated', handleNew)
    return () => {
      socket.off('new_assignment', handleNew)
      socket.off('report_updated', handleNew)
    }
  }, [socket])

  const fetchAssigned = async (isSilent = false) => {
    try {
      if (!isSilent) setLoading(true)
      else setRefreshing(true)
      setError('')
      const res = await api.get('/api/reports/department')
      setReports(res.data.reports || [])
    } catch {
      setError('Unable to sync assigned queue. Please check your network.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  // Count summaries
  const totalCount = reports.length
  const newCount = reports.filter(r => ['reported', 'acknowledged'].includes(r.status)).length
  const onGroundCount = reports.filter(r => r.status === 'in_progress').length
  const resolvedCount = reports.filter(r => r.status === 'resolved').length
  const myRated = reports.filter(r => (r.assignedTo?._id === user?._id || r.assignedTo === user?._id) && typeof r.rating?.score === 'number')
  const myAvgRating = myRated.length > 0
    ? (myRated.reduce((sum, r) => sum + r.rating.score, 0) / myRated.length).toFixed(1)
    : '—'

  // Filtering & Search
  const filteredReports = useMemo(() => {
    const currentTabObj = TABS.find(t => t.key === activeTab)
    let list = currentTabObj?.statuses
      ? reports.filter(r => currentTabObj.statuses.includes(r.status))
      : reports

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      list = list.filter(r =>
        r.ticketId?.toLowerCase().includes(q) ||
        r.category?.name?.toLowerCase().includes(q) ||
        r.description?.toLowerCase().includes(q) ||
        r.department?.name?.toLowerCase().includes(q)
      )
    }

    return [...list].sort((a, b) => {
      if (sortBy === 'priority') {
        return (b.priorityScore || 0) - (a.priorityScore || 0)
      }
      if (sortBy === 'newest') {
        return new Date(b.createdAt) - new Date(a.createdAt)
      }
      if (sortBy === 'upvotes') {
        return (b.upvotes?.length || b.reportCount || 0) - (a.upvotes?.length || a.reportCount || 0)
      }
      return 0
    })
  }, [reports, activeTab, searchQuery, sortBy])

  const formatAge = (createdAt) => {
    if (!createdAt) return 'Recent'
    const hours = Math.floor((Date.now() - new Date(createdAt)) / (1000 * 60 * 60))
    if (hours < 1) return 'Just now'
    if (hours < 24) return `${hours}h ago`
    const days = Math.floor(hours / 24)
    return `${days}d ago`
  }

  return (
    <div
      className="min-h-screen flex flex-col font-body selection:bg-[#0284C7] selection:text-white"
      style={{
        background: '#F0F4F8',
        backgroundImage: `
          radial-gradient(ellipse 70% 50% at 15% -10%, rgba(2, 132, 199, 0.08) 0%, transparent 60%),
          radial-gradient(ellipse 60% 50% at 85% 110%, rgba(0, 135, 90, 0.06) 0%, transparent 60%),
          radial-gradient(circle at 1px 1px, rgba(11, 37, 69, 0.035) 1px, transparent 0)
        `,
        backgroundSize: 'auto, auto, 24px 24px',
      }}
    >
      <StaffNavbar activeCount={newCount + onGroundCount} />

      {/* Main Container - Mobile First Focus (max-w-2xl) */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 py-5 space-y-5 pb-24">

        {/* Top Field Operations Header Card */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-3xl p-5 sm:p-6"
          style={{
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.92) 0%, rgba(255, 255, 255, 0.8) 100%)',
            backdropFilter: 'blur(30px) saturate(180%)',
            WebkitBackdropFilter: 'blur(30px) saturate(180%)',
            border: '1px solid rgba(255, 255, 255, 0.95)',
            boxShadow: '0 20px 50px rgba(2, 132, 199, 0.07), inset 0 1px 0 rgba(255, 255, 255, 1)',
          }}
        >
          {/* Subtle Ambient Decorative Ring */}
          <div
            className="absolute -top-12 -right-12 w-36 h-36 rounded-full pointer-events-none opacity-20"
            style={{ background: 'radial-gradient(circle, #0284C7 0%, transparent 70%)' }}
          />

          <div className="flex items-start justify-between gap-3 relative">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider mb-2"
                style={{ background: 'rgba(2, 132, 199, 0.08)', color: '#0284C7', border: '1px solid rgba(2, 132, 199, 0.2)' }}>
                <Radio size={10} className="animate-pulse" />
                <span>Live Municipal Tactical Queue</span>
              </div>
              <h1 className="font-display font-black text-2xl sm:text-3xl text-[#0B2545] tracking-tight">
                Field Operations Command
              </h1>
              <p className="text-xs text-gray-500 mt-1 max-w-md font-medium">
                Real-time grievance assignments prioritized by impact algorithms and SLA service levels.
              </p>
            </div>

            <button
              type="button"
              onClick={() => fetchAssigned(false)}
              disabled={loading || refreshing}
              className="p-2.5 rounded-2xl border transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
              style={{
                background: 'rgba(255, 255, 255, 0.9)',
                borderColor: 'rgba(2, 132, 199, 0.2)',
                color: '#0284C7',
                boxShadow: '0 4px 12px rgba(2, 132, 199, 0.1)',
              }}
              title="Refresh Queue"
            >
              <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
            </button>
          </div>

          {/* Quick Telemetry Metric Tiles */}
          <div className="grid grid-cols-3 gap-2.5 mt-5">
            {[
              { label: 'Pending Action', count: newCount, color: '#D97706', bg: 'rgba(217, 119, 6, 0.06)', border: 'rgba(217, 119, 6, 0.18)' },
              { label: 'Work In Progress', count: onGroundCount, color: '#0284C7', bg: 'rgba(2, 132, 199, 0.06)', border: 'rgba(2, 132, 199, 0.18)' },
              { label: 'Closed / Verified', count: resolvedCount, color: '#00875A', bg: 'rgba(0, 135, 90, 0.06)', border: 'rgba(0, 135, 90, 0.18)' },
              { label: 'My Avg Rating', count: myAvgRating === '—' ? '—' : `★ ${myAvgRating}`, color: '#D97706', bg: 'rgba(217, 119, 6, 0.06)', border: 'rgba(217, 119, 6, 0.18)' },
            ].map(m => (
              <div
                key={m.label}
                className="p-3 rounded-2xl text-center transition-transform hover:scale-[1.02]"
                style={{
                  background: m.bg,
                  border: `1px solid ${m.border}`,
                  backdropFilter: 'blur(10px)',
                }}
              >
                <div className="font-display font-black text-2xl leading-none" style={{ color: m.color }}>
                  {m.count}
                </div>
                <div className="text-[9px] font-bold uppercase tracking-wider text-gray-500 mt-1">
                  {m.label}
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Search & Sort Tactical Filter Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search by Ticket ID, locality or category…"
              className="w-full pl-9 pr-4 py-2.5 rounded-2xl text-xs font-semibold text-[#0B2545] transition-all focus:outline-none"
              style={{
                background: 'rgba(255, 255, 255, 0.85)',
                border: '1px solid rgba(2, 132, 199, 0.18)',
                boxShadow: '0 4px 15px rgba(0, 0, 0, 0.02)',
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            )}
          </div>

          {/* Sort Selector */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl text-xs"
            style={{
              background: 'rgba(255, 255, 255, 0.85)',
              border: '1px solid rgba(2, 132, 199, 0.18)',
            }}>
            <Filter size={12} className="text-[#0284C7]" />
            <span className="text-[10px] uppercase font-bold text-gray-400">Sort:</span>
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value)}
              className="bg-transparent text-xs font-bold text-[#0B2545] focus:outline-none cursor-pointer"
            >
              <option value="priority">High Impact First</option>
              <option value="newest">Recently Assigned</option>
              <option value="upvotes">Community Upvotes</option>
            </select>
          </div>
        </div>

        {/* Fluid Horizontal Scrollable Status Filter Tabs */}
        <div
          className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none"
          style={{ scrollSnapType: 'x mandatory' }}
        >
          {TABS.map(tab => {
            const isActive = activeTab === tab.key
            const Icon = tab.icon
            const count = tab.statuses
              ? reports.filter(r => tab.statuses.includes(r.status)).length
              : totalCount

            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className="flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-black transition-all flex-shrink-0 active:scale-95"
                style={{
                  scrollSnapAlign: 'start',
                  background: isActive
                    ? 'linear-gradient(135deg, #0284C7 0%, #0369A1 100%)'
                    : 'rgba(255, 255, 255, 0.78)',
                  color: isActive ? '#FFFFFF' : '#0B2545',
                  border: isActive
                    ? '1px solid rgba(2, 132, 199, 0.4)'
                    : '1px solid rgba(255, 255, 255, 0.9)',
                  boxShadow: isActive
                    ? '0 6px 20px rgba(2, 132, 199, 0.35)'
                    : '0 4px 12px rgba(0, 0, 0, 0.03)',
                  backdropFilter: 'blur(15px)',
                }}
              >
                <Icon size={12} className={isActive ? 'text-white' : 'text-[#0284C7]'} />
                <span>{tab.label}</span>
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold"
                  style={{
                    background: isActive ? 'rgba(255, 255, 255, 0.22)' : 'rgba(11, 37, 69, 0.06)',
                    color: isActive ? '#FFFFFF' : '#0284C7',
                  }}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        {/* Error Notification */}
        {error && (
          <div
            className="p-3.5 rounded-2xl text-xs flex items-center gap-2 font-medium"
            style={{
              background: 'rgba(220, 38, 38, 0.08)',
              border: '1px solid rgba(220, 38, 38, 0.2)',
              color: '#DC2626',
            }}
          >
            <AlertCircle size={14} className="flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Ticket List Queue */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div
                key={i}
                className="rounded-3xl p-5 animate-pulse space-y-3"
                style={{
                  background: 'rgba(255, 255, 255, 0.65)',
                  border: '1px solid rgba(255, 255, 255, 0.8)',
                }}
              >
                <div className="flex justify-between items-center">
                  <div className="h-4 w-28 bg-gray-200 rounded-lg" />
                  <div className="h-5 w-20 bg-gray-200 rounded-full" />
                </div>
                <div className="h-5 w-3/4 bg-gray-200 rounded-lg" />
                <div className="h-3 w-full bg-gray-100 rounded-lg" />
                <div className="flex justify-between pt-2">
                  <div className="h-4 w-24 bg-gray-200 rounded-lg" />
                  <div className="h-4 w-16 bg-gray-200 rounded-lg" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredReports.length === 0 ? (
          /* Empty State */
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-3xl p-10 text-center space-y-3"
            style={{
              background: 'rgba(255, 255, 255, 0.75)',
              backdropFilter: 'blur(20px)',
              border: '1px solid rgba(255, 255, 255, 0.9)',
              boxShadow: '0 8px 30px rgba(0, 0, 0, 0.03)',
            }}
          >
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto text-[#0284C7]"
              style={{
                background: 'rgba(2, 132, 199, 0.08)',
                border: '1px solid rgba(2, 132, 199, 0.2)',
              }}
            >
              <CheckCircle2 size={30} />
            </div>
            <h3 className="font-display font-black text-lg text-[#0B2545]">
              No Tickets In This View
            </h3>
            <p className="text-xs text-gray-500 max-w-xs mx-auto leading-relaxed">
              {searchQuery
                ? 'No assigned complaints matched your query. Try clearing your search.'
                : 'All assigned tasks in this segment have been serviced or none have been assigned yet.'}
            </p>
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-xs font-bold text-[#0284C7] underline"
              >
                Clear Search Query
              </button>
            )}
          </motion.div>
        ) : (
          /* Ticket Cards Feed */
          <div className="space-y-3.5">
            <AnimatePresence mode="popLayout">
              {filteredReports.map((report, idx) => {
                const deptColor = getDeptColor(report.department?.name)
                const isUrgent = (report.priorityScore || 0) >= 50
                const isClosed = report.status === 'resolved'

                return (
                  <motion.div
                    key={report._id}
                    layout
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.2, delay: idx * 0.03 }}
                    onClick={() => navigate(`/staff/tickets/${report._id}`)}
                    className="group relative rounded-3xl p-4 sm:p-5 cursor-pointer transition-all duration-200 active:scale-[0.98]"
                    style={{
                      background: 'rgba(255, 255, 255, 0.88)',
                      backdropFilter: 'blur(30px) saturate(190%)',
                      WebkitBackdropFilter: 'blur(30px) saturate(190%)',
                      border: isUrgent
                        ? '1.5px solid rgba(230, 81, 0, 0.35)'
                        : '1px solid rgba(255, 255, 255, 0.95)',
                      boxShadow: '0 8px 30px rgba(11, 37, 69, 0.05), inset 0 1px 0 rgba(255, 255, 255, 1)',
                    }}
                  >
                    {/* Top Row: Ticket ID + Priority + Status */}
                    <div className="flex items-start justify-between gap-2 mb-2.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-black text-[#0284C7] bg-[#0284C7]/10 px-2 py-0.5 rounded-lg border border-[#0284C7]/20">
                          {report.ticketId || '#TKT'}
                        </span>
                        <PriorityPill score={report.priorityScore || 0} />
                      </div>

                      <StatusBadge status={report.status} size="sm" />
                    </div>

                    {/* Middle: Category Title & Description */}
                    <div className="space-y-1 mb-3">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display font-black text-base text-[#0B2545] group-hover:text-[#0284C7] transition-colors line-clamp-1">
                          {report.category?.name || 'Civic Issue'}
                        </h4>
                        <ChevronRight size={16} className="text-gray-400 group-hover:translate-x-1 transition-transform flex-shrink-0" />
                      </div>

                      <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">
                        {report.description || 'No description provided.'}
                      </p>
                    </div>

                    {/* Image Thumbnail preview if present */}
                    {report.photoUrl && (
                      <div className="mb-3 rounded-2xl overflow-hidden h-28 w-full relative bg-gray-100 border border-black/5">
                        <img
                          src={report.photoUrl}
                          alt="Inspection"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                        />
                        <span className="absolute bottom-2 left-2 bg-black/65 backdrop-blur-md text-white text-[9px] font-mono px-2 py-0.5 rounded-full">
                          Site Photo Attached
                        </span>
                      </div>
                    )}

                    {/* Bottom Metadata Strip: Dept + Time + Community backing */}
                    <div className="pt-2.5 border-t border-gray-100/80 flex items-center justify-between text-[11px] text-gray-400 font-medium">
                      <div className="flex items-center gap-1.5 truncate max-w-[55%]">
                        <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: deptColor.dot }} />
                        <span className="truncate text-gray-600 font-semibold" style={{ color: deptColor.text }}>
                          {report.department?.name || 'Municipal Agency'}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 flex-shrink-0">
                        <span className="flex items-center gap-1 font-mono text-gray-500">
                          <Users size={11} className="text-gray-400" />
                          <span>{report.reportCount || 1} reported</span>
                        </span>

                        <span className="flex items-center gap-1 font-mono text-gray-400">
                          <Clock size={11} />
                          <span>{formatAge(report.createdAt)}</span>
                        </span>
                      </div>
                    </div>

                  </motion.div>
                )
              })}
            </AnimatePresence>
          </div>
        )}

      </main>
    </div>
  )
}