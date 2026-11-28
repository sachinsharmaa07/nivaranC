import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Ticket, Search, Filter, ArrowUpDown, ChevronRight,
  AlertTriangle, CheckCircle2, Clock, MapPin, Users,
  Building2, ArrowRight, Eye, RefreshCw, X, ShieldAlert,
  Flame, Check
} from 'lucide-react'
import api from '../../utils/api'
import AdminNavbar from '../../components/AdminNavbar'
import StatusBadge from '../../components/StatusBadge'
import PaginationControls from '../../components/PaginationControls'
import { ErrorAlert } from '../../components/FeedbackStates'
import { getDeptColor } from '../../utils/deptColors'

export default function AdminTickets() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const [reports, setReports] = useState([])
  const [flaggedCount, setFlaggedCount] = useState(0)
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 })
  const [departments, setDepartments] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  // Filters from URL
  const statusFilter = searchParams.get('status') || ''
  const deptFilter = searchParams.get('department') || ''
  const catFilter = searchParams.get('category') || ''
  const escalatedFilter = searchParams.get('escalated') === 'true'
  const unresolvedFilter = searchParams.get('unresolved') === 'true'
  const moderationFilter = searchParams.get('moderation') || ''
  const currentPage = parseInt(searchParams.get('page'), 10) || 1

  // Local Search & Sort
  const [searchQuery, setSearchQuery] = useState('')
  const [sortField, setSortField] = useState('priorityScore') // 'priorityScore' | 'createdAt' | 'slaDeadline'
  const [sortOrder, setSortOrder] = useState('desc')

  useEffect(() => {
    fetchInitialData()
  }, [])

  const fetchInitialData = async () => {
    try {
      setLoading(true)
      const [deptRes, catRes] = await Promise.all([
        api.get('/api/departments'),
        api.get('/api/categories'),
      ])
      setDepartments(deptRes.data.departments || [])
      setCategories(catRes.data.categories || [])
      await fetchReports(currentPage)
    } catch (err) {
      console.error('Error loading tickets console:', err)
    } finally {
      setLoading(false)
    }
  }

  const fetchReports = async (page = 1, silent = false) => {
    try {
      if (!silent) setLoading(true)
      else setRefreshing(true)
      setError('')

      const params = { page, limit: 20 }
      if (statusFilter && statusFilter !== 'open') params.status = statusFilter
      if (deptFilter) params.department = deptFilter
      if (catFilter) params.category = catFilter
      if (escalatedFilter) params.escalated = 'true'
      if (unresolvedFilter) params.unresolved = 'true'
      if (moderationFilter) params.moderation = moderationFilter

      const res = await api.get('/api/reports', { params })
      setReports(res.data.reports || [])
      if (typeof res.data.flaggedCount === 'number') {
        setFlaggedCount(res.data.flaggedCount)
      }
      if (res.data.pagination) {
        setPagination(res.data.pagination)
      }
    } catch (err) {
      console.error('Error fetching reports:', err)
      setError(err.message || 'Failed to fetch reports')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchReports(currentPage)
  }, [statusFilter, deptFilter, catFilter, escalatedFilter, unresolvedFilter, moderationFilter, currentPage])

  const handleFilterChange = (key, val) => {
    const nextParams = new URLSearchParams(searchParams)
    if (val) {
      nextParams.set(key, val)
    } else {
      nextParams.delete(key)
    }
    nextParams.set('page', '1')
    setSearchParams(nextParams)
  }

  const now = new Date()

  // Filter & Sorting
  const processedReports = useMemo(() => {
    return reports
      .filter((r) => {
        if (statusFilter === 'open' && r.status === 'resolved') return false
        if (!searchQuery.trim()) return true
        const q = searchQuery.toLowerCase()
        return (
          r.ticketId?.toLowerCase().includes(q) ||
          r.description?.toLowerCase().includes(q) ||
          r.category?.name?.toLowerCase().includes(q) ||
          r.department?.name?.toLowerCase().includes(q) ||
          r.assignedTo?.name?.toLowerCase().includes(q)
        )
      })
      .sort((a, b) => {
        let valA = a[sortField]
        let valB = b[sortField]

        if (sortField === 'slaDeadline') {
          valA = a.slaDeadline ? new Date(a.slaDeadline).getTime() : Infinity
          valB = b.slaDeadline ? new Date(b.slaDeadline).getTime() : Infinity
        } else if (sortField === 'createdAt') {
          valA = new Date(a.createdAt).getTime()
          valB = new Date(b.createdAt).getTime()
        } else {
          valA = a.priorityScore || 0
          valB = b.priorityScore || 0
        }

        if (sortOrder === 'asc') return valA > valB ? 1 : -1
        return valA < valB ? 1 : -1
      })
  }, [reports, statusFilter, searchQuery, sortField, sortOrder])

  // SLA Status Calculator
  const getSlaIndicator = (r) => {
    if (r.status === 'resolved') {
      return { label: 'Resolved (Met)', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
    }
    if (r.isEscalated) {
      return { label: 'SLA Escalated', bg: 'bg-red-50 text-red-700 border-red-300 animate-pulse font-black' }
    }
    if (!r.slaDeadline) {
      return { label: 'Standard', bg: 'bg-gray-100 text-gray-500 border-gray-200' }
    }
    const diffHours = (new Date(r.slaDeadline) - now) / (1000 * 60 * 60)
    if (diffHours < 0) {
      return { label: 'Breached', bg: 'bg-red-50 text-red-600 border-red-200 font-bold' }
    }
    if (diffHours <= 6) {
      return { label: `< ${Math.ceil(diffHours)}h Left`, bg: 'bg-amber-50 text-amber-700 border-amber-300 font-bold' }
    }
    return { label: `${Math.ceil(diffHours / 24)}d Remaining`, bg: 'bg-blue-50 text-blue-700 border-blue-200' }
  }

  return (
    <div
      className="min-h-screen flex flex-col font-body selection:bg-[#1C3557] selection:text-white"
      style={{
        background: '#EDF1F7',
        backgroundImage: `
          radial-gradient(ellipse 70% 50% at 20% -10%, rgba(28, 53, 87, 0.04) 0%, transparent 60%),
          radial-gradient(circle at 1px 1px, rgba(28, 53, 87, 0.035) 1px, transparent 0)
        `,
        backgroundSize: 'auto, 24px 24px',
      }}
    >
      <AdminNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-20">
        
        {/* Top Header Card */}
        <div
          className="rounded-3xl p-6 relative overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.95) 0%, rgba(255, 255, 255, 0.85) 100%)',
            backdropFilter: 'blur(30px) saturate(180%)',
            border: '1px solid rgba(255, 255, 255, 0.95)',
            boxShadow: '0 15px 40px rgba(28, 53, 87, 0.05), inset 0 1px 0 rgba(255, 255, 255, 1)',
          }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="w-2 h-2 rounded-full bg-[#B8860B] animate-pulse" />
                <span className="text-[10px] font-black uppercase tracking-widest text-[#B8860B]">
                  Master Municipal Ledger
                </span>
              </div>
              <h1 className="font-display font-black text-2xl sm:text-3xl text-[#1C3557] tracking-tight">
                All Grievances & Case Dossiers
              </h1>
              <p className="text-xs text-gray-500 mt-1">
                Filter, triage, and inspect city reports across all urban local body departments.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => fetchReports(currentPage, true)}
                disabled={loading || refreshing}
                className="p-2.5 rounded-2xl border transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
                style={{
                  background: 'rgba(255, 255, 255, 0.9)',
                  borderColor: 'rgba(28, 53, 87, 0.15)',
                  color: '#1C3557',
                }}
                title="Sync Registry"
              >
                <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
              </button>

              <button
                onClick={() => handleFilterChange('moderation', moderationFilter === 'flagged' ? '' : 'flagged')}
                className={`px-3.5 py-2.5 rounded-2xl text-xs font-black transition flex items-center gap-1.5 ${
                  moderationFilter === 'flagged'
                    ? 'bg-amber-600 text-white shadow-md'
                    : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                }`}
              >
                <ShieldAlert size={13} />
                <span>Flagged</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                  moderationFilter === 'flagged' ? 'bg-white/20 text-white' : 'bg-amber-200/70 text-amber-900'
                }`}>
                  {flaggedCount}
                </span>
              </button>

              <button
                onClick={() => handleFilterChange('escalated', escalatedFilter ? '' : 'true')}
                className={`px-3.5 py-2.5 rounded-2xl text-xs font-black transition flex items-center gap-1.5 ${
                  escalatedFilter
                    ? 'bg-red-600 text-white shadow-md'
                    : 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                }`}
              >
                <Flame size={13} />
                <span>Escalated Only</span>
              </button>
            </div>
          </div>
        </div>

        {error && <ErrorAlert message={error} onRetry={() => fetchReports(currentPage)} />}

        {/* Filter & Search Command Ribbon */}
        <div
          className="rounded-3xl p-4 sm:p-5 space-y-3"
          style={{
            background: 'rgba(255, 255, 255, 0.92)',
            backdropFilter: 'blur(30px)',
            border: '1px solid rgba(255, 255, 255, 0.95)',
            boxShadow: '0 8px 30px rgba(0, 0, 0, 0.02)',
          }}
        >
          {/* Row 1: Search Box + Sort Selector */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Ticket ID (#TKT), issue category, address, or officer name…"
                className="w-full pl-9 pr-8 py-2.5 rounded-2xl text-xs font-semibold text-[#1C3557] bg-gray-50/80 border border-gray-200 focus:outline-none focus:border-[#1C3557] focus:bg-white transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 hover:text-gray-600"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 px-3 py-2 rounded-2xl border border-gray-200 bg-gray-50/80 text-xs">
                <ArrowUpDown size={12} className="text-[#1C3557]" />
                <span className="text-[10px] uppercase font-bold text-gray-400">Sort:</span>
                <select
                  value={sortField}
                  onChange={(e) => setSortField(e.target.value)}
                  className="bg-transparent text-xs font-black text-[#1C3557] focus:outline-none cursor-pointer"
                >
                  <option value="priorityScore">Impact Score</option>
                  <option value="createdAt">Filing Date</option>
                  <option value="slaDeadline">SLA Deadline</option>
                </select>
                <button
                  type="button"
                  onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                  className="text-[10px] font-mono font-bold text-[#B8860B] pl-1"
                >
                  {sortOrder === 'asc' ? '▲ ASC' : '▼ DESC'}
                </button>
              </div>
            </div>
          </div>

          {/* Row 2: Selectors for Status, Department, Category */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            {/* Status Dropdown */}
            <select
              value={statusFilter}
              onChange={(e) => handleFilterChange('status', e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl text-xs font-bold text-[#1C3557] bg-gray-50/80 border border-gray-200 focus:outline-none focus:bg-white"
            >
              <option value="">All Statuses (Everything)</option>
              <option value="open">All Open Only</option>
              <option value="reported">Reported (New)</option>
              <option value="acknowledged">Acknowledged</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="disputed">Disputed</option>
            </select>

            {/* Department Dropdown */}
            <select
              value={deptFilter}
              onChange={(e) => handleFilterChange('department', e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl text-xs font-bold text-[#1C3557] bg-gray-50/80 border border-gray-200 focus:outline-none focus:bg-white"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>

            {/* Category Dropdown */}
            <select
              value={catFilter}
              onChange={(e) => handleFilterChange('category', e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl text-xs font-bold text-[#1C3557] bg-gray-50/80 border border-gray-200 focus:outline-none focus:bg-white"
            >
              <option value="">All Problem Categories</option>
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* ── Master Tickets Data Table ── */}
        <div
          className="rounded-3xl overflow-hidden shadow-sm"
          style={{
            background: 'rgba(255, 255, 255, 0.95)',
            backdropFilter: 'blur(35px)',
            border: '1px solid rgba(255, 255, 255, 0.95)',
            boxShadow: '0 20px 60px rgba(28, 53, 87, 0.05)',
          }}
        >
          {loading ? (
            <div className="py-20 text-center text-xs text-gray-400 flex flex-col items-center gap-2">
              <div className="w-7 h-7 border-2 border-[#1C3557] border-t-transparent rounded-full animate-spin" />
              <span>Fetching Municipal Cases…</span>
            </div>
          ) : processedReports.length === 0 ? (
            <div className="py-20 text-center space-y-2">
              <Ticket size={32} className="mx-auto text-gray-300" />
              <h3 className="font-display font-bold text-sm text-[#1C3557]">
                No Grievances Match Selected Parameters
              </h3>
              <p className="text-xs text-gray-400 max-w-sm mx-auto">
                Try clearing search terms or status filters to display all municipal records.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50/60 text-[10px] font-black uppercase tracking-wider text-gray-400">
                    <th className="py-3.5 px-5">Ticket ID</th>
                    <th className="py-3.5 px-4">Grievance & Sector</th>
                    <th className="py-3.5 px-4">Current Status</th>
                    <th className="py-3.5 px-4">Impact Score</th>
                    <th className="py-3.5 px-4">Assigned Crew</th>
                    <th className="py-3.5 px-4">SLA Compliance</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-medium">
                  {processedReports.map((r) => {
                    const deptColor = getDeptColor(r.department?.name)
                    const sla = getSlaIndicator(r)

                    return (
                      <tr
                        key={r._id}
                        onClick={() => navigate(`/admin/tickets/${r._id}`)}
                        className="hover:bg-blue-50/30 transition-colors cursor-pointer group"
                      >
                        {/* Ticket ID */}
                        <td className="py-4 px-5">
                          <span className="font-mono text-xs font-black text-[#1C3557] bg-[#1C3557]/10 px-2 py-0.5 rounded-lg border border-[#1C3557]/15">
                            {r.ticketId}
                          </span>
                        </td>

                        {/* Title & Category */}
                        <td className="py-4 px-4 max-w-[240px]">
                          <p className="font-display font-black text-[#1C3557] truncate group-hover:text-[#1D6FA4] transition-colors">
                            {r.category?.name || 'Civic Problem'}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5 truncate text-[11px] text-gray-500">
                            <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: deptColor.dot }} />
                            <span className="truncate">{r.department?.name || 'Municipal Agency'}</span>
                          </div>
                        </td>

                        {/* Status */}
                        <td className="py-4 px-4">
                          <div className="flex flex-wrap items-center gap-1">
                            <StatusBadge status={r.status} size="sm" />
                            {r.moderation?.state === 'flagged' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                                Flagged
                              </span>
                            )}
                            {r.moderation?.state === 'rejected' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 border border-red-300">
                                Spam
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Priority Score */}
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-1 font-mono font-black text-sm text-[#1C3557]">
                            <span>{r.priorityScore || 0}</span>
                            <span className="text-[10px] text-gray-400 font-normal">pts</span>
                          </div>
                        </td>

                        {/* Assigned To */}
                        <td className="py-4 px-4">
                          {r.assignedTo ? (
                            <div className="flex items-center gap-1.5">
                              <div className="w-5 h-5 rounded-full bg-[#1C3557]/10 text-[#1C3557] flex items-center justify-center text-[10px] font-black">
                                {r.assignedTo.name?.[0]?.toUpperCase()}
                              </div>
                              <span className="truncate max-w-[110px] text-gray-700 font-semibold">{r.assignedTo.name}</span>
                            </div>
                          ) : (
                            <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                              Unassigned
                            </span>
                          )}
                        </td>

                        {/* SLA Compliance */}
                        <td className="py-4 px-4">
                          <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-mono border ${sla.bg}`}>
                            {sla.label}
                          </span>
                        </td>

                        {/* Action link */}
                        <td className="py-4 px-5 text-right">
                          <div className="inline-flex items-center gap-1 text-xs font-bold text-[#1C3557] group-hover:text-[#1D6FA4] transition-colors">
                            <span>Open</span>
                            <ChevronRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Controls */}
          {pagination.totalPages > 1 && (
            <div className="p-4 border-t border-gray-100 flex justify-center">
              <PaginationControls
                page={pagination.page}
                totalPages={pagination.totalPages}
                total={pagination.total}
                limit={pagination.limit}
                onPageChange={(p) => handleFilterChange('page', p.toString())}
              />
            </div>
          )}
        </div>

      </main>
    </div>
  )
}

