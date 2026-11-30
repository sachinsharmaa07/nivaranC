import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../utils/api'
import { useSocket } from '../../context/SocketContext'
import CitizenNavbar from '../../components/CitizenNavbar'
import StatusBadge from '../../components/StatusBadge'
import PaginationControls from '../../components/PaginationControls'
import { getDeptColor } from '../../utils/deptColors'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Plus, ThumbsUp, Calendar, AlertTriangle, CheckCircle,
  Clock, FileText, Filter, ChevronRight, Layers
} from 'lucide-react'

/* ── Status config for filter tabs ── */
const STATUS_TABS = [
  { key: 'all',         label: 'All',         labelHi: 'ਸਭ',     color: '#0B2545' },
  { key: 'reported',    label: 'Pending',      labelHi: 'ਲੰਬਿਤ',  color: '#F59E0B' },
  { key: 'in_progress', label: 'In Progress',  labelHi: 'ਕਾਰਵਾਈ', color: '#E65100' },
  { key: 'resolved',    label: 'Resolved',     labelHi: 'ਹੱਲ',    color: '#00875A' },
  { key: 'disputed',    label: 'Disputed',     labelHi: 'ਵਿਵਾਦ',  color: '#DC2626' },
]

const STATUS_GLOW = {
  resolved:    'status-glow-green',
  acknowledged:'status-glow-amber',
  in_progress: 'status-glow-orange',
  disputed:    'status-glow-red',
  reported:    '',
}

const PRIORITY_DOT = (score) => {
  if (score >= 50) return { dot: 'bg-red-500',    label: 'High',   glow: 'status-glow-red' }
  if (score >= 25) return { dot: 'bg-amber-400',  label: 'Med',    glow: 'status-glow-amber' }
  return               { dot: 'bg-[#00875A]',    label: 'Low',    glow: '' }
}

/* ── 3D tilt micro-interaction ── */
function useTilt(ref) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const handleMove = (e) => {
      const rect = el.getBoundingClientRect()
      const x = e.clientX - rect.left, y = e.clientY - rect.top
      const tX = ((y - rect.height / 2) / (rect.height / 2)) * 4
      const tY = ((rect.width / 2 - x) / (rect.width / 2)) * 4
      el.style.transform = `perspective(900px) rotateX(${tX}deg) rotateY(${tY}deg) scale3d(1.015,1.015,1.015)`
    }
    const handleLeave = () => { el.style.transform = '' }
    el.addEventListener('mousemove', handleMove)
    el.addEventListener('mouseleave', handleLeave)
    return () => { el.removeEventListener('mousemove', handleMove); el.removeEventListener('mouseleave', handleLeave) }
  }, [ref])
}

