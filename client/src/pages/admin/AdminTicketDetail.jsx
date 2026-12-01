import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { MapContainer, TileLayer, Marker } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import icon from 'leaflet/dist/images/marker-icon.png'
import iconShadow from 'leaflet/dist/images/marker-shadow.png'
import {
  ArrowLeft, Building2, MapPin, Navigation, Clock,
  Flame, CheckCircle2, AlertTriangle, ShieldCheck,
  UserCheck, Send, MessageSquare, ExternalLink,
  ChevronRight, RefreshCw, X, ShieldAlert, Sparkles,
  ArrowRight, User, AlertOctagon, HelpCircle, FileText
} from 'lucide-react'
import api from '../../utils/api'
import UserAvatar from '../../components/UserAvatar'
import AdminNavbar from '../../components/AdminNavbar'
import StatusBadge from '../../components/StatusBadge'
import { getDeptColor } from '../../utils/deptColors'

L.Icon.Default.mergeOptions({ iconUrl: icon, shadowUrl: iconShadow })

export default function AdminTicketDetail() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [report, setReport] = useState(null)
  const [departmentStaff, setDepartmentStaff] = useState([])
  const [departments, setDepartments] = useState([])
  const [selectedStaffId, setSelectedStaffId] = useState('')
  const [loading, setLoading] = useState(true)
  const [assigning, setAssigning] = useState(false)
  const [assignMsg, setAssignMsg] = useState('')
  const [assignError, setAssignError] = useState('')

  // Action modals state
  const [reassignModalOpen, setReassignModalOpen] = useState(false)
  const [reassignDeptId, setReassignDeptId] = useState('')
  const [reassignReason, setReassignReason] = useState('')
  const [reassignLoading, setReassignLoading] = useState(false)
  const [reassignError, setReassignError] = useState('')

  const [forwardModalOpen, setForwardModalOpen] = useState(false)
  const [forwardDeptId, setForwardDeptId] = useState('')
  const [forwardRef, setForwardRef] = useState('')
  const [forwardNote, setForwardNote] = useState('')
  const [forwardLoading, setForwardLoading] = useState(false)
  const [forwardError, setForwardError] = useState('')

  const [statusModalOpen, setStatusModalOpen] = useState(false)
  const [extStatus, setExtStatus] = useState('acknowledged')
  const [extNote, setExtNote] = useState('')
  const [statusLoading, setStatusLoading] = useState(false)
  const [statusError, setStatusError] = useState('')

  // Phase 8a: Moderation & reporter restriction modals
  const [modModal, setModModal] = useState(null) // { action, title, tone }
  const [modReason, setModReason] = useState('')
  const [modLoading, setModLoading] = useState(false)
  const [modError, setModError] = useState('')

  const [restrictModalOpen, setRestrictModalOpen] = useState(false)
  const [restrictAction, setRestrictAction] = useState('restrict')
  const [restrictDays, setRestrictDays] = useState(7)
  const [restrictReason, setRestrictReason] = useState('')
  const [restrictLoading, setRestrictLoading] = useState(false)
  const [restrictError, setRestrictError] = useState('')

  // Comment state
  const [commentText, setCommentText] = useState('')
  const [commentSubmitting, setCommentSubmitting] = useState(false)

  useEffect(() => {
    fetchTicketAndStaff()
  }, [id])

  const fetchTicketAndStaff = async () => {
    try {
      setLoading(true)
      const [res, deptsRes, staffRes] = await Promise.all([
        api.get(`/api/reports/${id}`),
        api.get('/api/departments'),
        api.get('/api/staff')
      ])
      const reportData = res.data.report
      setReport(reportData)
      setDepartments(deptsRes.data.departments || [])

      const allStaff = staffRes.data.staff || []
      const deptId = reportData.handledBy?._id || reportData.department?._id || reportData.department
      const matchedStaff = allStaff.filter(
        (s) => (s.department?._id || s.department) === deptId
      )
      setDepartmentStaff(matchedStaff)

      if (reportData.assignedTo?._id) {
        setSelectedStaffId(reportData.assignedTo._id)
      }
    } catch (err) {
      console.error('Failed to load ticket detail:', err)
    } finally {
      setLoading(false)
    }
  }

  // Handle Reassign Department
  const handleReassign = async (e) => {
    e.preventDefault()
    if (!reassignDeptId) return setReassignError('Target department selection is required.')
    if (reassignReason.trim().length < 5) return setReassignError('Reason must be at least 5 characters.')
    
    setReassignLoading(true)
    setReassignError('')
    try {
      await api.patch(`/api/reports/${id}/reassign-department`, {
        targetDepartmentId: reassignDeptId,
        reason: reassignReason.trim(),
      })
      setReassignModalOpen(false)
      setReassignReason('')
      setReassignDeptId('')
      fetchTicketAndStaff()
    } catch (err) {
      setReassignError(err.response?.data?.message || 'Failed to reassign department.')
    } finally {
      setReassignLoading(false)
    }
  }

  // Handle Forward to External Agency
  const handleForward = async (e) => {
    e.preventDefault()
    if (!forwardDeptId) return setForwardError('Please select target external agency.')
    if (forwardNote.trim().length < 5) return setForwardError('Forwarding note must be at least 5 characters.')
    
    setForwardLoading(true)
    setForwardError('')
    try {
      await api.post(`/api/reports/${id}/forward`, {
        departmentId: forwardDeptId,
        agencyReference: forwardRef.trim() || undefined,
        note: forwardNote.trim(),
      })
      setForwardModalOpen(false)
      setForwardDeptId('')
      setForwardRef('')
      setForwardNote('')
      fetchTicketAndStaff()
    } catch (err) {
      setForwardError(err.response?.data?.message || 'Failed to forward ticket.')
    } finally {
      setForwardLoading(false)
    }
  }

  // Handle External Status Update
  const handleExternalStatus = async (e) => {
    e.preventDefault()
    if (extNote.trim().length < 10) return setStatusError('Update note must be at least 10 characters.')
    
    setStatusLoading(true)
    setStatusError('')
    try {
      await api.patch(`/api/reports/${id}/external-status`, {
        status: extStatus,
        note: extNote.trim(),
      })
      setStatusModalOpen(false)
      setExtNote('')
      fetchTicketAndStaff()
    } catch (err) {
      setStatusError(err.response?.data?.message || 'Failed to update external status.')
    } finally {
      setStatusLoading(false)
    }
  }

  // Handle Officer Assignment
  const handleAssign = async (isAuto = false) => {
    setAssigning(true)
    setAssignMsg('')
    setAssignError('')
    try {
      const payload = isAuto ? {} : { staffId: selectedStaffId }
      const res = await api.patch(`/api/reports/${id}/assign`, payload)
      setAssignMsg(res.data.message || 'Staff assigned successfully!')
      
      const updatedReportRes = await api.get(`/api/reports/${id}`)
      setReport(updatedReportRes.data.report)
      if (updatedReportRes.data.report.assignedTo?._id) {
        setSelectedStaffId(updatedReportRes.data.report.assignedTo._id)
      }
      
      const staffRes = await api.get('/api/staff')
      const deptId = updatedReportRes.data.report.department?._id || updatedReportRes.data.report.department
      setDepartmentStaff((staffRes.data.staff || []).filter((s) => (s.department?._id || s.department) === deptId))
    } catch (err) {
      setAssignError(err.response?.data?.message || 'Failed to assign officer.')
    } finally {
      setAssigning(false)
    }
  }

  // Handle Admin Log Note
  const handleAddComment = async (e) => {
    e.preventDefault()
    if (!commentText.trim()) return
    setCommentSubmitting(true)
    try {
      const res = await api.post(`/api/reports/${id}/comments`, { text: commentText.trim() })
      setReport((prev) => ({
        ...prev,
        comments: [...(prev.comments || []), res.data.comment],
      }))
      setCommentText('')
    } catch (err) {
      console.error('Failed to add note:', err)
    } finally {
      setCommentSubmitting(false)
    }
  }

  // Phase 8a: Handle Content Moderation Action
  const handleModerate = async (e) => {
    e.preventDefault()
    if (!modModal) return
    if (modReason.trim().length < 5) {
      setModError('Reason must be at least 5 characters.')
      return
    }
    setModLoading(true)
    setModError('')
    try {
      await api.patch(`/api/admin/moderation/reports/${id}`, {
        action: modModal.action,
        reason: modReason.trim(),
      })
      setModModal(null)
      setModReason('')
      fetchTicketAndStaff()
    } catch (err) {
      setModError(err.response?.data?.message || 'Moderation update failed.')
    } finally {
      setModLoading(false)
    }
  }

  // Phase 8a: Handle Citizen Restriction / Lift
  const handleRestrictUser = async (e) => {
    e.preventDefault()
    const citizenId = report?.citizen?._id || report?.citizen
    if (!citizenId) return
    if (restrictReason.trim().length < 5) {
      setRestrictError('Reason must be at least 5 characters.')
      return
    }
    setRestrictLoading(true)
    setRestrictError('')
    try {
      const payload = {
        action: restrictAction,
        reason: restrictReason.trim(),
      }
      if (restrictAction === 'restrict') {
        payload.days = Number(restrictDays)
      }
      await api.patch(`/api/admin/moderation/users/${citizenId}/restriction`, payload)
      setRestrictModalOpen(false)
      setRestrictReason('')
      fetchTicketAndStaff()
    } catch (err) {
      setRestrictError(err.response?.data?.message || 'Failed to update reporter restriction.')
    } finally {
      setRestrictLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col font-body bg-[#EDF1F7]">
        <AdminNavbar />
        <div className="flex-1 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-4 border-[#1C3557] border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-bold text-gray-500">Loading Case Dossier…</p>
          </div>
        </div>
      </div>
    )
  }

  if (!report) {
    return (
      <div className="min-h-screen flex flex-col font-body bg-[#EDF1F7]">
        <AdminNavbar />
        <div className="p-12 max-w-xl mx-auto text-center space-y-4">
          <p className="text-red-600 font-bold">Case record not found or access restricted.</p>
          <button onClick={() => navigate('/admin/tickets')} className="text-xs font-bold text-[#1C3557] underline">
            ← Return to Master Tickets
          </button>
        </div>
      </div>
    )
  }

  const now = new Date()
  const isOverdue = report.slaDeadline && new Date(report.slaDeadline) < now && report.status !== 'resolved'
  const hoursLeft = report.slaDeadline
    ? Math.round((new Date(report.slaDeadline) - now) / (1000 * 60 * 60))
    : null

  const isResolved = report.status === 'resolved'
  const isExternal = report.handledBy?.isExternal || report.department?.isExternal
  const deptColor = getDeptColor(report.department?.name)
  const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${report.location?.lat},${report.location?.lng}`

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

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-6">
        
        {/* Executive Breadcrumb Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-2">
          <button
            onClick={() => navigate('/admin/tickets')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white/80 hover:bg-white text-xs font-black text-[#1C3557] hover:text-[#B8860B] border border-slate-200/80 shadow-sm transition active:scale-95"
          >
            <ArrowLeft size={14} />
            <span>Master Case Registry</span>
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-xs font-black text-[#1C3557] bg-white/90 px-3 py-1.5 rounded-2xl border border-slate-200/80 shadow-sm">
              {report.ticketId}
            </span>
            <StatusBadge status={report.status} size="sm" />
            {report.moderation?.state === 'flagged' && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-black uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-300">
                Flagged For Review
              </span>
            )}
            {report.moderation?.state === 'rejected' && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-black uppercase tracking-wider bg-red-100 text-red-700 border border-red-300">
                Rejected (Spam)
              </span>
            )}
            {report.isEscalated && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-black uppercase tracking-wider bg-red-100 text-red-700 border border-red-300 animate-pulse">
                SLA Breached
              </span>
            )}
          </div>
        </div>
        
        {/* Executive Case Dossier Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Left Column (8 cols): Primary Intelligence Dossier */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* Case Dossier Glass Card */}
            <div
              className="rounded-3xl p-6 sm:p-8 relative overflow-hidden"
              style={{
                background: 'rgba(255, 255, 255, 0.95)',
                backdropFilter: 'blur(35px) saturate(190%)',
                WebkitBackdropFilter: 'blur(35px) saturate(190%)',
                border: '1px solid rgba(255, 255, 255, 0.95)',
                boxShadow: '0 20px 60px rgba(28, 53, 87, 0.05), inset 0 1px 0 rgba(255, 255, 255, 1)',
              }}
            >
              {/* Header metadata row */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: deptColor.dot }} />
                  <span className="text-xs font-black uppercase tracking-wider" style={{ color: deptColor.text }}>
                    {report.department?.name || 'Departmental Wing'}
                  </span>
                  <span className="text-gray-300">•</span>
                  <span className="text-xs text-gray-500 font-semibold">
                    Category: {report.category?.name || 'Issue'}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono font-bold text-gray-400">
                    Priority Score: <strong className="text-[#1C3557]">{report.priorityScore || 0}</strong>
                  </span>
                </div>
              </div>

              {/* Title & Description */}
              <h2 className="font-display font-black text-2xl text-[#1C3557] leading-snug">
                {report.category?.name || 'Civic Incident'}
              </h2>

              <div className="mt-4 p-4 rounded-2xl bg-gray-50/70 border border-gray-100 text-xs text-gray-700 leading-relaxed font-medium">
                {report.description}
              </div>

              {/* Phase 8a: Moderation Flags Banner */}
              {(report.moderation?.state === 'flagged' || report.moderation?.state === 'rejected') && (
                <div className={`mt-4 p-4 rounded-2xl border space-y-2 ${
                  report.moderation.state === 'rejected'
                    ? 'bg-red-50 border-red-200'
                    : 'bg-amber-50 border-amber-200'
                }`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`text-xs font-black uppercase tracking-wider flex items-center gap-1.5 ${
                      report.moderation.state === 'rejected' ? 'text-red-800' : 'text-amber-900'
                    }`}>
                      <ShieldAlert size={14} />
                      {report.moderation.state === 'rejected'
                        ? 'Marked as Spam / Rejected'
                        : 'Held in Moderation Queue (Hidden from Public & Staff)'}
                    </span>
                  </div>
                  {report.moderation.flags?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {report.moderation.flags.map((flag) => (
                        <span
                          key={flag}
                          className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white/80 text-amber-900 border border-amber-300"
                        >
                          {flag}
                        </span>
                      ))}
                    </div>
                  )}
                  {report.moderation.reason && (
                    <p className="text-xs text-gray-700">
                      <strong>Moderator note:</strong> {report.moderation.reason}
                    </p>
                  )}
                </div>
              )}

              {/* Citizen Dispute Notice Banner */}
              {report.status === 'disputed' && (
                <div className="mt-4 p-4 rounded-2xl bg-amber-50 border border-amber-200/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-amber-900 uppercase tracking-wider flex items-center gap-1.5">
                      <AlertTriangle size={14} className="text-amber-700" />
                      Citizen Formal Dispute Lodged
                    </span>
                    <button
                      onClick={() => navigate('/admin/disputes')}
                      className="text-xs font-bold text-[#B8860B] hover:underline"
                    >
                      Arbitrate in Disputes Court →
                    </button>
                  </div>
                  <p className="text-xs text-amber-950 font-medium italic">
                    "{report.disputeReason || 'Citizen contested resolution validity.'}"
                  </p>
                </div>
              )}

              {/* Photographic Evidence Before / After Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
                {/* Initial Citizen Photo */}
                <div className="rounded-2xl overflow-hidden border border-gray-200/80 p-3 bg-gray-50/50">
                  <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-gray-400 mb-2">
                    <span>Citizen Upload</span>
                    <div className="flex items-center gap-1">
                      {report.moderation?.photoHidden && (
                        <span className="bg-red-100 text-red-700 px-1.5 py-0.5 rounded font-mono">Hidden</span>
                      )}
                      <span className="bg-gray-200 px-1.5 py-0.5 rounded text-gray-700 font-mono">Before</span>
                    </div>
                  </div>
                  {report.photoUrl ? (
                    <img src={report.photoUrl} alt="Before" className="h-44 w-full object-cover rounded-xl shadow-sm" />
                  ) : (
                    <div className="h-44 rounded-xl border border-dashed border-gray-200 flex items-center justify-center text-xs text-gray-400">
                      No initial photo attached
                    </div>
                  )}
                </div>

                {/* Staff Resolution Photo */}
                <div className="rounded-2xl overflow-hidden border border-gray-200/80 p-3 bg-gray-50/50">
                  <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-emerald-600 mb-2">
                    <span>Staff Verified Proof</span>
                    <span className="bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold">After</span>
                  </div>
                  {report.resolutionPhotoUrl ? (
                    <img src={report.resolutionPhotoUrl} alt="After" className="h-44 w-full object-cover rounded-xl shadow-sm" />
                  ) : (
                    <div className="h-44 rounded-xl border border-dashed border-gray-200 flex items-center justify-center text-xs text-gray-400">
                      Pending resolution photograph
                    </div>
                  )}
                </div>
              </div>

              {/* Resolution Note if Closed */}
              {report.resolutionNote && (
                <div className="mt-4 p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                  <p className="text-[10px] font-black uppercase tracking-wider text-emerald-800 mb-1">
                    Certified Resolution Brief
                  </p>
                  <p className="text-xs text-emerald-950 font-medium">
                    {report.resolutionNote}
                  </p>
                </div>
              )}
            </div>

            {/* Geographic Inspection Map */}
            <div
              className="rounded-3xl overflow-hidden shadow-sm"
              style={{
                background: 'rgba(255, 255, 255, 0.95)',
                border: '1px solid rgba(255, 255, 255, 0.95)',
              }}
            >
              <div className="p-4 sm:px-6 flex items-center justify-between border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <MapPin size={16} className="text-[#1C3557]" />
                  <span className="font-display font-black text-sm text-[#1C3557]">
                    Geographic Incident Coordinates
                  </span>
                </div>

                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D6FA4] hover:underline"
                >
                  <Navigation size={12} />
                  <span>Google Maps View</span>
                </a>
              </div>

              <div style={{ height: '220px' }}>
                <MapContainer
                  center={[report.location.lat, report.location.lng]}
                  zoom={15}
                  style={{ height: '100%', width: '100%' }}
                  zoomControl={false}
                >
                  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                  <Marker position={[report.location.lat, report.location.lng]} />
                </MapContainer>
              </div>

              <div className="px-6 py-3 text-[11px] text-gray-500 bg-gray-50/50 flex justify-between font-mono">
                <span>Lat: {report.location.lat.toFixed(5)}</span>
                <span>Lng: {report.location.lng.toFixed(5)}</span>
                <span>Ward Coordinates Verified</span>
              </div>
            </div>

            {/* Location Verification Card — reported vs resolved */}
            <div
              className="rounded-3xl overflow-hidden shadow-sm"
              style={{
                background: 'rgba(255, 255, 255, 0.95)',
                border: '1px solid rgba(255, 255, 255, 0.95)',
              }}
            >
              <div className="p-4 sm:px-6 flex items-center gap-2 border-b border-gray-100">
                <MapPin size={16} className="text-[#1C3557]" />
                <span className="font-display font-black text-sm text-[#1C3557]">
                  Location Verification
                </span>
              </div>
              <div className="p-4 sm:px-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Reported coordinates */}
                <div className="rounded-2xl p-4 bg-blue-50/60 border border-blue-100">
                  <p className="text-[10px] font-black uppercase tracking-wider text-blue-500 mb-2">
                    📍 Reported Location
                  </p>
                  <p className="font-mono text-xs text-[#0B2545] font-bold">
                    {report.location.lat.toFixed(6)}, {report.location.lng.toFixed(6)}
                  </p>
                  {report.location?.addressText && (
                    <p className="text-[11px] text-gray-500 mt-1">{report.location.addressText}</p>
                  )}
                </div>

                {/* Resolved coordinates */}
                {report.resolutionLocation?.lat != null ? (() => {
                  const R = 6371000
                  const toRad = d => (d * Math.PI) / 180
                  const dLat = toRad(report.resolutionLocation.lat - report.location.lat)
                  const dLng = toRad(report.resolutionLocation.lng - report.location.lng)
                  const a =
                    Math.sin(dLat / 2) ** 2 +
                    Math.cos(toRad(report.location.lat)) *
                      Math.cos(toRad(report.resolutionLocation.lat)) *
                      Math.sin(dLng / 2) ** 2
                  const dist = Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
                  const withinFence = dist <= 75
                  return (
                    <div className={`rounded-2xl p-4 border ${withinFence ? 'bg-green-50/60 border-green-100' : 'bg-amber-50/60 border-amber-200'}`}>
                      <p className={`text-[10px] font-black uppercase tracking-wider mb-2 ${withinFence ? 'text-green-600' : 'text-amber-600'}`}>
                        {withinFence ? '✅' : '⚠️'} Resolved Location
                      </p>
                      <p className="font-mono text-xs text-[#0B2545] font-bold">
                        {report.resolutionLocation.lat.toFixed(6)}, {report.resolutionLocation.lng.toFixed(6)}
                      </p>
                      <span
                        className={`inline-block mt-2 text-[10px] font-black px-2 py-0.5 rounded-full ${
                          withinFence
                            ? 'bg-green-100 text-green-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {dist} m from reported site
                      </span>
                    </div>
                  )
                })() : (
                  <div className="rounded-2xl p-4 bg-gray-50 border border-gray-100 flex items-center justify-center">
                    <p className="text-[11px] text-gray-400 italic">No resolved coordinates yet</p>
                  </div>
                )}
              </div>
            </div>

            {/* Multi-Agency Citizen Comment Stream */}
            <div
              className="rounded-3xl p-6"
              style={{
                background: 'rgba(255, 255, 255, 0.95)',
                border: '1px solid rgba(255, 255, 255, 0.95)',
                boxShadow: '0 10px 30px rgba(0, 0, 0, 0.02)',
              }}
            >
              <div className="flex items-center justify-between mb-4 pb-2 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <MessageSquare size={16} className="text-[#1C3557]" />
                  <h3 className="font-display font-black text-sm text-[#1C3557]">
                    Official Incident Audit Log ({report.comments?.length || 0})
                  </h3>
                </div>
                <span className="text-[10px] font-mono text-gray-400">SLA Compliance Trail</span>
              </div>

              <div className="space-y-3 max-h-64 overflow-y-auto pr-1 mb-4">
                {(!report.comments || report.comments.length === 0) ? (
                  <p className="text-xs text-gray-400 text-center py-4 italic">No official notes logged yet.</p>
                ) : (
                  report.comments.map((comment, idx) => (
                    <div key={comment._id || idx} className="p-3 rounded-2xl bg-gray-50/80 border border-gray-100 text-xs">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-bold text-[#1C3557]">{comment.author?.name || 'Administrator'}</span>
                        <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-gray-200 text-gray-700">
                          {comment.authorRole || 'ADMIN'}
                        </span>
                      </div>
                      <p className="text-gray-600 leading-relaxed font-medium">{comment.text}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleAddComment} className="flex gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Append administrative log or directive…"
                  className="flex-1 px-4 py-2.5 rounded-2xl text-xs font-semibold text-[#1C3557] bg-gray-50 border border-gray-200 focus:outline-none focus:border-[#1C3557] focus:bg-white transition"
                />
                <button
                  type="submit"
                  disabled={commentSubmitting || !commentText.trim()}
                  className="px-5 py-2.5 rounded-2xl text-xs font-black text-white bg-[#1C3557] hover:bg-[#163559] transition flex items-center gap-1.5 disabled:opacity-50"
                >
                  {commentSubmitting ? '…' : <Send size={12} />}
                </button>
              </form>
            </div>

          </div>

          {/* Right Column (4 cols): Tactical Authority Command Center */}
          <div className="lg:col-span-4 space-y-5">
            
            {/* SLA Clock & Accountability Card */}
            <div
              className="rounded-3xl p-5 sm:p-6"
              style={{
                background: 'rgba(255, 255, 255, 0.95)',
                border: isOverdue ? '1.5px solid rgba(220, 38, 38, 0.35)' : '1px solid rgba(255, 255, 255, 0.95)',
                boxShadow: '0 10px 30px rgba(0, 0, 0, 0.03)',
              }}
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] font-black uppercase tracking-wider text-gray-400">
                  Statutory SLA Guarantee
                </span>
                <Clock size={15} className={isOverdue ? 'text-red-600 animate-pulse' : 'text-gray-400'} />
              </div>

              <div className="space-y-1">
                <div className={`text-2xl font-display font-black ${isOverdue ? 'text-red-600' : 'text-[#1C3557]'}`}>
                  {isResolved
                    ? 'Met (Closed)'
                    : isOverdue
                    ? 'Breached Statutory SLA'
                    : hoursLeft !== null
                    ? `${hoursLeft}h Remaining`
                    : 'Standard SLA'}
                </div>
                <p className="text-xs text-gray-400">
                  Deadline: {report.slaDeadline ? new Date(report.slaDeadline).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'None'}
                </p>
              </div>

              {/* Citizen Escalation Level */}
              <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
                <span className="text-gray-500 font-medium">Community Co-Signers:</span>
                <span className="font-mono font-black text-[#1C3557]">{report.reportCount || 1} citizens</span>
              </div>
            </div>

            {/* Staff Officer Assignment Card */}
            <div
              className="rounded-3xl p-5 sm:p-6 space-y-4"
              style={{
                background: 'rgba(255, 255, 255, 0.95)',
                border: '1px solid rgba(255, 255, 255, 0.95)',
                boxShadow: '0 10px 30px rgba(0, 0, 0, 0.03)',
              }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UserCheck size={16} className="text-[#1C3557]" />
                  <h3 className="font-display font-black text-sm text-[#1C3557]">
                    Officer Assignment
                  </h3>
                </div>
                {report.assignedTo && (
                  <span className="text-[10px] font-mono text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-full">
                    Active Assigned
                  </span>
                )}
              </div>

              {assignMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                  {assignMsg}
                </div>
              )}
              {assignError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-bold">
                  {assignError}
                </div>
              )}

              {/* Currently Assigned Officer */}
              <div className="p-3 rounded-2xl bg-gray-50/80 border border-gray-100 text-xs">
                <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block mb-1.5">
                  Currently Assigned
                </span>
                {report.assignedTo ? (
                  <div className="flex items-center gap-2.5">
                    <UserAvatar
                      src={report.assignedTo.profilePhoto}
                      name={report.assignedTo.name}
                      size={32}
                      className="flex-shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="font-bold text-[#1C3557] text-xs block truncate">
                        {report.assignedTo.name}
                      </span>
                      {report.assignedTo.email && (
                        <span className="text-gray-400 text-[11px] block truncate">
                          {report.assignedTo.email}
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <span className="font-bold text-amber-700 text-xs block">
                    ⚠️ Unassigned
                  </span>
                )}
              </div>

              {/* Staff Select Dropdown */}
              <div>
                <label className="text-[10px] font-black uppercase tracking-wider text-gray-400 block mb-1.5">
                  Designate Field Officer
                </label>
                <select
                  value={selectedStaffId}
                  onChange={(e) => setSelectedStaffId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl text-xs font-bold text-[#1C3557] bg-gray-50 border border-gray-200 focus:outline-none focus:bg-white"
                >
                  <option value="">— Select Available Officer —</option>
                  {departmentStaff.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name} ({s.employeeId || 'Staff'}) — Active
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleAssign(false)}
                  disabled={assigning || !selectedStaffId}
                  className="flex-1 py-2.5 rounded-xl font-black text-xs text-white bg-[#1C3557] hover:bg-[#163559] transition disabled:opacity-50"
                >
                  {assigning ? 'Assigning…' : 'Assign Officer'}
                </button>

                <button
                  type="button"
                  onClick={() => handleAssign(true)}
                  disabled={assigning}
                  className="px-3.5 py-2.5 rounded-xl font-bold text-xs text-[#1C3557] border border-gray-200 hover:bg-gray-50 transition"
                  title="Auto-Assign least busy officer"
                >
                  Auto-Dispatch
                </button>
              </div>
            </div>

            {/* Phase 8a: Content Moderation & Reporter Restriction Card */}
            <div
              className="rounded-3xl p-5 sm:p-6 space-y-3"
              style={{
                background: 'rgba(255, 255, 255, 0.95)',
                border: report.moderation?.state === 'flagged'
                  ? '1.5px solid rgba(217, 119, 6, 0.4)'
                  : '1px solid rgba(255, 255, 255, 0.95)',
                boxShadow: '0 10px 30px rgba(0, 0, 0, 0.03)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert size={16} className="text-[#1C3557]" />
                  <h3 className="font-display font-black text-sm text-[#1C3557]">
                    Moderation &amp; Abuse Control
                  </h3>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${
                  report.moderation?.state === 'rejected'
                    ? 'bg-red-100 text-red-700'
                    : report.moderation?.state === 'flagged'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-700'
                }`}>
                  {report.moderation?.state || 'ok'}
                </span>
              </div>

              {report.moderation?.flags?.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {report.moderation.flags.map((f) => (
                    <span key={f} className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-amber-50 text-amber-900 border border-amber-200">
                      {f}
                    </span>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
                {report.moderation?.state !== 'ok' && (
                  <button
                    type="button"
                    onClick={() => {
                      setModReason('')
                      setModError('')
                      setModModal({ action: 'clear', title: 'Clear Flag & Route Ticket' })
                    }}
                    className="w-full py-2.5 px-3.5 rounded-xl font-bold text-xs text-white bg-emerald-600 hover:bg-emerald-700 transition text-left flex items-center justify-between"
                  >
                    <span>Clear &amp; Approve Report</span>
                    <ShieldCheck size={14} />
                  </button>
                )}

                {report.moderation?.state !== 'rejected' && (
                  <button
                    type="button"
                    onClick={() => {
                      setModReason('')
                      setModError('')
                      setModModal({ action: 'reject', title: 'Mark Report as Spam (+1 Strike)' })
                    }}
                    className="w-full py-2.5 px-3.5 rounded-xl font-bold text-xs text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 transition text-left flex items-center justify-between"
                  >
                    <span>Mark as Spam</span>
                    <AlertOctagon size={14} />
                  </button>
                )}

                {report.photoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      const isHidden = Boolean(report.moderation?.photoHidden)
                      setModReason('')
                      setModError('')
                      setModModal({
                        action: isHidden ? 'show_photo' : 'hide_photo',
                        title: isHidden ? 'Show Citizen Photo' : 'Hide Citizen Photo',
                      })
                    }}
                    className="w-full py-2.5 px-3.5 rounded-xl font-bold text-xs text-[#1C3557] bg-gray-50 border border-gray-200 hover:bg-gray-100 transition text-left flex items-center justify-between"
                  >
                    <span>{report.moderation?.photoHidden ? 'Show Photo' : 'Hide Photo'}</span>
                    <FileText size={14} />
                  </button>
                )}

                {report.status === 'resolved' && report.photoUrl && report.resolutionPhotoUrl && !report.moderation?.photoHidden && (
                  <button
                    type="button"
                    onClick={() => {
                      const isApproved = Boolean(report.moderation?.showcaseApproved)
                      setModReason('')
                      setModError('')
                      setModModal({
                        action: isApproved ? 'revoke_showcase' : 'approve_showcase',
                        title: isApproved ? 'Remove from Public Showcase' : 'Allow in Public Showcase',
                      })
                    }}
                    className="w-full py-2.5 px-3.5 rounded-xl font-bold text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 transition text-left flex items-center justify-between"
                  >
                    <span>{report.moderation?.showcaseApproved ? 'Remove from Public Showcase' : 'Allow in Public Showcase'}</span>
                    <CheckCircle2 size={14} />
                  </button>
                )}
              </div>

              {report.citizen && (
                <div className="pt-3 border-t border-gray-100 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-gray-600">
                    <span className="font-semibold">Reporter strikes:</span>
                    <span className="font-mono font-black text-[#1C3557]">
                      {report.citizen.moderationStrikes || 0}
                    </span>
                  </div>
                  {report.citizen.reportingRestrictedUntil && new Date(report.citizen.reportingRestrictedUntil) > new Date() && (
                    <div className="p-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[11px] font-semibold">
                      Restricted until {new Date(report.citizen.reportingRestrictedUntil).toLocaleDateString()}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRestrictAction('restrict')
                        setRestrictDays(7)
                        setRestrictReason('')
                        setRestrictError('')
                        setRestrictModalOpen(true)
                      }}
                      className="flex-1 py-2 px-3 rounded-xl font-bold text-xs text-amber-900 bg-amber-50 border border-amber-200 hover:bg-amber-100 transition"
                    >
                      Restrict Reporter
                    </button>
                    {report.citizen.reportingRestrictedUntil && new Date(report.citizen.reportingRestrictedUntil) > new Date() && (
                      <button
                        type="button"
                        onClick={() => {
                          setRestrictAction('lift')
                          setRestrictReason('')
                          setRestrictError('')
                          setRestrictModalOpen(true)
                        }}
                        className="py-2 px-3 rounded-xl font-bold text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 transition"
                      >
                        Lift
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Department Actions: Reassign & External Agency Forward */}
            <div
              className="rounded-3xl p-5 sm:p-6 space-y-3"
              style={{
                background: 'rgba(255, 255, 255, 0.95)',
                border: '1px solid rgba(255, 255, 255, 0.95)',
              }}
            >
              <span className="text-[10px] font-black uppercase tracking-wider text-gray-400 block mb-1">
                Administrative Authority Controls
              </span>

              {/* Reassign Department Button */}
              <button
                type="button"
                onClick={() => setReassignModalOpen(true)}
                className="w-full py-3 px-4 rounded-2xl font-bold text-xs text-[#1C3557] bg-gray-50 border border-gray-200 hover:bg-white hover:border-[#1C3557] transition text-left flex items-center justify-between"
              >
                <span>Reassign Department</span>
                <ChevronRight size={14} className="text-gray-400" />
              </button>

              {/* Forward to External Agency Button */}
              <button
                type="button"
                onClick={() => setForwardModalOpen(true)}
                className="w-full py-3 px-4 rounded-2xl font-bold text-xs text-purple-900 bg-purple-50/70 border border-purple-200 hover:bg-purple-100/70 transition text-left flex items-center justify-between"
              >
                <span>Forward to External Agency</span>
                <ExternalLink size={13} className="text-purple-600" />
              </button>

              {/* External Status Update if Forwarded */}
              {isExternal && (
                <button
                  type="button"
                  onClick={() => setStatusModalOpen(true)}
                  className="w-full py-3 px-4 rounded-2xl font-bold text-xs text-[#1D6FA4] bg-blue-50/70 border border-blue-200 hover:bg-blue-100/70 transition text-left flex items-center justify-between"
                >
                  <span>Update External Agency Status</span>
                  <RefreshCw size={13} className="text-[#1D6FA4]" />
                </button>
              )}

              {/* Message Citizen Direct Channel */}
              <button
                type="button"
                onClick={async () => {
                  try {
                    // Look up or navigate to message thread linked to this report
                    const res = await api.get(`/api/messages?type=citizen_admin`);
                    const conv = res.data?.conversations?.find(
                      (c) => c.report && (c.report._id === report._id || c.report === report._id)
                    );
                    if (conv) {
                      navigate(`/admin/messages?tab=citizens&id=${conv._id}`);
                    } else {
                      navigate(`/admin/messages?tab=citizens`);
                    }
                  } catch (err) {
                    navigate(`/admin/messages?tab=citizens`);
                  }
                }}
                className="w-full py-3 px-4 rounded-2xl font-bold text-xs text-amber-900 bg-amber-50/80 border border-amber-200 hover:bg-amber-100/80 transition text-left flex items-center justify-between"
              >
                <span>Message Reporter Directly</span>
                <MessageSquare size={13} className="text-amber-600" />
              </button>
            </div>

          </div>

        </div>

      </main>

      {/* ── MODAL: Reassign Department ── */}
      <AnimatePresence>
        {reassignModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="rounded-3xl p-6 bg-white max-w-md w-full space-y-4 shadow-2xl border"
            >
              <div className="flex justify-between items-center pb-2 border-b">
                <h3 className="font-display font-black text-base text-[#1C3557]">Reassign Department</h3>
                <button onClick={() => setReassignModalOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
              </div>

              {reassignError && <p className="text-xs text-red-600 font-bold">{reassignError}</p>}

              <form onSubmit={handleReassign} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Target Department *</label>
                  <select
                    value={reassignDeptId}
                    onChange={(e) => setReassignDeptId(e.target.value)}
                    required
                    className="w-full p-2.5 rounded-xl border border-gray-200 font-semibold"
                  >
                    <option value="">— Choose Department —</option>
                    {departments.filter(d => !d.isExternal).map((d) => (
                      <option key={d._id} value={d._id}>{d.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-gray-700 block mb-1">Reassignment Reason *</label>
                  <textarea
                    value={reassignReason}
                    onChange={(e) => setReassignReason(e.target.value)}
                    required
                    rows={3}
                    placeholder="Provide administrative justification for transferring jurisdictions…"
                    className="w-full p-2.5 rounded-xl border border-gray-200 resize-none font-medium"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setReassignModalOpen(false)} className="px-4 py-2 font-bold text-gray-500">Cancel</button>
                  <button type="submit" disabled={reassignLoading} className="px-5 py-2 rounded-xl bg-[#1C3557] text-white font-bold">
                    {reassignLoading ? 'Transferring…' : 'Confirm Reassignment'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── MODAL: Forward to External Agency ── */}
      <AnimatePresence>
        {forwardModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="rounded-3xl p-6 bg-white max-w-md w-full space-y-4 shadow-2xl border"
            >
              <div className="flex justify-between items-center pb-2 border-b">
                <h3 className="font-display font-black text-base text-purple-900">Forward to External Agency</h3>
                <button onClick={() => setForwardModalOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
              </div>

              {forwardError && <p className="text-xs text-red-600 font-bold">{forwardError}</p>}

              <form onSubmit={handleForward} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">External Agency *</label>
                  <select
                    value={forwardDeptId}
                    onChange={(e) => setForwardDeptId(e.target.value)}
                    required
                    className="w-full p-2.5 rounded-xl border border-gray-200 font-semibold"
                  >
                    <option value="">— Choose External Agency —</option>
                    {departments.filter(d => d.isExternal).map((d) => (
                      <option key={d._id} value={d._id}>{d.name} ({d.agencyType || 'Agency'})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-gray-700 block mb-1">Agency File / Reference ID (Optional)</label>
                  <input
                    type="text"
                    value={forwardRef}
                    onChange={(e) => setForwardRef(e.target.value)}
                    placeholder="e.g. PSPCL-REF-892"
                    className="w-full p-2.5 rounded-xl border border-gray-200 font-medium"
                  />
                </div>

                <div>
                  <label className="font-bold text-gray-700 block mb-1">Forwarding Directives / Note *</label>
                  <textarea
                    value={forwardNote}
                    onChange={(e) => setForwardNote(e.target.value)}
                    required
                    rows={3}
                    placeholder="Details for the nodal agency officer regarding site location and urgency…"
                    className="w-full p-2.5 rounded-xl border border-gray-200 resize-none font-medium"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setForwardModalOpen(false)} className="px-4 py-2 font-bold text-gray-500">Cancel</button>
                  <button type="submit" disabled={forwardLoading} className="px-5 py-2 rounded-xl bg-purple-900 text-white font-bold">
                    {forwardLoading ? 'Forwarding…' : 'Forward Case'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── MODAL: External Agency Status Update ── */}
      <AnimatePresence>
        {statusModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="rounded-3xl p-6 bg-white max-w-md w-full space-y-4 shadow-2xl border"
            >
              <div className="flex justify-between items-center pb-2 border-b">
                <h3 className="font-display font-black text-base text-[#1D6FA4]">Update External Agency Status</h3>
                <button onClick={() => setStatusModalOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
              </div>

              {statusError && <p className="text-xs text-red-600 font-bold">{statusError}</p>}

              <form onSubmit={handleExternalStatus} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Agency Progress State *</label>
                  <select
                    value={extStatus}
                    onChange={(e) => setExtStatus(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-gray-200 font-semibold"
                  >
                    <option value="acknowledged">Acknowledged by External Agency</option>
                    <option value="in_progress">Work in Progress on Site</option>
                    <option value="resolved">Marked Resolved by Agency</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-gray-700 block mb-1">Update Summary / Note *</label>
                  <textarea
                    value={extNote}
                    onChange={(e) => setExtNote(e.target.value)}
                    required
                    rows={3}
                    placeholder="Minimum 10 characters detailing status received from external nodal officer…"
                    className="w-full p-2.5 rounded-xl border border-gray-200 resize-none font-medium"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setStatusModalOpen(false)} className="px-4 py-2 font-bold text-gray-500">Cancel</button>
                  <button type="submit" disabled={statusLoading} className="px-5 py-2 rounded-xl bg-[#1D6FA4] text-white font-bold">
                    {statusLoading ? 'Updating…' : 'Record Update'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── MODAL: Moderation Action ── */}
      <AnimatePresence>
        {modModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="rounded-3xl p-6 bg-white max-w-md w-full space-y-4 shadow-2xl border"
            >
              <div className="flex justify-between items-center pb-2 border-b">
                <h3 className="font-display font-black text-base text-[#1C3557]">{modModal.title}</h3>
                <button onClick={() => setModModal(null)} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
              </div>
              {modError && <p className="text-xs text-red-600 font-bold">{modError}</p>}
              <form onSubmit={handleModerate} className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Moderation Reason (min 5 chars) *</label>
                  <textarea
                    value={modReason}
                    onChange={(e) => setModReason(e.target.value)}
                    required
                    rows={3}
                    placeholder="Record reason for audit trail…"
                    className="w-full p-2.5 rounded-xl border border-gray-200 resize-none font-medium"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setModModal(null)} className="px-4 py-2 font-bold text-gray-500">Cancel</button>
                  <button
                    type="submit"
                    disabled={modLoading}
                    className={`px-5 py-2 rounded-xl text-white font-bold ${
                      modModal.action === 'reject' ? 'bg-red-600' : 'bg-[#1C3557]'
                    }`}
                  >
                    {modLoading ? 'Saving…' : 'Confirm'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── MODAL: Restrict / Lift Reporter ── */}
      <AnimatePresence>
        {restrictModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="rounded-3xl p-6 bg-white max-w-md w-full space-y-4 shadow-2xl border"
            >
              <div className="flex justify-between items-center pb-2 border-b">
                <h3 className="font-display font-black text-base text-[#1C3557]">
                  {restrictAction === 'lift' ? 'Lift Reporting Restriction' : 'Restrict Reporter'}
                </h3>
                <button onClick={() => setRestrictModalOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
              </div>
              {restrictError && <p className="text-xs text-red-600 font-bold">{restrictError}</p>}
              <form onSubmit={handleRestrictUser} className="space-y-3 text-xs">
                {restrictAction === 'restrict' && (
                  <div>
                    <label className="font-bold text-gray-700 block mb-1">Duration (days, 1–90) *</label>
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={restrictDays}
                      onChange={(e) => setRestrictDays(e.target.value)}
                      required
                      className="w-full p-2.5 rounded-xl border border-gray-200 font-semibold"
                    />
                  </div>
                )}
                <div>
                  <label className="font-bold text-gray-700 block mb-1">Reason (min 5 chars) *</label>
                  <textarea
                    value={restrictReason}
                    onChange={(e) => setRestrictReason(e.target.value)}
                    required
                    rows={3}
                    placeholder="Reason for restriction change…"
                    className="w-full p-2.5 rounded-xl border border-gray-200 resize-none font-medium"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setRestrictModalOpen(false)} className="px-4 py-2 font-bold text-gray-500">Cancel</button>
                  <button
                    type="submit"
                    disabled={restrictLoading}
                    className="px-5 py-2 rounded-xl bg-amber-600 text-white font-bold"
                  >
                    {restrictLoading ? 'Saving…' : 'Confirm'}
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