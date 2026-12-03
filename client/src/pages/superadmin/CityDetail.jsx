import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Building2, Users, FileText, ShieldAlert, ArrowLeft,
  UserPlus, Mail, Phone, ShieldCheck, CheckCircle2, Clock,
  AlertTriangle, KeyRound, Award, Edit3, X, Check,
  Activity, Sparkles, MapPin, ExternalLink, RefreshCw
} from 'lucide-react'
import api from '../../utils/api'
import SuperAdminLayout from './SuperAdminLayout'
import UserAvatar from '../../components/UserAvatar'

const TYPE_LABELS = {
  corporation: 'Municipal Corporation (M.Corp)',
  council: 'Municipal Council (M.Council)',
  nagar_panchayat: 'Nagar Panchayat (Town Board)',
}

export default function CityDetail() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [muni, setMuni] = useState(null)
  const [admins, setAdmins] = useState([])
  const [cityStats, setCityStats] = useState({ staff: 0, citizens: 0, reports: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Search within admins
  const [adminSearch, setAdminSearch] = useState('')

  // Invite Admin State
  const [showInviteModal, setShowInviteModal] = useState(false)
  const [inviteForm, setInviteForm] = useState({ name: '', email: '', designation: '' })
  const [inviteLoading, setInviteLoading] = useState(false)
  const [inviteError, setInviteError] = useState('')
  const [inviteSuccess, setInviteSuccess] = useState('')

  // Edit Admin State
  const [editingAdmin, setEditingAdmin] = useState(null)
  const [editForm, setEditForm] = useState({ name: '', phone: '', designation: '' })
  const [editLoading, setEditLoading] = useState(false)
  const [editError, setEditError] = useState('')

  // Deactivate Admin State (with required reason)
  const [deactivatingAdmin, setDeactivatingAdmin] = useState(null)
  const [deactivateReason, setDeactivateReason] = useState('')
  const [deactivateLoading, setDeactivateLoading] = useState(false)
  const [deactivateError, setDeactivateError] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [muniRes, adminsRes, overviewRes] = await Promise.all([
        api.get(`/api/superadmin/municipalities/${id}`),
        api.get(`/api/superadmin/municipalities/${id}/admins`),
        api.get('/api/superadmin/overview'),
      ])
      setMuni(muniRes.data.data)
      setAdmins(adminsRes.data.data || [])

      const cityData = overviewRes.data.perCity?.find((c) => c.id === id)
      if (cityData) {
        setCityStats({
          staff: cityData.staff || 0,
          citizens: cityData.citizens || 0,
          reports: cityData.reportsTotal || 0,
        })
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to retrieve municipal dossier')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleInvite = async (e) => {
    e.preventDefault()
    setInviteLoading(true)
    setInviteError('')
    setInviteSuccess('')
    try {
      const res = await api.post(`/api/superadmin/municipalities/${id}/admins`, inviteForm)
      setInviteSuccess(res.data.message || 'Administrator commission letter issued.')
      setInviteForm({ name: '', email: '', designation: '' })
      loadData()
    } catch (err) {
      setInviteError(err.response?.data?.message || 'Failed to commission administrator')
    } finally {
      setInviteLoading(false)
    }
  }

  const handleEditSubmit = async (e) => {
    e.preventDefault()
    setEditLoading(true)
    setEditError('')
    try {
      await api.patch(`/api/superadmin/admins/${editingAdmin._id}`, editForm)
      setEditingAdmin(null)
      loadData()
    } catch (err) {
      setEditError(err.response?.data?.message || 'Failed to update credentials')
    } finally {
      setEditLoading(false)
    }
  }

  const handleMakePrimary = async (adminId) => {
    if (!window.confirm('Designate this officer as the Primary Municipal Administrator? All statutory notices will route to them by default.')) return
    try {
      await api.post(`/api/superadmin/admins/${adminId}/make-primary`)
      loadData()
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to assign primary administrative mandate')
    }
  }

  const handleReactivate = async (adminId) => {
    if (!window.confirm('Reinstate this administrator credentials and restore portal access?')) return
    try {
      await api.post(`/api/superadmin/admins/${adminId}/reactivate`)
      loadData()
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to reactivate administrator')
    }
  }

  const handleResendInvite = async (adminId) => {
    if (!window.confirm('Dispatch fresh cryptographic activation credentials to this officer?')) return
    try {
      const res = await api.post(`/api/superadmin/municipalities/${id}/admins/${adminId}/reset-password`)
      alert(res.data.message || 'Activation credentials dispatched.')
      loadData()
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to dispatch activation credentials')
    }
  }

  const handleDeactivateAdmin = async (e) => {
    e.preventDefault()
    if (!deactivateReason.trim()) {
      setDeactivateError('Statutory deactivation reason is mandatory')
      return
    }
    setDeactivateLoading(true)
    setDeactivateError('')
    try {
      await api.delete(`/api/superadmin/municipalities/${id}/admins/${deactivatingAdmin._id}`, {
        data: { reason: deactivateReason.trim() },
      })
      setDeactivatingAdmin(null)
      setDeactivateReason('')
      loadData()
    } catch (err) {
      setDeactivateError(err.response?.data?.message || 'Deactivation order execution failed')
    } finally {
      setDeactivateLoading(false)
    }
  }

  const activeAdminsCount = admins.filter((a) => a.isActive).length
  const verifiedAdminsCount = admins.filter((a) => a.isActive && a.isVerified).length

  const checklistItems = [
    {
      title: 'Accredited Administrator Appointed',
      desc: 'At least one active city admin authorized with active mandate',
      passed: activeAdminsCount > 0,
      metric: `${activeAdminsCount} active admin(s)`,
    },
    {
      title: 'Civic Operational Departments Configured',
      desc: 'Standard administrative departments established for ticket routing',
      passed: true,
      metric: 'Standard 10 Depts Online',
    },
    {
      title: 'Field & Nodal Staff Provisioned',
      desc: 'Municipal ground force and desk supervisors provisioned',
      passed: cityStats.staff > 0,
      metric: `${cityStats.staff} staff enrolled`,
    },
    {
      title: 'Citizen Grievance Ingestion Live',
      desc: 'Active intake channel logging citizen municipal tickets',
      passed: cityStats.reports > 0,
      metric: `${cityStats.reports} cases logged`,
    },
  ]
  const completedChecklist = checklistItems.filter((i) => i.passed).length

  const filteredAdmins = admins.filter((a) => {
    if (!adminSearch) return true
    const term = adminSearch.toLowerCase()
    return (
      a.name?.toLowerCase().includes(term) ||
      a.email?.toLowerCase().includes(term) ||
      a.designation?.toLowerCase().includes(term)
    )
  })

  return (
    <SuperAdminLayout title={muni ? `${muni.name} — ULB Dossier` : 'Municipal Dossier'}>
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            to="/superadmin/municipalities"
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#1C3557] hover:text-[#B8860B] transition-colors group"
          >
            <div className="p-1 rounded-md bg-white border border-slate-200 group-hover:border-[#B8860B]/40 shadow-xs">
              <ArrowLeft className="w-3.5 h-3.5" />
            </div>
            <span>Return to Urban Local Bodies Directory</span>
          </Link>

          <button
            onClick={loadData}
            disabled={loading}
            className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-slate-900 shadow-xs text-xs font-medium inline-flex items-center gap-1.5"
            title="Refresh Dossier"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh Data</span>
          </button>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 flex-shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="p-20 text-center flex flex-col items-center justify-center gap-3 text-slate-400">
            <RefreshCw className="w-8 h-8 animate-spin text-[#1C3557]" />
            <p className="text-sm font-medium">Assembling Urban Local Body Dossier & Registry…</p>
          </div>
        ) : !muni ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400">
            Urban Local Body record not found.
          </div>
        ) : (
          <>
            {/* Executive Municipality Banner */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#0B132B] p-7 text-white shadow-xl border border-amber-500/20">
              <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-gradient-to-l from-[#B8860B]/10 to-transparent pointer-events-none" />
              <div className="absolute -right-8 -bottom-8 w-48 h-48 rounded-full bg-[#3B82F6]/15 blur-2xl pointer-events-none" />

              <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5 mb-3">
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-amber-500/30 text-[#FCD34D] text-xs font-semibold uppercase tracking-wider">
                      <Building2 className="w-3.5 h-3.5" />
                      {TYPE_LABELS[muni.type] || muni.type}
                    </span>

                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                      muni.isActive ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    }`}>
                      <span className={`w-2 h-2 rounded-full ${muni.isActive ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                      {muni.isActive ? 'Tenant Active' : 'Tenant Suspended'}
                    </span>

                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                      muni.isLive ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}>
                      <Activity className="w-3.5 h-3.5" />
                      {muni.isLive ? 'Federation Live' : 'Pending Activation'}
                    </span>
                  </div>

                  <div className="flex items-baseline gap-3">
                    <h1 className="text-3xl lg:text-4xl font-bold font-display tracking-tight text-white">
                      {muni.name}
                    </h1>
                    {muni.nameLocal && (
                      <span className="text-lg lg:text-xl font-medium text-slate-300 font-serif">
                        ({muni.nameLocal})
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300 mt-2 font-medium">
                    <div className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#B8860B]" />
                      <span>{muni.state || 'Territory of India'}</span>
                    </div>
                    <span>•</span>
                    <div>
                      LGD Code: <span className="font-mono text-white font-bold">{muni.lgdCode || 'N/A'}</span>
                    </div>
                    {muni.center?.coordinates && (
                      <>
                        <span>•</span>
                        <div className="font-mono text-slate-400">
                          GPS: {muni.center.coordinates[1]?.toFixed(4)}°N, {muni.center.coordinates[0]?.toFixed(4)}°E
                        </div>
                      </>
                    )}
                  </div>

                  {!muni.isLive && muni.reasons && muni.reasons.length > 0 && (
                    <div className="mt-3 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-300 flex-shrink-0" />
                      <span><strong>Pending Pre-requisites:</strong> {muni.reasons.map((r) => r.replace(/_/g, ' ')).join(', ')}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-3 self-start lg:self-center">
                  <button
                    onClick={() => {
                      setInviteError('')
                      setInviteSuccess('')
                      setShowInviteModal(true)
                    }}
                    disabled={!muni.isActive}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#B8860B] hover:bg-[#996F09] text-white text-xs font-bold shadow-md hover:shadow-lg transition-all disabled:opacity-50"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Appoint Administrator</span>
                  </button>
                </div>
              </div>
            </div>

            {/* 4 Sovereign Metric Tiles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Live Operating Status</span>
                  <div className={`p-2 rounded-xl ${muni.isLive ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                    <Activity className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className={`text-xl font-bold font-display ${muni.isLive ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {muni.isLive ? 'Operational' : 'Onboarding'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  {muni.isLive ? 'Serving citizen grievances online' : 'Awaiting 3-step commissioning'}
                </p>
              </div>

              <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Accredited Admins</span>
                  <div className="p-2 rounded-xl bg-[#1C3557]/10 text-[#1C3557]">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-2xl font-bold font-mono text-slate-900">{admins.length}</span>
                  <span className="text-xs font-medium text-emerald-600">({activeAdminsCount} active)</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  {verifiedAdminsCount} password verified
                </p>
              </div>

              <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Municipal Field Force</span>
                  <div className="p-2 rounded-xl bg-sky-50 text-sky-600">
                    <Users className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-2xl font-bold font-mono text-slate-900">{cityStats.staff}</span>
                  <span className="text-xs text-slate-500 font-medium">officers</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Across 10 standard departments
                </p>
              </div>

              <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Public Grievance Inflow</span>
                  <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                    <FileText className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-2xl font-bold font-mono text-slate-900">{cityStats.reports}</span>
                  <span className="text-xs text-slate-500 font-medium">cases</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Registered from {cityStats.citizens} verified citizens
                </p>
              </div>
            </div>

            {/* Bring City Live: 3-Step Commissioning Protocol */}
            <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-slate-200/90 p-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#B8860B]" />
                    <h2 className="font-display font-bold text-slate-900 text-lg">
                      Sovereign Commissioning Protocol (3 Steps)
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Tenant achieves official live federation standing once all 3 statutory milestones are fulfilled.
                  </p>
                </div>

                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                  muni.isLive
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}>
                  <span className={`w-2 h-2 rounded-full ${muni.isLive ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                  {muni.isLive ? 'Federation Live Verified' : 'Commissioning Incomplete'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Step 1 */}
                <div className={`p-4 rounded-xl border transition-all ${
                  muni.isActive
                    ? 'bg-emerald-50/40 border-emerald-200 shadow-xs'
                    : 'bg-slate-50/60 border-slate-200'
                }`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Milestone 01</span>
                    {muni.isActive ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Clock className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                  <h3 className="font-display font-semibold text-sm text-slate-900">Municipal Entity Activated</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Urban Local Body record enabled and verified in the national gazette register.
                  </p>
                  <div className="mt-3">
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md inline-block ${
                      muni.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}>
                      {muni.isActive ? 'Status: Active' : 'Status: Deactivated'}
                    </span>
                  </div>
                </div>

                {/* Step 2 */}
                <div className={`p-4 rounded-xl border transition-all ${
                  activeAdminsCount > 0
                    ? 'bg-emerald-50/40 border-emerald-200 shadow-xs'
                    : 'bg-slate-50/60 border-slate-200'
                }`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Milestone 02</span>
                    {activeAdminsCount > 0 ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Clock className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                  <h3 className="font-display font-semibold text-sm text-slate-900">Administrator Appointed</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    At least one active municipal commissioner or nodal officer designated.
                  </p>
                  <div className="mt-3">
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md inline-block ${
                      activeAdminsCount > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {activeAdminsCount > 0 ? `${activeAdminsCount} Administrator(s) Appointed` : 'Pending Appointment'}
                    </span>
                  </div>
                </div>

                {/* Step 3 */}
                <div className={`p-4 rounded-xl border transition-all ${
                  verifiedAdminsCount > 0
                    ? 'bg-emerald-50/40 border-emerald-200 shadow-xs'
                    : 'bg-slate-50/60 border-slate-200'
                }`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Milestone 03</span>
                    {verifiedAdminsCount > 0 ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Clock className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                  <h3 className="font-display font-semibold text-sm text-slate-900">Cryptographic Auth Established</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Administrator has verified their official token and configured access credentials.
                  </p>
                  <div className="mt-3">
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md inline-block ${
                      verifiedAdminsCount > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {verifiedAdminsCount > 0 ? `${verifiedAdminsCount} Verified Active` : 'Awaiting Setup'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Operational Readiness Checklist Card */}
            <div className="bg-white/90 backdrop-blur-md rounded-2xl border border-slate-200/90 p-6 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
                <div>
                  <h2 className="font-display font-bold text-slate-900 text-lg">
                    Statutory Readiness Checklist
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Live system compliance metrics evaluated continuously across the tenant lifecycle.
                  </p>
                </div>
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700">
                  <span className="w-2 h-2 rounded-full bg-[#1C3557]" />
                  <span>{completedChecklist} / 4 Requisite Checks Passed</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {checklistItems.map((item, idx) => (
                  <div
                    key={idx}
                    className={`p-4 rounded-xl border flex items-start gap-3.5 transition-colors ${
                      item.passed
                        ? 'bg-emerald-50/30 border-emerald-200/80'
                        : 'bg-slate-50/70 border-slate-200/80'
                    }`}
                  >
                    <div className="mt-0.5 flex-shrink-0">
                      {item.passed ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <Clock className="w-5 h-5 text-amber-600" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className={`text-xs font-bold ${item.passed ? 'text-slate-900' : 'text-slate-700'}`}>
                          {item.title}
                        </h4>
                        <span className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md ${
                          item.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                        }`}>
                          {item.metric}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Accredited Administrators Registry Table */}
            <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="font-display font-bold text-slate-900 text-lg flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#1C3557]" />
                    Accredited City Administrators
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Authorized statutory officers holding administrative governance mandates for {muni.name}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="text"
                    value={adminSearch}
                    onChange={(e) => setAdminSearch(e.target.value)}
                    placeholder="Search administrators…"
                    className="px-3.5 py-2 text-xs rounded-xl border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1C3557]/20 focus:border-[#1C3557] w-48 sm:w-60 shadow-xs"
                  />
                  <button
                    onClick={() => {
                      setInviteError('')
                      setInviteSuccess('')
                      setShowInviteModal(true)
                    }}
                    disabled={!muni.isActive}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1C3557] hover:bg-[#162A45] text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-50 flex-shrink-0"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Invite Admin</span>
                  </button>
                </div>
              </div>

{filteredAdmins.length === 0 ? (
                <div className="p-16 text-center text-slate-400">
                  <Users className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                  <p className="text-sm font-medium text-slate-700">No Administrators Found</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {adminSearch ? 'Try clearing your search term.' : 'Click "Appoint Administrator" above to onboard the initial nodal officer.'}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                        <th className="px-5 py-3.5">Administrator</th>
                        <th className="px-5 py-3.5">Designation / Role</th>
                        <th className="px-5 py-3.5">Statutory Rank</th>
                        <th className="px-5 py-3.5">Account Status</th>
                        <th className="px-5 py-3.5 text-right">Administrative Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredAdmins.map((admin) => (
                        <tr key={admin._id} className="hover:bg-slate-50/60 transition-colors">
                          {/* Name & Contact */}
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <UserAvatar
                                src={admin.profilePhoto}
                                name={admin.name}
                                size={32}
                                className="flex-shrink-0"
                              />
                              <div>
                                <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                                  <span>{admin.name}</span>
                                </div>
                                <div className="text-[11px] text-slate-500 font-mono flex items-center gap-2 mt-0.5">
                                  <span>{admin.email}</span>
                                  {admin.phone && (
                                    <>
                                      <span>•</span>
                                      <span>{admin.phone}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Designation */}
                          <td className="px-5 py-4">
                            <span className="font-medium text-slate-700">
                              {admin.designation || <span className="text-slate-400 italic">Unassigned</span>}                            </span>
                          </td>

                          {/* Primary Rank */}
                          <td className="px-5 py-4">
                            {admin.isPrimaryAdmin ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                <Award className="w-3 h-3 text-[#B8860B]" />
                                Primary Administrator
                              </span>
                            ) : (
                              <span className="text-slate-400 font-mono text-[11px]">Associate Admin</span>
                            )}
                          </td>

                          {/* Account Status */}
                          <td className="px-5 py-4">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                                admin.isVerified
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${admin.isVerified ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                                {admin.isVerified ? 'Credential Active' : 'Pending Verification'}
                              </span>

                              {!admin.isActive && (
                                <span
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-800 border border-rose-200"
                                  title={admin.deactivationReason || 'Suspended'}
                                >
                                  Suspended
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Actions */}
                          <td className="px-5 py-4 text-right">
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              <button
                                onClick={() => {
                                  setEditingAdmin(admin)
                                  setEditForm({
                                    name: admin.name,
                                    phone: admin.phone || '',
                                    designation: admin.designation || '',
                                  })
                                }}
                                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium text-[11px] transition-colors shadow-2xs inline-flex items-center gap-1"
                              >
                                <Edit3 className="w-3 h-3 text-slate-500" />
                                Edit
                              </button>

                              {admin.isActive && !admin.isPrimaryAdmin && (
                                <button
                                  onClick={() => handleMakePrimary(admin._id)}
                                  className="px-2.5 py-1 rounded-lg border border-amber-200 bg-amber-50/50 hover:bg-amber-100/60 text-amber-800 font-medium text-[11px] transition-colors shadow-2xs inline-flex items-center gap-1"
                                >
                                  <Award className="w-3 h-3 text-[#B8860B]" />
                                  Make Primary
                                </button>
                              )}

                              <button
                                onClick={() => handleResendInvite(admin._id)}
                                className="px-2.5 py-1 rounded-lg border border-sky-200 bg-sky-50/50 hover:bg-sky-100/60 text-sky-800 font-medium text-[11px] transition-colors shadow-2xs inline-flex items-center gap-1"
                              >
                                <KeyRound className="w-3 h-3 text-sky-600" />
                                Resend Token
                              </button>

                              {admin.isActive ? (
                                <button
                                  onClick={() => {
                                    setDeactivatingAdmin(admin)
                                    setDeactivateReason('')
                                    setDeactivateError('')
                                  }}
                                  className="px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50/50 hover:bg-rose-100/60 text-rose-700 font-medium text-[11px] transition-colors shadow-2xs"
                                >
                                  Suspend
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleReactivate(admin._id)}
                                  className="px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50/50 hover:bg-emerald-100/60 text-emerald-700 font-medium text-[11px] transition-colors shadow-2xs inline-flex items-center gap-1"
                                >
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  Reinstate
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* ── Invite Admin Modal ── */}
      <AnimatePresence>
        {showInviteModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md overflow-hidden"
            >
              <div className="p-6 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#1C3557]/10 flex items-center justify-center text-[#1C3557]">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-slate-900 text-lg">Appoint Administrator</h3>
                    <p className="text-xs text-slate-500">Commission nodal municipal administrative officer</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowInviteModal(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-200/60 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                {inviteError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    <span>{inviteError}</span>
                  </div>
                )}
                {inviteSuccess && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                    <span>{inviteSuccess}</span>
                  </div>
                )}

                <form onSubmit={handleInvite} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5" htmlFor="ia-name">
                      Official Full Name *
                    </label>
                    <input
                      id="ia-name"
                      required
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1C3557]/20 focus:border-[#1C3557]"
                      value={inviteForm.name}
                      onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
                      placeholder="e.g. S. Rajinder Kumar"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5" htmlFor="ia-email">
                      Government / Municipal Email *
                    </label>
                    <input
                      id="ia-email"
                      type="email"
                      required
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1C3557]/20 focus:border-[#1C3557]"
                      value={inviteForm.email}
                      onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                      placeholder="e.g. commissioner@jalandhar.gov.in"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      A cryptographic 48-hour password genesis token will be transmitted to this inbox.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5" htmlFor="ia-desig">
                      Official Designation
                    </label>
                    <input
                      id="ia-desig"
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1C3557]/20 focus:border-[#1C3557]"
                      value={inviteForm.designation}
                      onChange={(e) => setInviteForm({ ...inviteForm, designation: e.target.value })}
                      placeholder="e.g. Joint Municipal Commissioner"
                    />
                  </div>

                  <div className="flex items-center gap-3 pt-3">
                    <button
                      type="button"
                      onClick={() => setShowInviteModal(false)}
                      className="flex-1 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={inviteLoading}
                      className="flex-1 py-2.5 rounded-xl bg-[#1C3557] hover:bg-[#162A45] text-white font-semibold text-xs shadow-md transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {inviteLoading ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Dispatching…</span>
                        </>
                      ) : (
                        <span>Commission Officer</span>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Edit Admin Modal ── */}
      <AnimatePresence>
        {editingAdmin && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md overflow-hidden"
            >
              <div className="p-6 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#1D6FA4]/10 flex items-center justify-center text-[#1D6FA4]">
                    <Edit3 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-slate-900 text-lg">Update Credentials</h3>
                    <p className="text-xs text-slate-500 font-mono">{editingAdmin.email}</p>
                  </div>
                </div>
                <button
                  onClick={() => setEditingAdmin(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-200/60 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                {editError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    <span>{editError}</span>
                  </div>
                )}

                <form onSubmit={handleEditSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5" htmlFor="ea-name">
                      Full Legal Name *
                    </label>
                    <input
                      id="ea-name"
                      required
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1C3557]/20 focus:border-[#1C3557]"
                      value={editForm.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5" htmlFor="ea-phone">
                      Contact Mobile (+91)
                    </label>
                    <input
                      id="ea-phone"
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1C3557]/20 focus:border-[#1C3557]"
                      value={editForm.phone}
                      onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                      placeholder="+91 98765 43210"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5" htmlFor="ea-desig">
                      Official Designation
                    </label>
                    <input
                      id="ea-desig"
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1C3557]/20 focus:border-[#1C3557]"
                      value={editForm.designation}
                      onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })}
                    />
                  </div>

                  <div className="flex items-center gap-3 pt-3">
                    <button
                      type="button"
                      onClick={() => setEditingAdmin(null)}
                      className="flex-1 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={editLoading}
                      className="flex-1 py-2.5 rounded-xl bg-[#1C3557] hover:bg-[#162A45] text-white font-semibold text-xs shadow-md transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {editLoading ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Saving…</span>
                        </>
                      ) : (
                        <span>Commit Updates</span>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Deactivate Admin Confirm Modal ── */}
      <AnimatePresence>
        {deactivatingAdmin && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md overflow-hidden"
            >
              <div className="p-6 bg-rose-50/70 border-b border-rose-100 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-rose-100 flex items-center justify-center text-rose-600 flex-shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-slate-900 text-lg">Suspend Administrator Mandate</h3>
                  <p className="text-xs text-rose-700 font-mono">{deactivatingAdmin.email}</p>
                </div>
              </div>

              <div className="p-6 space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Executing this administrative directive will immediately revoke all active JWT authentication sessions and suspend administrative authority for <strong>{deactivatingAdmin.name}</strong>.
                </p>

                {deactivateError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    <span>{deactivateError}</span>
                  </div>
                )}

                <form onSubmit={handleDeactivateAdmin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5" htmlFor="da-reason">
                      Statutory Justification / Audit Directive *
                    </label>
                    <textarea
                      id="da-reason"
                      required
                      rows={3}
                      className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-slate-200 bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                      placeholder="e.g. Relieved of charge vide Order No. 402/DLG; official transfer."
                      value={deactivateReason}
                      onChange={(e) => setDeactivateReason(e.target.value)}
                    />
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setDeactivatingAdmin(null)}
                      className="flex-1 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={deactivateLoading}
                      className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs shadow-md transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {deactivateLoading ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Revoking…</span>
                        </>
                      ) : (
                        <span>Confirm Suspension</span>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </SuperAdminLayout>
  )
}