/* ── Report card ── */
function ReportCard({ report, index, onUpvote }) {
  const navigate = useNavigate()
  const ref = { current: null }
  const cardRef = { current: null }
  useTilt(cardRef)
  const dept = report.category?.department
  const deptColor = getDeptColor(dept?.name || report.department?.name)
  const priority = PRIORITY_DOT(report.priorityScore || 0)
  const glowClass = STATUS_GLOW[report.status] || ''

  return (
    <motion.div
      ref={el => { cardRef.current = el }}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 22, delay: index * 0.06 }}
      onClick={() => navigate(`/citizen/reports/${report._id}`)}
      className="group cursor-pointer rounded-2xl p-5 relative overflow-hidden transition-shadow duration-200 hover:shadow-xl"
      style={{
        background: 'rgba(255,255,255,0.78)',
        backdropFilter: 'blur(24px) saturate(160%)',
        WebkitBackdropFilter: 'blur(24px) saturate(160%)',
        border: '1px solid rgba(255,255,255,0.95)',
        boxShadow: '0 4px 24px rgba(0,0,0,0.07), 0 1px 4px rgba(0,0,0,0.04), inset 0 1px 0 rgba(255,255,255,1)',
        transformStyle: 'preserve-3d',
        willChange: 'transform',
        transition: 'transform 0.15s ease, box-shadow 0.2s ease',
      }}
    >
      {/* Left accent bar */}
      <div className="absolute left-0 top-4 bottom-4 w-[3px] rounded-full" style={{ background: deptColor.dot }} />

      {/* Top row */}
      <div className="flex items-start justify-between gap-2 mb-3 pl-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 mb-1">
            <span className="font-mono text-[10px] font-bold text-gray-400">{report.ticketId}</span>
            {report.municipality?.name && (
              <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full" style={{ background: 'rgba(11,37,69,0.06)', color: '#0B2545', border: '1px solid rgba(11,37,69,0.1)' }}>
                {report.municipality.name}
              </span>
            )}
          </div>
          <p className="font-display font-semibold text-[#0B2545] text-sm truncate">{report.category?.name || 'Issue'}</p>
          {(dept?.name || report.department?.name) && (
            <p className="text-xs font-medium mt-0.5 truncate" style={{ color: deptColor.text }}>{dept?.name || report.department?.name}</p>
          )}
          {report.moderation?.state === 'flagged' && (
            <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
              Under Moderation Review
            </span>
          )}
          {report.moderation?.state === 'rejected' && (
            <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-red-100 text-red-700 border border-red-200">
              Not Approved
            </span>
          )}
        </div>
        <div className={`flex-shrink-0 rounded-full ${glowClass}`}>
          <StatusBadge status={report.status} size="sm" />
        </div>
      </div>

      {/* Photo */}
      {report.photoUrl && (
        <div className="pl-3 mb-3">
          <img src={report.photoUrl} alt="Report" className="w-full h-28 object-cover rounded-xl border border-black/05" />
        </div>
      )}

      {/* Description */}
      <p className="pl-3 text-xs text-gray-500 line-clamp-2 mb-4 leading-relaxed">{report.description}</p>

      {/* Footer */}
      <div className="pl-3 flex items-center justify-between pt-3 border-t border-black/06">
        <div className="flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${priority.dot}`} />
          <span className="text-[10px] text-gray-400 font-medium">{priority.label} priority</span>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={(e) => { e.stopPropagation(); onUpvote(report._id) }}
            className="flex items-center gap-1 text-xs text-gray-400 hover:text-[#E65100] transition-colors font-medium"
          >
            <ThumbsUp size={11} />
            <span>{report.upvotes?.length || 0}</span>
          </button>
          <span className="flex items-center gap-1 text-[10px] text-gray-400">
            <Calendar size={10} />
            {new Date(report.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
          </span>
          <ChevronRight size={14} className="text-gray-300 group-hover:text-[#E65100] group-hover:translate-x-0.5 transition-all duration-200" />
        </div>
      </div>

      {/* Hover glare */}
      <div className="absolute top-0 left-0 right-0 h-1/3 rounded-t-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.5) 0%, transparent 100%)' }} />
    </motion.div>
  )
}

/* ── Empty state ── */
function EmptyState() {
  const navigate = useNavigate()
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      className="rounded-3xl p-12 text-center relative overflow-hidden"
      style={{
        background: 'rgba(255,255,255,0.78)',
        backdropFilter: 'blur(24px) saturate(160%)',
        WebkitBackdropFilter: 'blur(24px) saturate(160%)',
        border: '1px solid rgba(255,255,255,0.95)',
        boxShadow: '0 4px 24px rgba(0,0,0,0.07), inset 0 1px 0 rgba(255,255,255,1)',
      }}
    >
      <div className="absolute top-6 right-8 text-6xl opacity-5 select-none font-display font-black">ਨਿਵਾਰਣ</div>
      <div className="w-20 h-20 mx-auto mb-5 rounded-2xl flex items-center justify-center" style={{ background: 'linear-gradient(135deg, rgba(230,81,0,0.1) 0%, rgba(255,122,0,0.07) 100%)', border: '1px solid rgba(230,81,0,0.15)' }}>
        <FileText size={32} className="text-[#E65100] opacity-70" />
      </div>
      <h3 className="font-display font-bold text-[#0B2545] text-xl mb-2">No reports yet</h3>
      <p className="text-xs text-gray-400 mb-1">ਅਜੇ ਕੋਈ ਸ਼ਿਕਾਇਤ ਦਰਜ ਨਹੀਂ</p>
      <p className="text-sm text-gray-500 mb-6 max-w-xs mx-auto leading-relaxed">Start by filing your first civic complaint. Your voice matters for a better city.</p>
      <button
        onClick={() => navigate('/citizen/report')}
        className="px-6 py-3 rounded-xl font-semibold text-sm text-white transition-all duration-200 hover:scale-105 active:scale-95"
        style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)', boxShadow: '0 8px 24px rgba(230,81,0,0.3)' }}
      >
        Report an Issue
      </button>
    </motion.div>
  )
}

