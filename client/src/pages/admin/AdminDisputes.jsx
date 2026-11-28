import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  AlertTriangle, Shield, CheckCircle2, Clock,
  ArrowRight, Search, RefreshCw, X, FileText,
  UserCheck, AlertOctagon, Scale, Check, User,
  Flame, Sparkles, MessageSquare
} from 'lucide-react'
import api from '../../utils/api'
import AdminNavbar from '../../components/AdminNavbar'
import StatusBadge from '../../components/StatusBadge'
import { getDeptColor } from '../../utils/deptColors'
import UserAvatar from '../../components/UserAvatar'

export default function AdminDisputes() {
  const navigate = useNavigate()
  const [disputes, setDisputes] = useState([])
  const [staffList, setStaffList] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  // Action modal state
  const [selectedTicket, setSelectedTicket] = useState(null)
  const [actionType, setActionType] = useState('reassign') // 'reassign' | 'mark_resolved' | 'escalate_further'
  const [note, setNote] = useState('')
  const [selectedStaffId, setSelectedStaffId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState({ msg: '', error: '' })

  useEffect(() => {
    fetchDisputesAndStaff()
  }, [])

  const fetchDisputesAndStaff = async (silent = false) => {
    try {
      if (!silent) setLoading(true)
      else setRefreshing(true)

      const [dispRes, staffRes] = await Promise.all([
        api.get('/api/reports/disputed'),
        api.get('/api/staff'),
      ])
      setDisputes(dispRes.data.reports || [])
      setStaffList(staffRes.data.staff || [])
    } catch (err) {
      console.error('Failed to load disputes court data:', err)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const handleOpenAction = (ticket, type) => {
    setSelectedTicket(ticket)
    setActionType(type)
    setNote('')
    setSelectedStaffId(ticket.assignedTo?._id || '')
    setFeedback({ msg: '', error: '' })
  }

  const handleResolveSubmit = async (e) => {
    e.preventDefault()
    if (!note.trim()) {
      setFeedback({ msg: '', error: 'Please enter an official administrative finding or justification.' })
      return
    }

    setSubmitting(true)
    setFeedback({ msg: '', error: '' })

    try {
      const payload = {
        action: actionType,
        note: note.trim(),
        staffId: actionType === 'reassign' ? selectedStaffId : undefined,
      }

      await api.patch(`/api/reports/${selectedTicket._id}/resolve-dispute`, payload)
      setFeedback({ msg: 'Arbitration ruling recorded successfully!', error: '' })
      await fetchDisputesAndStaff(true)
      setTimeout(() => setSelectedTicket(null), 1000)
    } catch (err) {
      setFeedback({ msg: '', error: err.response?.data?.message || 'Failed to submit ruling.' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="min-h-screen flex flex-col font-body selection:bg-[#1C3557] selection:text-white pb-20"
      style={{
        background: '#EDF1F7',
        backgroundImage: `
          radial-gradient(ellipse 70% 50% at 20% -10%, rgba(230, 81, 0, 0.05) 0%, transparent 60%),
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
            background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.95) 0%, rgba(254, 243, 199, 0.3) 100%)',
            backdropFilter: 'blur(30px) saturate(180%)',
            border: '1.5px solid rgba(230, 81, 0, 0.25)',
            boxShadow: '0 15px 40px rgba(230, 81, 0, 0.06), inset 0 1px 0 rgba(255, 255, 255, 1)',
          }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="w-2 h-2 rounded-full bg-[#B8860B] animate-pulse" />
                <span className="text-[10px] font-black uppercase tracking-widest text-[#B8860B]">
                  Grievance Arbitration Bench
                </span>
              </div>
              <h1 className="font-display font-black text-2xl sm:text-3xl text-[#1C3557] tracking-tight">
                Citizen Dispute Resolution Court
              </h1>
              <p className="text-xs text-gray-500 mt-1 max-w-xl">
                Citizens can dispute tickets closed by staff if the repair was superficial or incomplete. Administrative intervention enforces RTS statutory accountability.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => fetchDisputesAndStaff(true)}
                disabled={loading || refreshing}
                className="p-3 rounded-2xl border transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
                style={{
                  background: 'rgba(255, 255, 255, 0.9)',
                  borderColor: 'rgba(230, 81, 0, 0.2)',
                  color: '#B8860B',
                }}
                title="Refresh Dispute List"
              >
                <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
              </button>

              <div className="px-4 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-[#B8860B] text-xs font-black font-mono">
                {disputes.length} Contested Cases
              </div>
            </div>
          </div>
        </div>

        {/* Disputes Queue */}
        {loading ? (
          <div className="py-20 text-center text-xs text-gray-400 flex flex-col items-center gap-2">
            <div className="w-7 h-7 border-2 border-[#B8860B] border-t-transparent rounded-full animate-spin" />
            <span>Loading Contested Dossiers…</span>
          </div>
        ) : disputes.length === 0 ? (
          <div
            className="rounded-3xl p-16 text-center space-y-3"
            style={{
              background: 'rgba(255, 255, 255, 0.9)',
              backdropFilter: 'blur(30px)',
              border: '1px solid rgba(255, 255, 255, 0.95)',
              boxShadow: '0 15px 40px rgba(0, 0, 0, 0.02)',
            }}
          >
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-200">
              <CheckCircle2 size={26} />
            </div>
            <h3 className="font-display font-black text-base text-[#1C3557]">
              No Active Citizen Disputes
            </h3>
            <p className="text-xs text-gray-400 max-w-sm mx-auto">
              All marked resolutions have been accepted by residents or verified through audit photos.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {disputes.map((ticket) => {
              const deptColor = getDeptColor(ticket.department?.name)

              return (
                <motion.div
                  key={ticket._id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-3xl p-6 relative overflow-hidden"
                  style={{
                    background: 'rgba(255, 255, 255, 0.95)',
                    backdropFilter: 'blur(35px) saturate(190%)',
                    border: '1.5px solid rgba(230, 81, 0, 0.25)',
                    boxShadow: '0 12px 35px rgba(230, 81, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 1)',
                  }}
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                    
                    {/* Left: Metadata & Citizen Contestation */}
                    <div className="space-y-3 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-black text-[#1C3557] bg-[#1C3557]/10 px-2.5 py-1 rounded-xl border border-[#1C3557]/15">
                          {ticket.ticketId}
                        </span>
                        <StatusBadge status={ticket.status} size="sm" />
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-black uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-300">
                          CONTESTED RESOLUTION
                        </span>
                      </div>

                      <div>
                        <h3 className="font-display font-black text-xl text-[#1C3557]">
                          {ticket.category?.name || 'Civic Grievance'}
                        </h3>
                        <p className="text-xs text-gray-500 mt-0.5 font-medium">
                          Department: <strong style={{ color: deptColor.text }}>{ticket.department?.name || 'Municipal Agency'}</strong>
                        </p>
                      </div>

                      {/* Citizen Contested Reason Callout */}
                      <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-1">
                        <p className="text-[10px] font-black uppercase tracking-wider text-amber-900">
                          Citizen Contestation Statement:
                        </p>
                        <p className="text-xs text-amber-950 font-semibold italic leading-relaxed">
                          "{ticket.disputeReason || 'Citizen marked this ticket as unresolved or deficient.'}"
                        </p>
                      </div>

                      {/* Photos Comparison */}
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">Original Photo</p>
                          {ticket.photoUrl ? (
                            <img src={ticket.photoUrl} alt="Before" className="h-28 w-full object-cover rounded-xl border border-gray-200" />
                          ) : (
                            <div className="h-28 rounded-xl bg-gray-50 border border-dashed text-center flex items-center justify-center text-[10px] text-gray-400">None</div>
                          )}
                        </div>
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-green-700 mb-1">Staff After-Photo</p>
                          {ticket.resolutionPhotoUrl ? (
                            <img src={ticket.resolutionPhotoUrl} alt="After" className="h-28 w-full object-cover rounded-xl border border-green-200" />
                          ) : (
                            <div className="h-28 rounded-xl bg-gray-50 border border-dashed text-center flex items-center justify-center text-[10px] text-gray-400">No Photo</div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right: Operational Details & Ruling Triggers */}
                    <div className="lg:w-72 flex-shrink-0 space-y-3 pt-3 lg:pt-0 border-t lg:border-t-0 border-gray-100">
                     <div className="p-3.5 rounded-2xl bg-gray-50/80 border border-gray-100 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-gray-400">Assigned Staff:</span>
                          {ticket.assignedTo ? (
                            <span className="inline-flex items-center gap-1.5 font-bold text-[#1C3557] min-w-0">
                              <UserAvatar src={ticket.assignedTo.profilePhoto} name={ticket.assignedTo.name} size={20} />
                              <span className="truncate max-w-[120px]">{ticket.assignedTo.name}</span>
                            </span>
                          ) : (
                            <span className="font-bold text-[#1C3557]">Unassigned</span>
                          )}
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-400">Priority Score:</span>
                          <span className="font-bold font-mono text-[#1C3557]">{ticket.priorityScore || 0}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-400">Co-Signers:</span>
                          <span className="font-bold text-[#1C3557]">{ticket.reportCount || 1} Citizens</span>
                        </div>
                      </div>
                      </div>

                      {/* Ruling Buttons */}
                      <div className="space-y-2">
                        <button
                          onClick={() => handleOpenAction(ticket, 'reassign')}
                          className="w-full py-2.5 px-3 rounded-xl font-black text-xs text-white bg-[#1C3557] hover:bg-[#163559] transition flex items-center justify-center gap-1.5 shadow-sm"
                        >
                          <Scale size={13} />
                          <span>Uphold Dispute (Reassign)</span>
                        </button>

                        <button
                          onClick={() => handleOpenAction(ticket, 'mark_resolved')}
                          className="w-full py-2.5 px-3 rounded-xl font-bold text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 transition flex items-center justify-center gap-1.5"
                        >
                          <CheckCircle2 size={13} />
                          <span>Dismiss Dispute (Verify Closure)</span>
                        </button>

                        <button
                          onClick={() => navigate(`/admin/tickets/${ticket._id}`)}
                          className="w-full py-2 text-center text-xs font-bold text-gray-500 hover:text-[#1C3557] transition block"
                        >
                          View Full Dossier →
                        </button>
                      </div>
                    </div>

                  {/* </div> */}
                </motion.div>
              )
            })}
          </div>
        )}

      </main>

      {/* ── Ruling Modal ── */}
      <AnimatePresence>
        {selectedTicket && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="rounded-3xl p-6 bg-white max-w-md w-full space-y-4 shadow-2xl border"
            >
              <div className="flex justify-between items-center pb-2 border-b">
                <h3 className="font-display font-black text-base text-[#1C3557]">
                  {actionType === 'reassign' ? 'Uphold Dispute & Reassign' : 'Dismiss Dispute & Finalize Resolution'}
                </h3>
                <button onClick={() => setSelectedTicket(null)} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
              </div>

              {feedback.error && <p className="text-xs text-red-600 font-bold">{feedback.error}</p>}
              {feedback.msg && <p className="text-xs text-emerald-600 font-bold">{feedback.msg}</p>}

              <form onSubmit={handleResolveSubmit} className="space-y-3 text-xs">
                {actionType === 'reassign' && (
                  <div>
                    <label className="font-bold text-gray-700 block mb-1">Reassign to Officer *</label>
                    <select
                      value={selectedStaffId}
                      onChange={(e) => setSelectedStaffId(e.target.value)}
                      required
                      className="w-full p-2.5 rounded-xl border border-gray-200 font-semibold"
                    >
                      <option value="">— Choose Officer —</option>
                      {staffList.map((s) => (
                        <option key={s._id} value={s._id}>{s.name} ({s.department?.name || 'Staff'})</option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="font-bold text-gray-700 block mb-1">Administrative Finding / Directive *</label>
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    required
                    rows={3}
                    placeholder="Provide official rationale for this dispute ruling to be archived on the case dossier…"
                    className="w-full p-2.5 rounded-xl border border-gray-200 resize-none font-medium"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setSelectedTicket(null)} className="px-4 py-2 font-bold text-gray-500">Cancel</button>
                  <button type="submit" disabled={submitting} className="px-5 py-2 rounded-xl bg-[#1C3557] text-white font-black">
                    {submitting ? 'Executing…' : 'Record Official Ruling'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  )
}

