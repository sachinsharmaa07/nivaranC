import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { MapContainer, TileLayer, Marker } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import icon from 'leaflet/dist/images/marker-icon.png'
import iconShadow from 'leaflet/dist/images/marker-shadow.png'
import api from '../../utils/api'
import StatusBadge from '../../components/StatusBadge'
import CitizenNavbar from '../../components/CitizenNavbar'
import { useAuth } from '../../context/AuthContext'
import { useSocket } from '../../context/SocketContext'
import { getDeptColor } from '../../utils/deptColors'
import { motion, AnimatePresence } from 'framer-motion'
import confetti from 'canvas-confetti'
import {
  ArrowLeft, ThumbsUp, MapPin, Calendar, Users, Shield,
  MessageSquare, Send, AlertTriangle, CheckCircle, Star,
  Flag, Loader2, ExternalLink, Building2, Clock
} from 'lucide-react'

L.Icon.Default.mergeOptions({ iconUrl: icon, shadowUrl: iconShadow })

/* ── Star picker ── */
function StarPicker({ value, onChange }) {
  const [hover, setHover] = useState(0)
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button key={star} type="button" onClick={() => onChange(star)}
          onMouseEnter={() => setHover(star)} onMouseLeave={() => setHover(0)}
          className="text-2xl transition-all duration-150 hover:scale-125 focus:outline-none active:scale-95">
          <span className={(hover || value) >= star ? 'text-amber-400 drop-shadow-sm' : 'text-gray-200'}>★</span>
        </button>
      ))}
    </div>
  )
}

function roleLabel(role) {
  return role === 'staff' ? 'Staff' : role === 'admin' ? 'Admin' : 'Citizen'
}

function roleBadgeStyle(role) {
  if (role === 'staff')  return { background: 'rgba(37,99,235,0.08)',  color: '#1D4ED8', border: '1px solid rgba(37,99,235,0.2)' }
  if (role === 'admin')  return { background: 'rgba(109,40,217,0.08)', color: '#6D28D9', border: '1px solid rgba(109,40,217,0.2)' }
  return                        { background: 'rgba(0,0,0,0.05)',       color: '#6B7280', border: '1px solid rgba(0,0,0,0.1)' }
}

const STATUS_STEP = {
  reported:    { label: 'Reported',     color: '#F59E0B', done: 1 },
  acknowledged:{ label: 'Acknowledged', color: '#0277BD', done: 2 },
  in_progress: { label: 'In Progress',  color: '#E65100', done: 3 },
  resolved:    { label: 'Resolved',     color: '#00875A', done: 4 },
  disputed:    { label: 'Disputed',     color: '#DC2626', done: 2 },
}

const PROGRESS_STEPS = ['Reported', 'Acknowledged', 'In Progress', 'Resolved']

function ReportDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const { socket } = useSocket()
  const navigate = useNavigate()

  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [commentText, setCommentText] = useState('')
  const [commentSubmitting, setCommentSubmitting] = useState(false)
  const [commentError, setCommentError] = useState('')

  const [ratingScore, setRatingScore] = useState(0)
  const [ratingFeedback, setRatingFeedback] = useState('')
  const [ratingSubmitting, setRatingSubmitting] = useState(false)
  const [ratingError, setRatingError] = useState('')
  const [ratingSuccess, setRatingSuccess] = useState('')

  const [showDisputeForm, setShowDisputeForm] = useState(false)
  const [disputeReason, setDisputeReason] = useState('')
  const [disputeSubmitting, setDisputeSubmitting] = useState(false)
  const [disputeError, setDisputeError] = useState('')

  useEffect(() => { fetchReport() }, [id])

  useEffect(() => {
    if (!socket) return
    const handleStatusUpdate = (data) => {
      if (data.reportId === id) {
        setReport((prev) => prev ? {
          ...prev, status: data.status,
          resolutionNote: data.resolutionNote || prev.resolutionNote,
          resolutionPhotoUrl: data.resolutionPhotoUrl || prev.resolutionPhotoUrl,
        } : prev)
      }
    }
    const handleNewComment = (data) => {
      if (data.reportId === id && data.comment) {
        setReport((prev) => {
          if (!prev) return prev
          const exists = prev.comments?.some((c) => c._id === data.comment._id)
          if (exists) return prev
          return { ...prev, comments: [...(prev.comments || []), data.comment] }
        })
      }
    }
    socket.on('status_update', handleStatusUpdate)
    socket.on('new_comment', handleNewComment)
    return () => { socket.off('status_update', handleStatusUpdate); socket.off('new_comment', handleNewComment) }
  }, [socket, id])

  const fetchReport = async () => {
    try {
      setLoading(true)
      const response = await api.get(`/api/reports/${id}`)
      setReport(response.data.report)
    } catch { setError('Failed to fetch report details') }
    finally { setLoading(false) }
  }

  const handleUpvote = async () => {
    try { await api.post(`/api/reports/${id}/upvote`); fetchReport() } catch { /* ignore */ }
  }

  const handleAddComment = async (e) => {
    e.preventDefault()
    if (!commentText.trim()) return
    setCommentSubmitting(true); setCommentError('')
    try {
      const response = await api.post(`/api/reports/${id}/comments`, { text: commentText })
      setReport(prev => ({ ...prev, comments: [...(prev.comments || []), response.data.comment] }))
      setCommentText('')
    } catch (err) { setCommentError(err.response?.data?.message || 'Failed to add comment') }
    finally { setCommentSubmitting(false) }
  }

  const handleRating = async (e) => {
    e.preventDefault()
    if (!ratingScore) { setRatingError('Please select a star rating'); return }
    setRatingSubmitting(true); setRatingError('')
    try {
      await api.post(`/api/reports/${id}/rate`, { score: ratingScore, feedback: ratingFeedback })
      setRatingSuccess('Thank you for your feedback!')
      setReport(prev => ({ ...prev, rating: { score: ratingScore, feedback: ratingFeedback } }))
      confetti({ particleCount: 60, spread: 50, origin: { y: 0.6 }, colors: ['#E65100', '#00875A', '#FFB300'] })
    } catch (err) { setRatingError(err.response?.data?.message || 'Failed to submit rating') }
    finally { setRatingSubmitting(false) }
  }

  const handleDispute = async (e) => {
    e.preventDefault()
    if (!disputeReason.trim()) { setDisputeError('Please provide a reason'); return }
    setDisputeSubmitting(true); setDisputeError('')
    try {
      await api.post(`/api/reports/${id}/dispute`, { reason: disputeReason })
      setReport(prev => ({ ...prev, status: 'disputed', isDisputed: true, disputeReason }))
      setShowDisputeForm(false)
    } catch (err) { setDisputeError(err.response?.data?.message || 'Failed to submit dispute') }
    finally { setDisputeSubmitting(false) }
  }

  const bgStyle = {
    background: '#FDFBF7',
    backgroundImage: 'radial-gradient(rgba(11,37,69,0.04) 1px, transparent 1px)',
    backgroundSize: '28px 28px',
  }

  const glassCard = {
    background: 'rgba(255,255,255,0.80)',
    backdropFilter: 'blur(28px) saturate(160%)',
    WebkitBackdropFilter: 'blur(28px) saturate(160%)',
    border: '1px solid rgba(255,255,255,0.95)',
    boxShadow: '0 8px 32px rgba(0,0,0,0.08), 0 1px 4px rgba(0,0,0,0.04), inset 0 1px 0 rgba(255,255,255,1)',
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
            <p className="text-sm font-semibold text-[#0B2545]">Loading report…</p>
          </div>
        </div>
      </div>
    )
  }

  if (error || !report) {
    return (
      <div style={bgStyle} className="min-h-screen">
        <CitizenNavbar />
        <div className="max-w-2xl mx-auto px-4 py-8">
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm font-medium mb-5" style={{ background: 'rgba(220,38,38,0.08)', color: '#DC2626', border: '1px solid rgba(220,38,38,0.15)' }}>
            <AlertTriangle size={14} />{error || 'Report not found'}
          </div>
          <button onClick={() => navigate('/citizen/reports')} className="flex items-center gap-2 text-sm font-semibold text-[#E65100] hover:text-[#FF7A00] transition-colors">
            <ArrowLeft size={14} />Back to My Reports
          </button>
        </div>
      </div>
    )
  }

  const isOwner = user && report.citizen && (report.citizen._id === user.id || report.citizen === user.id)
  const isResolved = report.status === 'resolved'
  const isDisputed = report.status === 'disputed'
  const alreadyRated = report.rating?.score
  const deptColor = getDeptColor(report.department?.name || report.category?.department?.name)
  const statusStep = STATUS_STEP[report.status] || STATUS_STEP.reported
  const progressDone = statusStep.done

  return (
    <div style={bgStyle} className="min-h-screen">
      <CitizenNavbar />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-5">

        {/* Back nav */}
        <motion.button
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 24 }}
          onClick={() => navigate('/citizen/reports')}
          className="flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-[#E65100] transition-colors"
        >
          <ArrowLeft size={14} />My Reports
        </motion.button>

        {/* ── Header card ── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 240, damping: 24 }}
          className="rounded-3xl overflow-hidden"
          style={glassCard}
        >
          {/* Top accent bar */}
          <div className="h-1 w-full" style={{ background: `linear-gradient(90deg, ${deptColor.dot} 0%, ${deptColor.dot}80 100%)` }} />

          <div className="p-6">
            {/* Title row */}
            <div className="flex flex-wrap justify-between items-start gap-3 mb-5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="font-mono text-xs font-bold text-gray-400">{report.ticketId}</span>
                  {report.municipality?.name && (
                    <span className="flex items-center gap-1 text-[9px] font-medium px-2 py-0.5 rounded-full" style={{ background: 'rgba(11,37,69,0.06)', color: '#0B2545', border: '1px solid rgba(11,37,69,0.12)' }}>
                      <MapPin size={8} />{report.municipality.name}, {report.municipality.state || 'Punjab'}
                    </span>
                  )}
                </div>
                <h1 className="font-display text-xl font-bold text-[#0B2545]">{report.category?.name || 'Issue'}</h1>
                {(report.department?.name || report.category?.department?.name) && (
                  <p className="text-xs font-semibold mt-0.5" style={{ color: deptColor.text }}>{report.department?.name || report.category?.department?.name}</p>
                )}

                {/* Forwarded badge */}
                {report.handledBy?.isExternal && (
                  <div className="mt-2 inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium" style={{ background: 'rgba(37,99,235,0.08)', color: '#1D4ED8', border: '1px solid rgba(37,99,235,0.15)' }}>
                    <Building2 size={11} />Forwarded to {report.handledBy.name}
                    {report.forwardedAt && ` on ${new Date(report.forwardedAt).toLocaleDateString()}`}
                    {report.agencyReference && <span className="font-bold">· Ref: {report.agencyReference}</span>}
                  </div>
                )}

                {report.departmentUnresolved && (
                  <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium" style={{ background: 'rgba(245,158,11,0.08)', color: '#B45309', border: '1px solid rgba(245,158,11,0.2)' }}>
                    <Clock size={11} />Awaiting department assignment
                  </div>
                )}

                {report.moderation?.state === 'flagged' && (
                  <div className="mt-2 px-3 py-2 rounded-xl text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
                    {report.moderation.notice || 'Your report has been received and will be reviewed before it appears publicly.'}
                  </div>
                )}
                {report.moderation?.state === 'rejected' && (
                  <div className="mt-2 px-3 py-2 rounded-xl text-xs font-medium bg-red-50 text-red-700 border border-red-200">
                    {report.moderation.notice || 'This report was not approved for public listing.'}
                  </div>
                )}
              </div>
              <div className="flex flex-col items-end gap-2 flex-shrink-0">
                <StatusBadge status={report.status} size="lg" />
                {report.isEscalated && (
                  <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-1 rounded-full" style={{ background: 'rgba(220,38,38,0.1)', color: '#DC2626', border: '1px solid rgba(220,38,38,0.2)' }}>
                    🚨 Escalated
                  </span>
                )}
              </div>
            </div>

            {/* Resolved stamp */}
            {isResolved && (
              <div className="mb-5">
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl" style={{ background: 'linear-gradient(135deg, rgba(0,135,90,0.1) 0%, rgba(0,135,90,0.06) 100%)', border: '1.5px solid rgba(0,135,90,0.25)' }}>
                  <CheckCircle size={15} className="text-[#00875A]" />
                  <span className="text-sm font-bold text-[#00875A]">✦ ਨਿਵਾਰਣ · Issue Resolved</span>
                </div>
              </div>
            )}

            {/* Status progress stepper */}
            <div className="mb-5 py-4 px-4 rounded-2xl" style={{ background: 'rgba(248,246,243,0.8)', border: '1px solid rgba(0,0,0,0.07)' }}>
              <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400 mb-3">Resolution Progress</p>
              <div className="flex items-center gap-0">
                {PROGRESS_STEPS.map((step, i) => {
                  const done = progressDone > i + 1
                  const active = progressDone === i + 1
                  return (
                    <div key={step} className="flex items-center flex-1">
                      <div className="flex flex-col items-center">
                        <div
                          className="w-6 h-6 rounded-full flex items-center justify-center transition-all duration-300"
                          style={{
                            background: done ? '#00875A' : active ? statusStep.color : 'rgba(0,0,0,0.08)',
                            boxShadow: active ? `0 0 0 3px ${statusStep.color}20` : 'none',
                          }}
                        >
                          {done
                            ? <CheckCircle size={12} className="text-white" />
                            : active
                              ? <div className="w-2 h-2 rounded-full bg-white" />
                              : <div className="w-2 h-2 rounded-full bg-white/40" />
                          }
                        </div>
                        <span className={`text-[8px] mt-1 font-semibold text-center leading-tight ${done ? 'text-[#00875A]' : active ? 'text-[#0B2545]' : 'text-gray-300'}`}>{step}</span>
                      </div>
                      {i < PROGRESS_STEPS.length - 1 && (
                        <div className="flex-1 h-[2px] mx-1 rounded-full" style={{ background: progressDone > i + 1 ? '#00875A' : 'rgba(0,0,0,0.08)' }} />
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Report photo */}
            {report.photoUrl && (
              <div className="mb-5">
                <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400 mb-2">Evidence Photo</p>
                <img src={report.photoUrl} alt="Report" className="w-full rounded-2xl object-cover max-h-64 border border-black/06" />
              </div>
            )}

            {/* Before/After if resolved with resolution photo */}
            {report.resolutionPhotoUrl && report.photoUrl ? (
              <div className="mb-5">
                <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400 mb-2">Before / After Evidence</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <img src={report.photoUrl} alt="Before" className="w-full h-36 object-cover rounded-xl border border-black/06" />
                    <p className="text-[9px] text-center text-gray-400 mt-1 font-semibold uppercase tracking-widest">Before</p>
                  </div>
                  <div>
                    <img src={report.resolutionPhotoUrl} alt="After" className="w-full h-36 object-cover rounded-xl" style={{ border: '1.5px solid rgba(0,135,90,0.3)' }} />
                    <p className="text-[9px] text-center text-[#00875A] mt-1 font-semibold uppercase tracking-widest">After ✓</p>
                  </div>
                </div>
              </div>
            ) : report.resolutionPhotoUrl ? (
              <div className="mb-5">
                <p className="text-[9px] font-bold uppercase tracking-widest text-[#00875A] mb-2">✦ Resolution Proof</p>
                <img src={report.resolutionPhotoUrl} alt="Resolution" className="w-full rounded-2xl object-cover max-h-56" style={{ border: '1.5px solid rgba(0,135,90,0.3)' }} />
              </div>
            ) : null}

            {/* Resolution note */}
            {report.resolutionNote && (
              <div className="mb-5 p-4 rounded-2xl" style={{ background: 'rgba(0,135,90,0.06)', border: '1px solid rgba(0,135,90,0.15)' }}>
                <p className="text-[9px] font-bold uppercase tracking-widest text-[#00875A] mb-1.5">Staff Note</p>
                <p className="text-sm text-gray-700 leading-relaxed">{report.resolutionNote}</p>
              </div>
            )}

            {/* Description */}
            <div className="mb-5">
              <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400 mb-2">Description</p>
              <p className="text-gray-700 text-sm leading-relaxed">{report.description}</p>
            </div>

            {/* Location map */}
            <div className="mb-5">
              <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400 mb-2">📍 Location</p>
              <div className="h-48 rounded-2xl overflow-hidden" style={{ border: '1px solid rgba(0,0,0,0.08)' }}>
                <MapContainer center={[report.location.lat, report.location.lng]} zoom={15} style={{ height: '100%', width: '100%' }}>
                  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                  <Marker position={[report.location.lat, report.location.lng]} />
                </MapContainer>
              </div>
              <p className="text-[10px] text-gray-400 mt-1 font-mono">{report.location.lat.toFixed(6)}, {report.location.lng.toFixed(6)}</p>
            </div>

            {/* Meta stats */}
            <div className="grid grid-cols-4 gap-3 pt-4 border-t border-black/06 text-center mb-4">
              {[
                { label: 'Filed', value: new Date(report.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' }), icon: Calendar },
                { label: 'Reports', value: report.reportCount, icon: Users },
                { label: 'Priority', value: report.priorityScore, icon: AlertTriangle },
                { label: 'Upvotes', value: report.upvotes?.length || 0, icon: ThumbsUp },
              ].map(({ label, value, icon: Icon }) => (
                <div key={label} className="p-2.5 rounded-xl" style={{ background: 'rgba(248,246,243,0.8)', border: '1px solid rgba(0,0,0,0.06)' }}>
                  <Icon size={12} className="mx-auto mb-1 text-gray-400" />
                  <p className="font-display font-bold text-[#0B2545] text-sm">{value}</p>
                  <p className="text-[9px] text-gray-400 uppercase tracking-wider">{label}</p>
                </div>
              ))}
            </div>

            {/* Action buttons (Upvote & Message Office) */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={handleUpvote}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all hover:scale-105 active:scale-95"
                style={{ background: 'rgba(230,81,0,0.08)', color: '#E65100', border: '1px solid rgba(230,81,0,0.2)' }}
              >
                <ThumbsUp size={14} />Upvote ({report.upvotes?.length || 0})
              </button>

              {isOwner && (
                <button
                  onClick={() => navigate(`/messages?reportId=${report._id}`)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all hover:scale-105 active:scale-95 bg-[#0B2545]/5 text-[#0B2545] border border-[#0B2545]/15 hover:bg-[#0B2545]/10"
                >
                  <MessageSquare size={14} />
                  <span>Message City Office</span>
                </button>
              )}
            </div>
          </div>
        </motion.div>

        {/* ── Existing rating ── */}
        {alreadyRated && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 240, damping: 24 }} className="rounded-2xl p-5" style={glassCard}>
            <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400 mb-3">Your Rating</p>
            <div className="flex items-center gap-2">
              {[1,2,3,4,5].map(s => (
                <span key={s} className={`text-2xl ${s <= report.rating.score ? 'text-amber-400' : 'text-gray-200'}`}>★</span>
              ))}
              <span className="text-gray-500 text-sm ml-1">({report.rating.score}/5)</span>
            </div>
            {report.rating.feedback && <p className="text-gray-600 mt-2 text-sm italic">"{report.rating.feedback}"</p>}
          </motion.div>
        )}

        {/* ── Resolved actions (Rate + Dispute) ── */}
        {isOwner && isResolved && !alreadyRated && !isDisputed && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 240, damping: 24 }} className="rounded-3xl p-6 space-y-6" style={glassCard}>
            {/* Rate */}
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Star size={15} className="text-amber-400" />
                <p className="text-sm font-bold text-[#0B2545]">Rate the Resolution</p>
              </div>
              <p className="text-xs text-gray-500 mb-4">ਹੱਲ ਦੀ ਦਰਜਾਬੰਦੀ ਕਰੋ · How satisfied are you with how this issue was handled?</p>
              <form onSubmit={handleRating} className="space-y-4">
                <StarPicker value={ratingScore} onChange={setRatingScore} />
                <textarea
                  value={ratingFeedback}
                  onChange={e => setRatingFeedback(e.target.value)}
                  placeholder="Optional feedback… (ਵਿਕਲਪਿਕ ਟਿੱਪਣੀ)"
                  rows={2}
                  className="w-full px-4 py-3 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#E65100]/30"
                  style={{ background: 'rgba(248,246,243,0.8)', border: '1px solid rgba(0,0,0,0.09)', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.04)' }}
                />
                {ratingError && <p className="text-red-500 text-xs flex items-center gap-1"><AlertTriangle size={11} />{ratingError}</p>}
                {ratingSuccess && <p className="text-[#00875A] text-xs font-semibold flex items-center gap-1"><CheckCircle size={11} />✦ {ratingSuccess}</p>}
                <button type="submit" disabled={ratingSubmitting} className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white flex items-center gap-2 transition-all hover:scale-105 active:scale-95 disabled:opacity-60" style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)', boxShadow: '0 4px 14px rgba(230,81,0,0.28)' }}>
                  {ratingSubmitting ? <><Loader2 size={14} className="animate-spin" />Submitting…</> : <><Star size={14} />Submit Rating</>}
                </button>
              </form>
            </div>

            <hr className="border-black/06" />

            {/* Dispute */}
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Flag size={14} className="text-[#E65100]" />
                <p className="text-sm font-bold text-[#0B2545]">Not Satisfied?</p>
              </div>
              <p className="text-xs text-gray-500 mb-3">If the issue hasn't actually been resolved, you can dispute this for admin review.</p>
              {!showDisputeForm ? (
                <button onClick={() => setShowDisputeForm(true)} className="text-sm font-semibold text-[#E65100] hover:text-[#FF7A00] flex items-center gap-1 transition-colors">
                  Dispute this resolution →
                </button>
              ) : (
                <form onSubmit={handleDispute} className="space-y-3">
                  <textarea
                    value={disputeReason}
                    onChange={e => setDisputeReason(e.target.value)}
                    placeholder="Explain why you're disputing this resolution… (ਕਾਰਨ ਦੱਸੋ)"
                    rows={3}
                    required
                    className="w-full px-4 py-3 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#E65100]/30"
                    style={{ background: 'rgba(248,246,243,0.8)', border: '1.5px solid rgba(230,81,0,0.3)', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.04)' }}
                  />
                  {disputeError && <p className="text-red-500 text-xs flex items-center gap-1"><AlertTriangle size={11} />{disputeError}</p>}
                  <div className="flex gap-3">
                    <button type="submit" disabled={disputeSubmitting} className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white flex items-center gap-2 disabled:opacity-60" style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)' }}>
                      {disputeSubmitting ? <><Loader2 size={14} className="animate-spin" />…</> : <><Flag size={13} />Submit Dispute</>}
                    </button>
                    <button type="button" onClick={() => { setShowDisputeForm(false); setDisputeError('') }} className="text-sm text-gray-500 hover:text-gray-700 transition">Cancel</button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        )}

        {/* ── Disputed banner ── */}
        {isDisputed && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl p-5 relative overflow-hidden" style={{ background: 'rgba(255,251,235,0.9)', border: '1.5px solid rgba(245,158,11,0.3)', boxShadow: '0 8px 24px rgba(245,158,11,0.1)' }}>
            <div className="absolute -top-4 -right-4 w-24 h-24 rounded-full opacity-15 pointer-events-none" style={{ background: 'radial-gradient(circle, #F59E0B 0%, transparent 70%)' }} />
            <div className="flex items-start gap-2.5 mb-2">
              <AlertTriangle size={16} className="text-amber-500 mt-0.5 flex-shrink-0" />
              <h2 className="font-display font-bold text-amber-900">Under Review by Municipal Admin</h2>
            </div>
            <p className="text-amber-800 text-sm mb-3">You disputed this resolution. The admin team will review and take appropriate action.</p>
            {report.disputeReason && (
              <div className="p-3 rounded-xl" style={{ background: 'rgba(255,255,255,0.7)', border: '1px solid rgba(245,158,11,0.15)' }}>
                <p className="text-[9px] text-gray-400 uppercase tracking-wider mb-1">Your reason</p>
                <p className="text-sm text-gray-700">{report.disputeReason}</p>
              </div>
            )}
          </motion.div>
        )}

        {/* ── Comments ── */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 240, damping: 24, delay: 0.1 }} className="rounded-3xl p-6" style={glassCard}>
          <div className="flex items-center gap-2 mb-5">
            <MessageSquare size={16} className="text-[#0B2545]" />
            <h2 className="font-display font-bold text-[#0B2545]">Comments ({report.comments?.length || 0})</h2>
          </div>

          <div className="space-y-4 mb-5">
            {(!report.comments || report.comments.length === 0) ? (
              <p className="text-xs text-gray-400 italic">No comments yet. Be the first to comment.</p>
            ) : (
              report.comments.map((comment, idx) => (
                <div key={comment._id || idx} className="flex gap-3">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs flex-shrink-0"
                    style={{ background: comment.authorRole === 'staff' ? 'linear-gradient(135deg, #1D4ED8 0%, #3B82F6 100%)' : comment.authorRole === 'admin' ? 'linear-gradient(135deg, #6D28D9 0%, #8B5CF6 100%)' : 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)' }}
                  >
                    {comment.author?.name?.[0]?.toUpperCase() || '?'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                      <span className="font-semibold text-xs text-[#0B2545]">{comment.author?.name || 'Unknown'}</span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wide" style={roleBadgeStyle(comment.authorRole)}>{roleLabel(comment.authorRole)}</span>
                      <span className="text-[10px] text-gray-400">{new Date(comment.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <p className="text-sm text-gray-700 leading-relaxed px-3.5 py-2.5 rounded-xl" style={{ background: 'rgba(248,246,243,0.8)', border: '1px solid rgba(0,0,0,0.07)' }}>
                      {comment.text}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Add comment */}
          <form onSubmit={handleAddComment} className="flex gap-2.5">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-xs flex-shrink-0"
              style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)' }}
            >
              {user?.name?.[0]?.toUpperCase() || '?'}
            </div>
            <div className="flex-1 flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={e => setCommentText(e.target.value)}
                placeholder="Add a comment… (ਟਿੱਪਣੀ ਕਰੋ)"
                className="flex-1 px-4 py-2.5 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#E65100]/30"
                style={{ background: 'rgba(248,246,243,0.8)', border: '1px solid rgba(0,0,0,0.09)' }}
              />
              <button type="submit" disabled={commentSubmitting || !commentText.trim()}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold text-white flex items-center gap-1.5 transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
                style={{ background: 'linear-gradient(135deg, #E65100 0%, #FF7A00 100%)' }}>
                {commentSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              </button>
            </div>
          </form>
          {commentError && <p className="text-red-500 text-xs mt-2 flex items-center gap-1"><AlertTriangle size={11} />{commentError}</p>}
        </motion.div>

      </main>
    </div>
  )
}

export default ReportDetail
