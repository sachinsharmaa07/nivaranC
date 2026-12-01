import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, AreaChart, Area
} from 'recharts'
import {
  Building2, Users2, MapPin, FileText, CheckCircle2,
  Clock, AlertOctagon, TrendingUp, ShieldCheck, ArrowRight,
  ArrowUpRight, RefreshCw, Sparkles, Filter, ChevronRight, Activity, Zap, Crown
} from 'lucide-react'
import api from '../../utils/api'
import SuperAdminLayout from './SuperAdminLayout'

export default function SuperAdminDashboard() {
  const navigate = useNavigate()
  const [overview, setOverview] = useState(null)
  const [recentLogs, setRecentLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  const loadData = async (silent = false) => {
    try {
      if (!silent) setLoading(true)
      else setRefreshing(true)
      setError('')

      const [overviewRes, logsRes] = await Promise.all([
        api.get('/api/superadmin/overview'),
        api.get('/api/superadmin/audit-log?limit=6'),
      ])
      setOverview(overviewRes.data)
      setRecentLogs(logsRes.data.data)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load apex state command data')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const ACTION_BADGES = {
    'municipality.create': { label: 'City Created', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    'municipality.update': { label: 'City Updated', color: 'bg-sky-50 text-sky-700 border-sky-200' },
    'municipality.deactivate': { label: 'City Deactivated', color: 'bg-rose-50 text-rose-700 border-rose-200' },
    'municipality.activate': { label: 'City Activated', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    'cityadmin.invite': { label: 'Admin Invited', color: 'bg-amber-50 text-[#B8860B] border-amber-200' },
    'cityadmin.revoke': { label: 'Admin Revoked', color: 'bg-rose-50 text-rose-600 border-rose-200' },
    'cityadmin.reset_password': { label: 'Password Reset', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
    'admin.update': { label: 'Admin Updated', color: 'bg-sky-50 text-sky-700 border-sky-200' },
    'admin.make_primary': { label: 'Primary Changed', color: 'bg-purple-50 text-purple-700 border-purple-200' },
    'admin.reactivate': { label: 'Admin Reactivated', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    'admin.deactivate': { label: 'Admin Deactivated', color: 'bg-rose-50 text-rose-700 border-rose-200' },
  }

  const totals = overview?.totals || {}
  const perCity = overview?.perCity || []

  const chartData = perCity.map((c) => ({
    name: c.name,
    reports: c.reportsTotal,
    resolved: c.reportsByStatus?.resolved || 0,
    open: (c.reportsTotal || 0) - (c.reportsByStatus?.resolved || 0),
  }))

  const overallResolutionRate = totals.totalReports > 0
    ? Math.round(((totals.totalResolved || 0) / totals.totalReports) * 100)
    : 100

  return (
    <SuperAdminLayout title="State Apex Command">
      <div className="space-y-6">

        {/* ── 1. SOVEREIGN APEX BANNER ── */}
        <div 
          className="relative overflow-hidden rounded-3xl p-6 sm:p-8 shadow-lg"
          style={{
            background: 'linear-gradient(135deg, rgba(28, 53, 87, 0.95) 0%, rgba(29, 111, 164, 0.92) 50%, rgba(184, 134, 11, 0.88) 100%)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            border: '1px solid rgba(255, 255, 255, 0.15)'
          }}
        >
          {/* Ambient Glows */}
          <div className="absolute -top-16 -right-16 w-72 h-72 bg-white/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-72 h-72 bg-white/8 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-[10.5px] font-bold tracking-widest uppercase text-white">
                <Crown size={13} className="text-[#FFD700]" />
                <span>Municipal SLA & Accountability Framework • Apex State Registry</span>
              </div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white font-display">
                State-Wide Governance Matrix
              </h1>
              <p className="text-xs sm:text-sm text-white/80 leading-relaxed font-normal">
                Apex control plane across all Urban Local Bodies (ULBs). Oversee multi-city municipal corporations, dispatch integrity, city administrative credentials, and statutory adherence.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => loadData(true)}
                disabled={loading || refreshing}
                className="p-3 rounded-2xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white border border-white/20 transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
                title="Refresh State Matrix"
              >
                <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
              </button>

              <button
                onClick={() => navigate('/superadmin/municipalities')}
                className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white text-[#1C3557] text-xs sm:text-sm font-bold shadow-lg hover:shadow-xl hover:bg-white/95 active:scale-95 transition"
              >
                <Building2 size={16} />
                <span>Onboard New City</span>
              </button>

              <button
                onClick={() => navigate('/superadmin/admins')}
                className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white text-xs sm:text-sm font-bold border border-white/20 transition hover:scale-105 active:scale-95"
              >
                <Users2 size={16} />
                <span>Manage Admins</span>
              </button>
            </div>
          </div>

          {/* Quick HUD Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/20 text-xs">
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 border border-white/15">
              <span className="text-[10px] uppercase font-bold text-white/70">Total Cities</span>
              <p className="text-xl font-black text-white mt-0.5">{totals.totalCities ?? 0}</p>
            </div>
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 border border-white/15">
              <span className="text-[10px] uppercase font-bold text-white/70">Active Municipalities</span>
              <p className="text-xl font-black text-[#FFD700] mt-0.5">{totals.activeCities ?? 0}</p>
            </div>
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 border border-white/15">
              <span className="text-[10px] uppercase font-bold text-white/70">Accredited Admins</span>
              <p className="text-xl font-black text-white mt-0.5">{totals.totalAdmins ?? 0}</p>
            </div>
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 border border-white/15">
              <span className="text-[10px] uppercase font-bold text-white/70">State Resolution Index</span>
              <p className="text-xl font-black text-emerald-300 mt-0.5">{overallResolutionRate}%</p>
            </div>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-2xl text-xs sm:text-sm bg-rose-50 text-rose-800 border border-rose-200 flex items-center gap-2.5 font-bold shadow-sm">
            <AlertOctagon size={16} className="text-rose-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {overview?.setupStatus?.warnings?.length > 0 && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
            <div className="flex items-start gap-2.5">
              <AlertOctagon size={18} className="text-amber-700 flex-shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed">
                <p className="font-bold text-amber-950 uppercase tracking-wider">
                  Platform Setup Warning
                </p>
                {overview.setupStatus.warnings.map((w) => (
                  <p key={w.key} className="mt-0.5">
                    <strong>{w.title}:</strong> {w.message}
                  </p>
                ))}
              </div>
            </div>
            <Link
              to="/grievance"
              className="px-3.5 py-2 rounded-xl bg-amber-900 text-white text-xs font-bold hover:bg-amber-800 whitespace-nowrap self-start sm:self-auto"
            >
              Inspect Grievance Page
            </Link>
          </div>
        )}

        {/* ── 2. EXECUTIVE TELEMETRY CARDS ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <motion.div
            whileHover={{ y: -3 }}
            onClick={() => navigate('/superadmin/municipalities')}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm relative overflow-hidden cursor-pointer transition-all hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">Jurisdictions</span>
              <div className="w-8 h-8 rounded-xl bg-[#1C3557]/8 text-[#1C3557] flex items-center justify-center font-bold">
                <Building2 size={16} />
              </div>
            </div>
            <p className="text-3xl font-black text-[#1C3557] mt-2 font-display">{totals.totalCities ?? 0}</p>
            <p className="text-xs text-slate-500 mt-1 font-medium flex items-center justify-between">
              <span>{totals.activeCities ?? 0} actively routing tickets</span>
              <ArrowUpRight size={13} className="text-slate-400" />
            </p>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#1C3557]" />
          </motion.div>

          <motion.div
            whileHover={{ y: -3 }}
            onClick={() => navigate('/superadmin/admins')}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm relative overflow-hidden cursor-pointer transition-all hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">City Leadership</span>
              <div className="w-8 h-8 rounded-xl bg-amber-50 text-[#B8860B] flex items-center justify-center font-bold">
                <Users2 size={16} />
              </div>
            </div>
            <p className="text-3xl font-black text-[#B8860B] mt-2 font-display">{totals.totalAdmins ?? 0}</p>
            <p className="text-xs text-slate-500 mt-1 font-medium flex items-center justify-between">
              <span>Accredited Municipal Administrators</span>
              <ArrowUpRight size={13} className="text-amber-500" />
            </p>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#B8860B]" />
          </motion.div>

          <motion.div
            whileHover={{ y: -3 }}
            onClick={() => navigate('/superadmin/city-requests')}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm relative overflow-hidden cursor-pointer transition-all hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">Expansion Pipeline</span>
              <div className="w-8 h-8 rounded-xl bg-sky-50 text-[#1D6FA4] flex items-center justify-center font-bold">
                <MapPin size={16} />
              </div>
            </div>
            <p className="text-3xl font-black text-[#1D6FA4] mt-2 font-display">{totals.totalCityRequests ?? 0}</p>
            <p className="text-xs text-slate-500 mt-1 font-medium flex items-center justify-between">
              <span>Citizen rollout waitlist requests</span>
              <ArrowUpRight size={13} className="text-[#1D6FA4]" />
            </p>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#1D6FA4]" />
          </motion.div>

          <motion.div
            whileHover={{ y: -3 }}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm relative overflow-hidden transition-all hover:shadow-md"
          >
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500">State Grievances</span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                <FileText size={16} />
              </div>
            </div>
            <p className="text-3xl font-black text-emerald-600 mt-2 font-display">{totals.totalReports ?? 0}</p>
            <p className="text-xs text-slate-500 mt-1 font-medium flex items-center justify-between">
              <span>{overallResolutionRate}% overall resolution rate</span>
              <ShieldCheck size={13} className="text-emerald-500" />
            </p>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-500" />
          </motion.div>
        </div>

        {/* ── 3. STATE-WIDE ANALYTICS & AUDIT DOSSIER GRID ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

          {/* Left Column (7 cols): Comparative Bar Chart */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#1C3557]/8 text-[#1C3557] flex items-center justify-center font-bold">
                    <Activity size={16} />
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-base text-[#1C3557]">
                      State-Wide Ticket Volume & Resolution
                    </h2>
                    <p className="text-[11px] text-slate-500">Comparative performance across onboarded cities</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs font-bold">
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#1C3557]" /> Total
                  </span>
                  <span className="flex items-center gap-1.5 text-emerald-700">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Resolved
                  </span>
                </div>
              </div>

              <div className="h-72 w-full mt-4">
                {chartData.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    No municipality report metrics recorded yet.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'rgba(255, 255, 255, 0.98)',
                          backdropFilter: 'blur(10px)',
                          color: '#1C3557',
                          borderRadius: '12px',
                          border: '1px solid #E2E8F0',
                          boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                          fontSize: '12px',
                        }}
                        itemStyle={{ color: '#1C3557' }}
                      />
                      <Bar dataKey="reports" fill="#1C3557" name="Total Filed" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="resolved" fill="#06785B" name="Resolved" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Municipal SLA & Accountability Framework Compliance Monitor</span>
              <Link to="/superadmin/municipalities" className="font-bold text-[#1D6FA4] hover:underline flex items-center gap-1">
                <span>View Full Telemetry</span>
                <ChevronRight size={13} />
              </Link>
            </div>
          </div>

          {/* Right Column (5 cols): Recent Cryptographic Audit Trail */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#B8860B]/8 text-[#B8860B] flex items-center justify-center font-bold">
                    <ShieldCheck size={16} />
                  </div>
                  <div>
                    <h2 className="font-display font-bold text-base text-[#1C3557]">
                      Cryptographic Audit Trail
                    </h2>
                    <p className="text-[11px] text-slate-500">Immutable administrative security log</p>
                  </div>
                </div>

                <Link
                  to="/superadmin/audit-log"
                  className="text-xs font-bold text-[#1D6FA4] hover:underline flex items-center gap-1"
                >
                  <span>Dossier</span>
                  <ChevronRight size={13} />
                </Link>
              </div>

              <div className="mt-3.5 space-y-2.5">
                {recentLogs.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    No recent audit events logged.
                  </div>
                ) : (
                  recentLogs.map((log) => {
                    const badge = ACTION_BADGES[log.action] || { label: log.action, color: 'bg-slate-100 text-slate-700 border-slate-200' }
                    return (
                      <div
                        key={log._id}
                        className="p-3 rounded-2xl bg-slate-50 border border-slate-200 hover:bg-slate-100 transition-all flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-black uppercase tracking-wider border ${badge.color}`}>
                              {badge.label}
                            </span>
                            {log.municipality && (
                              <span className="text-[10px] font-bold text-slate-600 truncate">
                                📍 {log.municipality.name}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 mt-1 font-medium truncate">
                            By {log.performedBy?.name || 'System Root'}
                          </p>
                        </div>

                        <div className="text-right flex-shrink-0">
                          <span className="text-[10px] font-mono text-slate-400 font-semibold block">
                            {new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          <span className="text-[9px] font-mono text-slate-400">
                            {new Date(log.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                          </span>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <Link
                to="/superadmin/audit-log"
                className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition flex items-center justify-center gap-1.5"
              >
                <span>Inspect Full Cryptographic Ledger</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>

        </div>

        {/* ── 4. STATE MUNICIPALITIES OVERVIEW TABLE ── */}
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display font-black text-lg text-[#1C3557]">
                Municipalities & Urban Local Bodies Roster
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Active municipal corporations, councils, administrative staffing density, and onboarding state
              </p>
            </div>

            <Link
              to="/superadmin/municipalities"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#1C3557] hover:bg-[#2D5078] text-white text-xs font-bold transition shadow-sm active:scale-95"
            >
              <span>Manage City Registries</span>
              <ChevronRight size={14} />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Jurisdiction</th>
                  <th className="px-5 py-3.5">State Status</th>
                  <th className="px-5 py-3.5">Admins</th>
                  <th className="px-5 py-3.5">Field Staff</th>
                  <th className="px-5 py-3.5">Citizens</th>
                  <th className="px-5 py-3.5">Total Reports</th>
                  <th className="px-5 py-3.5">Onboarding State</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {perCity.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-12 text-slate-400">
                      No municipal records registered yet.
                    </td>
                  </tr>
                ) : (
                  perCity.map((city) => {
                    const onboardingPct = city.onboarding?.completion ?? (city.isActive ? 100 : 40)
                    return (
                      <tr key={city.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-[#1C3557]/8 text-[#1C3557] flex items-center justify-center font-black text-xs border border-[#1C3557]/15">
                              {city.name?.[0]?.toUpperCase()}
                            </div>
                            <div>
                              <Link
                                to={`/superadmin/municipalities/${city.id}`}
                                className="font-bold text-[#1C3557] hover:text-[#B8860B] transition"
                              >
                                {city.name}
                              </Link>
                              <p className="text-[10px] text-slate-400 uppercase font-mono">{city.state}</p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold ${
                            city.isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-600'
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${city.isActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                            {city.isActive ? 'ACTIVE JURISDICTION' : 'DORMANT'}
                          </span>
                        </td>

                        <td className="px-5 py-4 font-mono font-bold text-slate-800">
                          {city.admins}
                        </td>

                        <td className="px-5 py-4 font-mono font-bold text-slate-800">
                          {city.staff}
                        </td>

                        <td className="px-5 py-4 font-mono font-bold text-slate-800">
                          {city.citizens}
                        </td>

                        <td className="px-5 py-4 font-mono font-black text-[#1C3557]">
                          {city.reportsTotal}
                        </td>

                        <td className="px-5 py-4">
                          <div className="w-32 space-y-1">
                            <div className="flex items-center justify-between text-[10px] font-mono font-bold">
                              <span>{onboardingPct}% Ready</span>
                            </div>
                            <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                              <div
                                className="bg-[#B8860B] h-full rounded-full transition-all duration-500"
                                style={{ width: `${onboardingPct}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4 text-right">
                          <Link
                            to={`/superadmin/municipalities/${city.id}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-[#1C3557] hover:text-white text-xs font-bold transition"
                          >
                            <span>Inspect</span>
                            <ChevronRight size={12} />
                          </Link>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </SuperAdminLayout>
  )
}
