import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Users2, UserCheck, UserX, Clock, Search,
  CheckCircle2, AlertCircle, RefreshCw, X, Shield,
  Building2, ArrowRight, Eye, Check, ChevronRight,
  Sparkles, Filter, Briefcase
} from 'lucide-react'
import api from '../../utils/api'
import AdminNavbar from '../../components/AdminNavbar'
import StatusBadge from '../../components/StatusBadge'
import PaginationControls from '../../components/PaginationControls'
import { getDeptColor } from '../../utils/deptColors'
import UserAvatar from '../../components/UserAvatar'

export default function AdminStaff() {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('pending') // 'pending' | 'approved' | 'rejected'
  const [applications, setApplications] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)

  // Modals for Reject & Revoke
  const [showRejectDialog, setShowRejectDialog] = useState(false)
  const [showRevokeDialog, setShowRevokeDialog] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [revokeReason, setRevokeReason] = useState('')
  const [actionStaffId, setActionStaffId] = useState(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [pendingCount, setPendingCount] = useState(0)

  // Selected officer active workloads slide-over
  const [selectedStaff, setSelectedStaff] = useState(null)
  const [staffTickets, setStaffTickets] = useState([])
  const [loadingTickets, setLoadingTickets] = useState(false)

  useEffect(() => {
    fetchApplications()
  }, [activeTab, page, searchTerm])

  const fetchApplications = async (silent = false) => {
    try {
      if (!silent) setLoading(true)
      else setRefreshing(true)

      const res = await api.get('/api/staff/applications', {
        params: { status: activeTab, search: searchTerm, page, limit: 15 },
      })
      setApplications(res.data.items || [])
      setTotal(res.data.total || 0)

      // Fetch pending count
      const pendingRes = await api.get('/api/staff/applications', {
        params: { status: 'pending', limit: 1 },
      })
      setPendingCount(pendingRes.data.total || 0)
    } catch (err) {
      console.error('Error fetching applications:', err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const handleApprove = async (id) => {
    setActionLoading(true)
    try {
      await api.post(`/api/staff/applications/${id}/approve`)
      await fetchApplications(true)
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to approve application')
    } finally {
      setActionLoading(false)
    }
  }

  const handleReject = async (e) => {
    e.preventDefault()
    if (!rejectReason.trim()) return
    setActionLoading(true)
    try {
      await api.post(`/api/staff/applications/${actionStaffId}/reject`, {
        reason: rejectReason.trim(),
        rejectionReason: rejectReason.trim(),
      })
      setShowRejectDialog(false)
      setRejectReason('')
      await fetchApplications(true)
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to reject application')
    } finally {
      setActionLoading(false)
    }
  }

  const handleRevoke = async (e) => {
    e.preventDefault()
    if (!revokeReason.trim()) return
    setActionLoading(true)
    try {
      await api.post(`/api/staff/applications/${actionStaffId}/revoke`, {
        reason: revokeReason.trim(),
        revocationReason: revokeReason.trim(),
      })
      setShowRevokeDialog(false)
      setRevokeReason('')
      await fetchApplications(true)
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to revoke credentials')
    } finally {
      setActionLoading(false)
    }
  }

  const handleInspectStaff = async (staffMember) => {
    setSelectedStaff(staffMember)
    setLoadingTickets(true)
    try {
      const res = await api.get('/api/reports', { params: { limit: 10 } })
      const assigned = (res.data.reports || []).filter(r => r.assignedTo?._id === staffMember._id)
      setStaffTickets(assigned)
    } catch (err) {
      console.error('Error loading staff tickets:', err)
    } finally {
      setLoadingTickets(false)
    }
  }

  return (
    <div
      className="min-h-screen flex flex-col font-body selection:bg-[#1C3557] selection:text-white pb-20"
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

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        
        {/* Top Header Card */}
        <div
          className="rounded-3xl p-6 sm:p-8 relative overflow-hidden"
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
                <span className="w-2 h-2 rounded-full bg-[#1D6FA4] animate-pulse" />
                <span className="text-[10px] font-black uppercase tracking-widest text-[#1D6FA4]">
                  Field Personnel Cadre
                </span>
              </div>
              <h1 className="font-display font-black text-2xl sm:text-3xl text-[#1C3557] tracking-tight">
                Municipal Staff Roster & Verification
              </h1>
              <p className="text-xs text-gray-500 mt-1 max-w-xl font-medium">
                Review officer onboarding credentials, enforce departmental assignments, and monitor active field workload capacity.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => fetchApplications(true)}
                disabled={loading || refreshing}
                className="p-2.5 rounded-2xl border transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
                style={{
                  background: 'rgba(255, 255, 255, 0.9)',
                  borderColor: 'rgba(28, 53, 87, 0.15)',
                  color: '#1C3557',
                }}
                title="Sync Staff List"
              >
                <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
              </button>

              <div className="px-4 py-2 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-[#B8860B] text-xs font-black font-mono">
                {pendingCount} Pending Applications
              </div>
            </div>
          </div>
        </div>

        {/* Search & Tabs Ribbon */}
        <div
          className="rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3"
          style={{
            background: 'rgba(255, 255, 255, 0.92)',
            backdropFilter: 'blur(30px)',
            border: '1px solid rgba(255, 255, 255, 0.95)',
            boxShadow: '0 8px 30px rgba(0, 0, 0, 0.02)',
          }}
        >
          {/* Tabs */}
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-100/80 border border-slate-200 shadow-[inset_0_1px_2px_rgba(0,0,0,0.06)]">
            {[
              { id: 'pending', label: 'Pending Verification', count: pendingCount },
              { id: 'approved', label: 'Active Roster' },
              { id: 'rejected', label: 'Rejected / Revoked' },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => { setActiveTab(tab.id); setPage(1) }}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  activeTab === tab.id
                    ? 'bg-[#1C3557] text-white shadow-[0_2px_8px_rgba(28,53,87,0.28)]'
                    : 'text-slate-600 hover:text-[#1C3557] hover:bg-white/70'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && tab.count > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[9px] font-mono font-black bg-[#B8860B] text-white">
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-72">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setPage(1) }}
              placeholder="Search officer name, ID, email…"
              className="w-full pl-9 pr-4 py-2 rounded-xl text-xs font-semibold text-[#1C3557] bg-gray-50 border border-gray-200 focus:outline-none focus:bg-white"
            />
          </div>
        </div>

        {/* Staff Table */}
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
              <span>Fetching Officer Records…</span>
            </div>
          ) : applications.length === 0 ? (
            <div className="py-20 text-center space-y-2">
              <Users2 size={32} className="mx-auto text-gray-300" />
              <h3 className="font-display font-bold text-sm text-[#1C3557]">
                No Personnel Found
              </h3>
              <p className="text-xs text-gray-400 max-w-sm mx-auto">
                No officer profiles match the selected status filter or search parameters.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50/60 text-[10px] font-black uppercase tracking-wider text-gray-400">
                    <th className="py-3.5 px-5">Officer Name</th>
                    <th className="py-3.5 px-4">Employee ID</th>
                    <th className="py-3.5 px-4">Assigned Department</th>
                    <th className="py-3.5 px-4">Designation</th>
                    <th className="py-3.5 px-4">Onboarding Status</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-medium">
                  {applications.map((staff) => {
                    const deptColor = getDeptColor(staff.department?.name)

                    return (
                      <tr key={staff._id} className="hover:bg-blue-50/30 transition-colors">
                        {/* Name + Email */}
                        {/* Name + Email */}
                        <td className="py-4 px-5">
                          <div className="flex items-center gap-2.5">
                            <UserAvatar
                              src={staff.profilePhoto}
                              name={staff.name}
                              size={32}
                              className="flex-shrink-0"
                            />
                            <div>
                              <p className="font-bold text-[#1C3557]">{staff.name}</p>
                              <p className="text-[10px] text-gray-400">{staff.email}</p>
                            </div>
                          </div>
                        </td>

                        {/* Employee ID */}
                        <td className="py-4 px-4 font-mono font-bold text-[#1C3557]">
                          {staff.employeeId || 'EMP-ACTIVE'}
                        </td>

                        {/* Department */}
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="w-2 h-2 rounded-full" style={{ background: deptColor.dot }} />
                            <span className="font-semibold text-gray-700">{staff.department?.name || 'Municipal Agency'}</span>
                          </div>
                        </td>

                        {/* Designation */}
                        <td className="py-4 px-4 text-gray-600 font-semibold">
                          <div>{staff.designation || 'Field Officer'}</div>
                          <div className="text-[11px] font-mono text-amber-600 mt-0.5">
                            {staff.averageRating != null
                              ? `★ ${Number(staff.averageRating).toFixed(1)} (${staff.ratedCount || 0})`
                              : '★ — (No ratings)'}
                          </div>
                        </td>

                        {/* Status */}
                        <td className="py-4 px-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase ${
                              staff.applicationStatus === 'approved'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : staff.applicationStatus === 'rejected'
                                ? 'bg-red-50 text-red-600 border border-red-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-300 animate-pulse'
                            }`}
                          >
                            {staff.applicationStatus || 'active'}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="py-4 px-5 text-right">
                          <div className="inline-flex items-center gap-2">
                            {activeTab === 'pending' && (
                              <>
                                <button
                                  onClick={() => handleApprove(staff._id)}
                                  disabled={actionLoading}
                                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => { setActionStaffId(staff._id); setShowRejectDialog(true) }}
                                  disabled={actionLoading}
                                  className="px-3 py-1.5 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 font-bold text-xs border border-red-200 transition"
                                >
                                  Reject
                                </button>
                              </>
                            )}

                            {activeTab === 'approved' && (
                              <>
                                <button
                                  onClick={() => handleInspectStaff(staff)}
                                  className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#1C3557] font-bold text-xs transition"
                                >
                                  Workload
                                </button>
                                <button
                                  onClick={() => { setActionStaffId(staff._id); setShowRevokeDialog(true) }}
                                  className="px-3 py-1.5 rounded-xl text-red-600 hover:bg-red-50 font-bold text-xs transition"
                                >
                                  Revoke
                                </button>
                              </>
                            )}

                            {activeTab === 'rejected' && (
                              <button
                                onClick={() => handleApprove(staff._id)}
                                disabled={actionLoading}
                                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition"
                              >
                                Revoke Rejection
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {total > 15 && (
            <div className="p-4 border-t border-gray-100 flex justify-center">
              <PaginationControls
                page={page}
                totalPages={Math.ceil(total / 15)}
                onPageChange={setPage}
              />
            </div>
          )}
        </div>

      </main>

      {/* ── Reject Modal ── */}
      <AnimatePresence>
        {showRejectDialog && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="rounded-3xl p-6 bg-white max-w-md w-full space-y-4 shadow-2xl border"
            >
              <h3 className="font-display font-black text-base text-red-600">Reject Staff Onboarding</h3>
              <form onSubmit={handleReject} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Reason for Rejection *</label>
                  <textarea
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    required
                    rows={3}
                    placeholder="e.g. Invalid municipal employee identification number or mismatched credentials…"
                    className="w-full p-2.5 rounded-xl border border-gray-200 resize-none font-medium"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowRejectDialog(false)} className="px-4 py-2 font-bold text-gray-500">Cancel</button>
                  <button type="submit" disabled={actionLoading} className="px-5 py-2 rounded-xl bg-red-600 text-white font-bold">
                    {actionLoading ? 'Rejecting…' : 'Confirm Rejection'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Revoke Modal ── */}
      <AnimatePresence>
        {showRevokeDialog && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="rounded-3xl p-6 bg-white max-w-md w-full space-y-4 shadow-2xl border"
            >
              <h3 className="font-display font-black text-base text-red-600">Revoke Officer Credentials</h3>
              <p className="text-xs text-gray-500">This will suspend officer access to assigned municipal field tickets immediately.</p>
              <form onSubmit={handleRevoke} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Revocation Administrative Directive *</label>
                  <textarea
                    value={revokeReason}
                    onChange={(e) => setRevokeReason(e.target.value)}
                    required
                    rows={3}
                    placeholder="Reason for suspension of municipal field credentials…"
                    className="w-full p-2.5 rounded-xl border border-gray-200 resize-none font-medium"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowRevokeDialog(false)} className="px-4 py-2 font-bold text-gray-500">Cancel</button>
                  <button type="submit" disabled={actionLoading} className="px-5 py-2 rounded-xl bg-red-600 text-white font-bold">
                    {actionLoading ? 'Revoking…' : 'Revoke Access'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Slide-Over Officer Workload Drawer ── */}
      <AnimatePresence>
        {selectedStaff && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex justify-end">
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="w-full max-w-md bg-white h-full shadow-2xl p-6 overflow-y-auto space-y-5"
            >
              <div className="flex justify-between items-center pb-3 border-b border-gray-100">
                <div className="flex items-center gap-2.5">
                  <UserAvatar
                    src={selectedStaff.profilePhoto}
                    name={selectedStaff.name}
                    size={40}
                    className="flex-shrink-0"
                  />
                  <div>
                    <h3 className="font-display font-black text-base text-[#1C3557]">{selectedStaff.name}</h3>
                    <p className="text-[10px] text-gray-400 font-mono">{selectedStaff.employeeId || 'Officer'}</p>
                  </div>
                </div>
                <button onClick={() => setSelectedStaff(null)} className="p-1 rounded-lg text-gray-400 hover:text-gray-600">
                  <X size={18} />
                </button>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Active Assigned Queue</p>
                {loadingTickets ? (
                  <p className="text-xs text-gray-400">Loading cases…</p>
                ) : staffTickets.length === 0 ? (
                  <div className="p-6 text-center text-xs text-gray-400 bg-gray-50 rounded-2xl">
                    No open tickets currently assigned to this officer.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {staffTickets.map(t => (
                      <div
                        key={t._id}
                        onClick={() => navigate(`/admin/tickets/${t._id}`)}
                        className="p-3 rounded-2xl bg-gray-50 hover:bg-gray-100 cursor-pointer transition text-xs space-y-1"
                      >
                        <div className="flex justify-between font-mono font-bold">
                          <span>{t.ticketId}</span>
                          <StatusBadge status={t.status} size="xs" />
                        </div>
                        <p className="font-semibold text-gray-800 truncate">{t.category?.name || 'Issue'}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}