function MyReports() {
  const [reports, setReports] = useState([])
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState('all')
  const { socket } = useSocket()
  const navigate = useNavigate()

  useEffect(() => { fetchMyReports(1) }, [])

  useEffect(() => {
    if (!socket) return
    const handleStatusUpdate = (data) => {
      setReports((prev) =>
        prev.map((r) =>
          r._id === data.reportId
            ? { ...r, status: data.status, resolutionNote: data.resolutionNote || r.resolutionNote }
            : r
        )
      )
    }
    socket.on('status_update', handleStatusUpdate)
    return () => { socket.off('status_update', handleStatusUpdate) }
  }, [socket])

  const fetchMyReports = async (page = 1) => {
    try {
      setLoading(true)
      const response = await api.get('/api/reports/mine', { params: { page, limit: 20 } })
      setReports(response.data.reports || [])
      if (response.data.pagination) setPagination(response.data.pagination)
    } catch {
      setError('Failed to fetch reports')
    } finally {
      setLoading(false)
    }
  }

  const handleUpvote = async (reportId) => {
    try {
      await api.post(`/api/reports/${reportId}/upvote`)
      fetchMyReports()
    } catch { /* ignore */ }
  }

  const filtered = activeTab === 'all' ? reports : reports.filter(r => r.status === activeTab)

  const bgStyle = {
    background: '#FDFBF7',
    backgroundImage: 'radial-gradient(rgba(11,37,69,0.04) 1px, transparent 1px)',
    backgroundSize: '28px 28px',
  }

  if (loading) {
    return (
      <div style={bgStyle} className="min-h-screen">
        <CitizenNavbar />
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="flex flex-col items-center gap-4">
            <div className="relative w-14 h-14">
              <div className="absolute inset-0 rounded-full border-4 border-[#E65100]/20" />
              <div className="absolute inset-0 rounded-full border-4 border-t-[#E65100] border-r-transparent border-b-transparent border-l-transparent animate-spin" />
            </div>
            <div className="text-center">
              <p className="text-sm font-semibold text-[#0B2545]">Loading your reports…</p>
              <p className="text-xs text-gray-400 mt-0.5">ਤੁਹਾਡੀਆਂ ਸ਼ਿਕਾਇਤਾਂ ਲੋਡ ਹੋ ਰਹੀਆਂ ਹਨ</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={bgStyle} className="min-h-screen">
      <CitizenNavbar />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }} className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-widest uppercase text-[#E65100] mb-1">ਮੇਰੀਆਂ ਸ਼ਿਕਾਇਤਾਂ</p>
            <h1 className="font-display text-3xl font-bold text-[#0B2545]">My Reports</h1>
            <p className="text-sm text-gray-400 mt-1">{pagination.total} report{pagination.total !== 1 ? 's' : ''} filed · Punjab RTS Act 2011</p>
          </div>
          <button
            onClick={() => navigate('/citizen/report')}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm text-white transition-all duration-200 hover:scale-105 active:scale-95 self-start sm:self-auto"
            style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)', boxShadow: '0 6px 20px rgba(230,81,0,0.28)' }}
          >
            <Plus size={15} /> New Report
          </button>
        </motion.div>

        {error && (
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm font-medium" style={{ background: 'rgba(220,38,38,0.08)', color: '#DC2626', border: '1px solid rgba(220,38,38,0.15)' }}>
            <AlertTriangle size={14} />{error}
          </div>
        )}

        {/* Filter tabs */}
        {reports.length > 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }} className="flex items-center gap-2 flex-wrap">
            <Filter size={13} className="text-gray-400 mr-1" />
            {STATUS_TABS.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all duration-200"
                style={activeTab === tab.key ? {
                  background: `${tab.color}15`,
                  color: tab.color,
                  border: `1px solid ${tab.color}30`,
                  boxShadow: `0 2px 8px ${tab.color}20`,
                } : {
                  background: 'rgba(255,255,255,0.72)',
                  color: '#6B7280',
                  border: '1px solid rgba(0,0,0,0.07)',
                }}
              >
                {tab.label}
                <span className="opacity-60">{tab.labelHi}</span>
              </button>
            ))}
          </motion.div>
        )}

        {/* Cards */}
        <AnimatePresence mode="wait">
          {filtered.length === 0 && !loading ? (
            <EmptyState />
          ) : (
            <motion.div key={activeTab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((report, i) => (
                <ReportCard key={report._id} report={report} index={i} onUpvote={handleUpvote} />
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <PaginationControls
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            limit={pagination.limit}
            onPageChange={(newPage) => fetchMyReports(newPage)}
          />
        )}
      </main>
    </div>
  )
}

export default MyReports
