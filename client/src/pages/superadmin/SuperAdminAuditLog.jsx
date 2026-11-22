import { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import {
  ShieldCheck, History, Filter, RefreshCw, Terminal,
  Building2, User, KeyRound, AlertTriangle, CheckCircle2,
  Clock, Globe, ArrowLeft, ArrowRight, UserCheck, UserX,
  FileSpreadsheet
} from 'lucide-react'
import api from '../../utils/api'
import SuperAdminLayout from './SuperAdminLayout'

const ACTION_CONFIG = {
  'municipality.create': {
    label: 'City Provisioned',
    color: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
    dot: 'bg-emerald-500',
    icon: Building2
  },
  'municipality.update': {
    label: 'City Profile Updated',
    color: 'bg-sky-50 text-sky-800 border-sky-200/80',
    dot: 'bg-sky-500',
    icon: RefreshCw
  },
  'municipality.deactivate': {
    label: 'City Suspended',
    color: 'bg-rose-50 text-rose-800 border-rose-200/80',
    dot: 'bg-rose-500',
    icon: AlertTriangle
  },
  'municipality.activate': {
    label: 'City Activated',
    color: 'bg-emerald-50 text-emerald-800 border-emerald-200/80',
    dot: 'bg-emerald-500',
    icon: CheckCircle2
  },
  'cityadmin.invite': {
    label: 'Admin Commissioned',
    color: 'bg-amber-50 text-amber-800 border-amber-200/80',
    dot: 'bg-amber-500',
    icon: UserCheck
  },
  'cityadmin.revoke': {
    label: 'Admin Revoked',
    color: 'bg-rose-50 text-rose-800 border-rose-200/80',
    dot: 'bg-rose-500',
    icon: UserX
  },
  'cityadmin.reset_password': {
    label: 'Credentials Reset',
    color: 'bg-indigo-50 text-indigo-800 border-indigo-200/80',
    dot: 'bg-indigo-500',
    icon: KeyRound
  },
}

/**
 * SuperAdminAuditLog - Apex Immutable Audit & Statutory Compliance Trail
 */
export default function SuperAdminAuditLog() {
  const [logs, setLogs] = useState([])
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 })
  const [actionFilter, setActionFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchLogs = useCallback(async (page = 1) => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams({ page, limit: 25 })
      if (actionFilter) params.set('action', actionFilter)
      const res = await api.get(`/api/superadmin/audit-log?${params}`)
      setLogs(res.data.data || [])
      setPagination(res.data.pagination || { total: 0, page: 1, totalPages: 1 })
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to retrieve immutable audit ledger')
    } finally {
      setLoading(false)
    }
  }, [actionFilter])

  useEffect(() => {
    fetchLogs(1)
  }, [fetchLogs])

  return (
    <SuperAdminLayout title="Audit Trail">
      <div className="space-y-6 max-w-7xl mx-auto">
        {/* Top Sovereign Header Banner */}
        <div 
          className="relative overflow-hidden rounded-3xl p-7 shadow-lg"
          style={{
            background: 'linear-gradient(135deg, rgba(28, 53, 87, 0.95) 0%, rgba(29, 111, 164, 0.92) 50%, rgba(184, 134, 11, 0.88) 100%)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            border: '1px solid rgba(255, 255, 255, 0.15)'
          }}
        >
          <div className="absolute -top-16 -right-16 w-64 h-64 bg-white/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-64 h-64 bg-white/8 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white text-xs font-semibold uppercase tracking-wider mb-3">
                <ShieldCheck className="w-3.5 h-3.5 text-[#FFD700]" />
                Immutable Statutory Audit Trail
              </div>
              <h1 className="text-2xl lg:text-3xl font-bold font-display tracking-tight text-white flex items-center gap-2.5">
                Cryptographic Security & Action Ledger
              </h1>
              <p className="text-white/80 text-sm mt-1.5 max-w-2xl leading-relaxed">
                Legally admissible chronological registry capturing all credential provisions, tenant lifecycle transitions, operational overrides, and supervisory directives across the federation.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="px-4 py-2.5 rounded-xl bg-white/15 backdrop-blur-md border border-white/20 text-right">
                <div className="text-[11px] uppercase tracking-wider text-white/70 font-semibold">Ledger Entries</div>
                <div className="text-xl font-bold font-mono text-white mt-0.5">{pagination.total.toLocaleString()}</div>
              </div>
              <button
                onClick={() => fetchLogs(pagination.page)}
                disabled={loading}
                className="p-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 transition-all flex items-center justify-center disabled:opacity-50"
                title="Refresh Ledger"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
        </div>

        {/* Filter and Action Strip */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-600">
              <Filter className="w-3.5 h-3.5 text-[#1C3557]" />
              <span>Action Category:</span>
            </div>
            <select
              id="audit-action-filter"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#1C3557]/20 focus:border-[#1C3557] shadow-sm cursor-pointer"
            >
              <option value="">All Administrative Directives</option>
              {Object.entries(ACTION_CONFIG).map(([key, meta]) => (
                <option key={key} value={key}>{meta.label} ({key})</option>
              ))}
            </select>

            {actionFilter && (
              <button
                onClick={() => setActionFilter('')}
                className="text-xs text-rose-600 hover:text-rose-700 font-medium px-2 py-1 rounded hover:bg-rose-50"
              >
                Reset Filter
              </button>
            )}
          </div>

          <div className="text-xs text-slate-500 font-medium flex items-center gap-2 self-end md:self-auto">
            <Terminal className="w-3.5 h-3.5 text-slate-400" />
            <span>Displaying Page {pagination.page} of {pagination.totalPages || 1}</span>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 flex-shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Ledger Table Container */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-16 flex flex-col items-center justify-center text-slate-400 gap-3">
              <RefreshCw className="w-7 h-7 animate-spin text-[#1C3557]" />
              <span className="text-sm font-medium">Verifying cryptographic hash sequence…</span>
            </div>
          ) : logs.length === 0 ? (
            <div className="p-16 text-center">
              <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400">
                <History className="w-7 h-7" />
              </div>
              <h3 className="font-display font-semibold text-slate-800 text-base">No Audit Records Located</h3>
              <p className="text-slate-500 text-xs mt-1 max-w-sm mx-auto">
                No events matched the selected filter criteria. Try choosing a different action type or resetting filters.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                    <th className="px-5 py-3.5">Timestamp (IST)</th>
                    <th className="px-5 py-3.5">Administrative Action</th>
                    <th className="px-5 py-3.5">Jurisdiction / Tenant</th>
                    <th className="px-5 py-3.5">Target Subject</th>
                    <th className="px-5 py-3.5">Executed By</th>
                    <th className="px-5 py-3.5 text-right">Origin IP / Trace</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {logs.map((log) => {
                    const meta = ACTION_CONFIG[log.action] || {
                      label: log.action,
                      color: 'bg-slate-100 text-slate-700 border-slate-200',
                      dot: 'bg-slate-400',
                      icon: ShieldCheck
                    }
                    const ActionIcon = meta.icon

                    return (
                      <tr key={log._id} className="hover:bg-slate-50/60 transition-colors">
                        {/* Timestamp */}
                        <td className="px-5 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            <div>
                              <div className="font-mono font-medium text-slate-800">
                                {new Date(log.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {new Date(log.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Action Badge */}
                        <td className="px-5 py-4">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${meta.color}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                            <ActionIcon className="w-3 h-3" />
                            {meta.label}
                          </span>
                        </td>

                        {/* Jurisdiction */}
                        <td className="px-5 py-4 text-slate-700">
                          {log.targetMunicipality ? (
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-lg bg-[#1C3557]/5 flex items-center justify-center text-[#1C3557]">
                                <Building2 className="w-3 h-3" />
                              </div>
                              <div>
                                <div className="font-semibold text-slate-900">{log.targetMunicipality.name}</div>
                                <div className="text-[10px] text-slate-400">{log.targetMunicipality.state || 'Local Body'}</div>
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400 font-mono text-[11px]">— Federal Level —</span>
                          )}
                        </td>

                        {/* Target User */}
                        <td className="px-5 py-4 text-slate-600">
                          {log.targetUser ? (
                            <div className="flex items-center gap-2">
                              <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 text-[10px] font-bold">
                                {log.targetUser.name?.charAt(0) || 'U'}
                              </div>
                              <div>
                                <div className="font-medium text-slate-800">{log.targetUser.name}</div>
                                <div className="text-[10px] text-slate-400 font-mono">{log.targetUser.email}</div>
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>

                        {/* Executed By */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                            <span className="font-mono text-[11px] text-slate-700 font-semibold">{log.actorEmail}</span>
                          </div>
                        </td>

                        {/* Origin IP / Trace */}
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200/80 font-mono text-[10px] text-slate-600">
                            <Globe className="w-3 h-3 text-slate-400" />
                            {log.ip || '127.0.0.1'}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          {pagination.totalPages > 1 && (
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 font-medium">
              <div>
                Showing entries {(pagination.page - 1) * 25 + 1} to{' '}
                {Math.min(pagination.page * 25, pagination.total)} of {pagination.total}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => fetchLogs(pagination.page - 1)}
                  disabled={pagination.page === 1}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 transition-colors font-medium text-slate-700 shadow-xs"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Previous
                </button>
                <div className="px-2.5 py-1 rounded-md bg-[#1C3557] text-white font-mono text-xs font-semibold">
                  {pagination.page} / {pagination.totalPages}
                </div>
                <button
                  onClick={() => fetchLogs(pagination.page + 1)}
                  disabled={pagination.page === pagination.totalPages}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 transition-colors font-medium text-slate-700 shadow-xs"
                >
                  Next
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </SuperAdminLayout>
  )
}
