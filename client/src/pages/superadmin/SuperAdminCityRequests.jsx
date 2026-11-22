import { useState, useEffect, useCallback } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Globe2, Search, Filter, CheckCircle2, Clock, MapPin,
  TrendingUp, ArrowRight, Mail, Sparkles, Check, AlertCircle,
  Building2, FileText, Trash2, Edit3, X, RefreshCw, Send, Plus,
  Users, Phone, ShieldCheck, ShieldAlert
} from 'lucide-react'
import api from '../../utils/api'
import SuperAdminLayout from './SuperAdminLayout'
import PaginationControls from '../../components/PaginationControls'

const STATUS_OPTIONS = [
  { key: 'all', label: 'All Requests' },
  { key: 'open', label: 'Citizen Demand' },
  { key: 'planned', label: 'Rollout Scheduled' },
  { key: 'added', label: 'Live Onboarded' },
  { key: 'dismissed', label: 'Dismissed' },
]

const STATUS_BADGE = {
  open: { label: 'Citizen Demand', bg: 'bg-sky-50', text: 'text-sky-700', border: 'border-sky-200/80', dot: 'bg-sky-500' },
  planned: { label: 'Rollout Scheduled', bg: 'bg-amber-50', text: 'text-amber-800', border: 'border-amber-200/80', dot: 'bg-amber-500' },
  added: { label: 'Live Onboarded', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200/80', dot: 'bg-emerald-500' },
  dismissed: { label: 'Dismissed', bg: 'bg-slate-100', text: 'text-slate-600', border: 'border-slate-200/80', dot: 'bg-slate-400' },
}

export default function SuperAdminCityRequests() {
  const navigate = useNavigate()
  const [requests, setRequests] = useState([])
  const [stats, setStats] = useState({
    open: 0,
    planned: 0,
    added: 0,
    dismissed: 0,
    totalRequests: 0,
    totalCitizenSignals: 0
  })
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 })
  const [statusFilter, setStatusFilter] = useState('all')
  const [stateFilter, setStateFilter] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionLoading, setActionLoading] = useState(null)
  const [successMsg, setSuccessMsg] = useState('')

  // Internal Notes Modal State
  const [notesModal, setNotesModal] = useState(null) // holds selected city request
  const [noteContent, setNoteContent] = useState('')
  const [savingNote, setSavingNote] = useState(false)

  // Delete Confirmation Modal State
  const [deleteModal, setDeleteModal] = useState(null)
  const [deleting, setDeleting] = useState(false)

  // Requesters Modal State
  const [requestersModal, setRequestersModal] = useState(null) // holds city request obj
  const [requestersData, setRequestersData] = useState([])
  const [requestersLoading, setRequestersLoading] = useState(false)
  const [requestersError, setRequestersError] = useState('')

  const openRequestersModal = async (req) => {
    setRequestersModal(req)
    setRequestersData([])
    setRequestersError('')
    setRequestersLoading(true)
    try {
      const res = await api.get(`/api/superadmin/city-requests/${req._id}/requesters`)
      setRequestersData(res.data.requesters || [])
    } catch (err) {
      setRequestersError(err.response?.data?.message || 'Failed to load requesters')
    } finally {
      setRequestersLoading(false)
    }
  }

  const fetchRequests = useCallback(async (page = 1) => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams({ page, limit: 12 })
      if (statusFilter !== 'all') params.set('status', statusFilter)
      if (stateFilter) params.set('state', stateFilter)
      if (search) params.set('search', search)

      const res = await api.get(`/api/superadmin/city-requests?${params}`)
      setRequests(res.data.data || [])
      setPagination(res.data.pagination || { total: 0, page: 1, totalPages: 1 })
      if (res.data.stats) {
        setStats(res.data.stats)
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load city requests')
    } finally {
      setLoading(false)
    }
  }, [statusFilter, stateFilter, search])

  useEffect(() => {
    fetchRequests(1)
  }, [fetchRequests])

  const handleStatusChange = async (requestId, newStatus) => {
    setActionLoading(requestId)
    setSuccessMsg('')
    try {
      await api.patch(`/api/superadmin/city-requests/${requestId}`, { status: newStatus })
      setSuccessMsg(`Status updated to "${newStatus}"`)
      setTimeout(() => setSuccessMsg(''), 4000)
      fetchRequests(pagination.page)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update request status')
    } finally {
      setActionLoading(null)
    }
  }

  const openNotesModal = (req) => {
    setNotesModal(req)
    setNoteContent(req.notes || '')
  }

  const handleSaveNotes = async () => {
    if (!notesModal) return
    setSavingNote(true)
    try {
      await api.patch(`/api/superadmin/city-requests/${notesModal._id}`, { notes: noteContent })
      setSuccessMsg(`Internal notes updated for ${notesModal.displayName || notesModal.name}`)
      setTimeout(() => setSuccessMsg(''), 4000)
      setNotesModal(null)
      fetchRequests(pagination.page)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update notes')
    } finally {
      setSavingNote(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteModal) return
    setDeleting(true)
    try {
      await api.delete(`/api/superadmin/city-requests/${deleteModal._id}`)
      setSuccessMsg(`Request for "${deleteModal.displayName || deleteModal.name}" removed`)
      setTimeout(() => setSuccessMsg(''), 4000)
      setDeleteModal(null)
      fetchRequests(pagination.page)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to remove request')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <SuperAdminLayout title="Expansion Waitlist">
      <div className="space-y-6">

        {/* ── TOP EXECUTIVE BANNER ── */}
        <div 
          className="relative overflow-hidden rounded-3xl p-6 sm:p-8 shadow-lg"
          style={{
            background: 'linear-gradient(135deg, rgba(28, 53, 87, 0.95) 0%, rgba(29, 111, 164, 0.92) 50%, rgba(184, 134, 11, 0.88) 100%)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            border: '1px solid rgba(255, 255, 255, 0.15)'
          }}
        >
          <div className="absolute -top-16 -right-16 w-64 h-64 bg-white/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-64 h-64 bg-white/8 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white text-[11px] font-bold tracking-widest uppercase">
                <Globe2 size={13} className="text-[#FFD700]" />
                <span>Urban Expansion Pipeline</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white font-display">
                Citizen Demand & City Requests
              </h1>
              <p className="text-xs sm:text-sm text-white/80 max-w-2xl leading-relaxed">
                Direct waitlist signals submitted by citizens residing outside active municipal jurisdictions. 
                Prioritize Urban Local Body outreach based on verified organic citizen demand.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => fetchRequests(pagination.page)}
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold border border-white/20 backdrop-blur-md transition-all active:scale-95"
              >
                <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
                <span>Refresh Signals</span>
              </button>
            </div>
          </div>
        </div>

        {/* ── LIVE KPI METRIC CARDS ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">Total Demand Signals</span>
              <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                <TrendingUp size={16} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold text-[#0B2545] font-display">
                {stats.totalCitizenSignals || 0}
              </span>
              <span className="text-xs text-slate-500 font-medium">citizens</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Across {stats.totalRequests || 0} unique cities</p>
          </div>

          <div className="bg-white/80 backdrop-blur-xl rounded-2xl border border-slate-200/80 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">Pending Review</span>
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Clock size={16} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold text-amber-600 font-display">
                {stats.open || 0}
              </span>
              <span className="text-xs text-slate-500 font-medium">cities</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Awaiting liaison action</p>
          </div>

          <div className="bg-white/80 backdrop-blur-xl rounded-2xl border border-slate-200/80 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">Rollouts Scheduled</span>
              <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Building2 size={16} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold text-indigo-600 font-display">
                {stats.planned || 0}
              </span>
              <span className="text-xs text-slate-500 font-medium">in pipeline</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">ULB engagement initiated</p>
          </div>

          <div className="bg-white/80 backdrop-blur-xl rounded-2xl border border-slate-200/80 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">Live Onboarded</span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 size={16} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold text-emerald-600 font-display">
                {stats.added || 0}
              </span>
              <span className="text-xs text-slate-500 font-medium">provisioned</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Active on Nivaran platform</p>
          </div>
        </div>

        {/* ── SEARCH & FILTER RIBBON ── */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="relative flex-1 w-full md:max-w-md">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search requested town, city, or district…"
              className="w-full pl-9 pr-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[#1C3557] bg-slate-50 border border-slate-200 focus:outline-none focus:bg-white focus:border-[#1C3557] transition"
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold w-full md:w-auto">
              {STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  onClick={() => setStatusFilter(opt.key)}
                  className={`px-3 py-1.5 rounded-lg capitalize transition whitespace-nowrap ${
                    statusFilter === opt.key ? 'bg-white text-[#1C3557] shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ── FEEDBACK ALERTS ── */}
        {error && (
          <div className="p-4 bg-red-50 text-red-800 border border-red-200 rounded-2xl text-xs font-bold shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle size={15} className="text-red-600" />
              <span>{error}</span>
            </div>
            <button onClick={() => setError('')} className="text-red-500 hover:text-red-700">
              <X size={14} />
            </button>
          </div>
        )}

        {successMsg && (
          <div className="p-4 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-2xl text-xs font-bold shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Check size={15} className="text-emerald-600" />
              <span>{successMsg}</span>
            </div>
            <button onClick={() => setSuccessMsg('')} className="text-emerald-500 hover:text-emerald-700">
              <X size={14} />
            </button>
          </div>
        )}

        {/* ── REQUESTS TABLE ── */}
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
          {loading ? (
            <div className="py-20 text-center text-xs text-slate-400 flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-2 border-[#1C3557] border-t-transparent rounded-full animate-spin" />
              <span className="font-semibold text-slate-600">Gathering expansion signals from citizens…</span>
            </div>
          ) : requests.length === 0 ? (
            <div className="py-20 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2">
                <Globe2 size={24} />
              </div>
              <p className="text-sm font-bold text-[#1C3557]">No city waitlist requests match your filter.</p>
              <p className="text-xs text-slate-400">All citizen expansion requests have been addressed.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Requested Town / City</th>
                    <th className="px-5 py-3.5">State Province</th>
                    <th className="px-5 py-3.5">Citizen Demand</th>
                    <th className="px-5 py-3.5">Status Tier</th>
                    <th className="px-5 py-3.5">Internal Notes</th>
                    <th className="px-5 py-3.5">Timeline</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {requests.map((r) => {
                    const badge = STATUS_BADGE[r.status] || STATUS_BADGE.open
                    const cityTitle = r.displayName || r.name
                    return (
                      <tr key={r._id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-2xl bg-amber-500/10 text-amber-700 flex items-center justify-center font-bold text-xs border border-amber-500/20">
                              <MapPin size={16} />
                            </div>
                            <div>
                              <p className="font-bold text-[#0B2545] text-sm">{cityTitle}</p>
                              <p className="text-[10px] text-slate-400 font-mono">Deduplicated SHA-256 Signal</p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4 font-bold text-slate-600">
                          {r.state || 'Punjab'}
                        </td>

                        <td className="px-5 py-4">
                          <span className="inline-flex items-center gap-1.5 font-mono font-black text-xs text-[#0B2545] bg-slate-100 px-2.5 py-1 rounded-xl border border-slate-200">
                            <TrendingUp size={11} className="text-amber-600" />
                            {r.requestCount || 1} {r.requestCount === 1 ? 'Citizen' : 'Citizens'}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${badge.bg} ${badge.text} ${badge.border}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                            {badge.label}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          {r.notes ? (
                            <button
                              onClick={() => openNotesModal(r)}
                              className="text-left text-xs text-slate-600 hover:text-slate-900 group flex items-start gap-1 max-w-xs"
                            >
                              <FileText size={13} className="text-slate-400 group-hover:text-amber-600 shrink-0 mt-0.5" />
                              <span className="truncate max-w-[180px] font-medium">{r.notes}</span>
                            </button>
                          ) : (
                            <button
                              onClick={() => openNotesModal(r)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-slate-700 hover:underline"
                            >
                              <Plus size={12} />
                              <span>Add Note</span>
                            </button>
                          )}
                        </td>

                        <td className="px-5 py-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          <div>
                            <span className="text-slate-400">First: </span>
                            {new Date(r.firstRequestedAt || r.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                          </div>
                          {r.lastRequestedAt && (
                            <div className="text-[10px] text-slate-400">
                              <span>Latest: </span>
                              {new Date(r.lastRequestedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                            </div>
                          )}
                        </td>

                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <select
                              value={r.status}
                              disabled={actionLoading === r._id}
                              onChange={(e) => handleStatusChange(r._id, e.target.value)}
                              className="text-xs font-bold text-[#0B2545] bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl px-2.5 py-1.5 focus:outline-none focus:bg-white cursor-pointer transition"
                            >
                              <option value="open">Citizen Demand</option>
                              <option value="planned">Scheduled Rollout</option>
                              <option value="added">Live Onboarded</option>
                              <option value="dismissed">Dismissed</option>
                            </select>

                            <button
                              title="View Requesters"
                              onClick={() => openRequestersModal(r)}
                              className="p-1.5 rounded-xl bg-sky-50 text-sky-600 hover:bg-sky-500 hover:text-white transition-colors"
                            >
                              <Users size={14} />
                            </button>

                            <button
                              title="Provision Municipality"
                              onClick={() => navigate(`/superadmin/municipalities?create=true&name=${encodeURIComponent(cityTitle)}&state=${encodeURIComponent(r.state || 'Punjab')}`)}
                              className="p-1.5 rounded-xl bg-amber-500/10 text-amber-700 hover:bg-amber-500 hover:text-white transition-colors"
                            >
                              <Building2 size={14} />
                            </button>

                            <button
                              title="Delete Request"
                              onClick={() => setDeleteModal(r)}
                              className="p-1.5 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="p-4 border-t border-slate-100">
            <PaginationControls
              pagination={pagination}
              onPageChange={(p) => fetchRequests(p)}
            />
          </div>
        </div>

      </div>

      {/* ── NOTES MODAL ── */}
      <AnimatePresence>
        {notesModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl p-6 w-full max-w-md shadow-2xl border border-slate-100"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center font-bold">
                    <FileText size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#0B2545]">Liaison Internal Notes</h3>
                    <p className="text-[11px] text-slate-400 font-medium">
                      {notesModal.displayName || notesModal.name} ({notesModal.state})
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setNotesModal(null)}
                  className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
                >
                  <X size={16} />
                </button>
              </div>

              <p className="text-xs text-slate-500 mb-3">
                Record outreach logs, municipal commissioner engagement status, or notes on potential onboarding timelines.
              </p>

              <textarea
                rows={4}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="e.g., Contacted Municipal Commissioner office on Nov 18; awaiting council resolution."
                className="w-full p-3 rounded-xl border border-slate-200 text-xs text-[#0B2545] font-medium focus:outline-none focus:border-amber-500 transition"
              />

              <div className="flex justify-end gap-2 mt-4">
                <button
                  type="button"
                  onClick={() => setNotesModal(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingNote}
                  onClick={handleSaveNotes}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 disabled:opacity-50 transition shadow-sm"
                >
                  {savingNote ? 'Saving…' : 'Save Notes'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── DELETE MODAL ── */}
      <AnimatePresence>
        {deleteModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl p-6 w-full max-w-sm shadow-2xl border border-slate-100"
            >
              <div className="w-10 h-10 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mb-4">
                <Trash2 size={20} />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-1">Remove Waitlist Request?</h3>
              <p className="text-xs text-slate-500 leading-relaxed mb-5">
                Are you sure you want to remove the waitlist record for <strong className="text-slate-800">{deleteModal.displayName || deleteModal.name}</strong>? This action is permanent and will be logged in the superadmin audit trail.
              </p>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteModal(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDelete}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 transition shadow-sm"
                >
                  {deleting ? 'Removing…' : 'Confirm Delete'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── REQUESTERS MODAL ── */}
      <AnimatePresence>
        {requestersModal && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, y: 32 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 32 }}
              className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-2xl shadow-2xl border border-slate-100 max-h-[80vh] flex flex-col"
            >
              {/* Header */}
              <div className="flex items-center justify-between p-5 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                    <Users size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[#0B2545]">
                      Requesters — {requestersModal.displayName || requestersModal.name}
                    </h3>
                    <p className="text-[11px] text-slate-400">{requestersModal.state} · {requestersModal.requestCount || 0} citizen signals</p>
                  </div>
                </div>
                <button onClick={() => setRequestersModal(null)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors">
                  <X size={16} />
                </button>
              </div>

              {/* Body */}
              <div className="overflow-y-auto flex-1 p-5">
                {requestersLoading && (
                  <div className="flex flex-col items-center gap-3 py-10">
                    <div className="w-7 h-7 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
                    <p className="text-xs text-slate-400">Loading citizen data…</p>
                  </div>
                )}

                {!requestersLoading && requestersError && (
                  <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 text-red-600 text-sm">
                    <AlertCircle size={15} /> {requestersError}
                  </div>
                )}

                {!requestersLoading && !requestersError && requestersData.length === 0 && (
                  <div className="text-center py-10 text-slate-400 text-sm">
                    No requester data available yet.
                  </div>
                )}

                {!requestersLoading && requestersData.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100">
                          <th className="pb-2 pr-4 text-left">Citizen</th>
                          <th className="pb-2 pr-4 text-left">Email</th>
                          <th className="pb-2 pr-4 text-left">Phone</th>
                          <th className="pb-2 pr-4 text-left">Verified</th>
                          <th className="pb-2 text-left">Requested</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {requestersData.map((r, i) => (
                          <tr key={r.id || i} className="hover:bg-slate-50/60">
                            <td className="py-3 pr-4">
                              <p className="font-bold text-slate-800">{r.name}</p>
                            </td>
                            <td className="py-3 pr-4">
                              <span className="flex items-center gap-1 text-slate-600">
                                <Mail size={11} className="text-slate-400 flex-shrink-0" />
                                <span className="font-mono text-[11px]">{r.email}</span>
                              </span>
                            </td>
                            <td className="py-3 pr-4">
                              <span className="flex items-center gap-1 text-slate-600">
                                <Phone size={11} className="text-slate-400 flex-shrink-0" />
                                {r.phone}
                              </span>
                            </td>
                            <td className="py-3 pr-4">
                              {r.isVerified
                                ? <span className="inline-flex items-center gap-1 text-emerald-600 font-bold"><ShieldCheck size={12} />Verified</span>
                                : <span className="inline-flex items-center gap-1 text-slate-400"><ShieldAlert size={12} />Anonymous</span>
                              }
                            </td>
                            <td className="py-3 text-slate-400 font-mono">
                              {r.requestedAt ? new Date(r.requestedAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: '2-digit' }) : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </SuperAdminLayout>
  )
}
