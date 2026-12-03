import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Users2, Search, Filter, ShieldCheck, UserCheck, UserX,
  Mail, Phone, Building2, Edit3, X, Check, Award, AlertOctagon, KeyRound
} from 'lucide-react'
import api from '../../utils/api'
import SuperAdminLayout from './SuperAdminLayout'
import PaginationControls from '../../components/PaginationControls'
import UserAvatar from '../../components/UserAvatar'

export default function SuperAdminAdmins() {
  const [admins, setAdmins] = useState([])
  const [cities, setCities] = useState([])
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Filters
  const [cityFilter, setCityFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [searchTerm, setSearchTerm] = useState('')

  // Action Modals
  const [editingAdmin, setEditingAdmin] = useState(null)
  const [editForm, setEditForm] = useState({ name: '', phone: '', designation: '' })
  const [editLoading, setEditLoading] = useState(false)
  const [editError, setEditError] = useState('')

  const [deactivatingAdmin, setDeactivatingAdmin] = useState(null)
  const [deactivateReason, setDeactivateReason] = useState('')
  const [deactivateLoading, setDeactivateLoading] = useState(false)
  const [deactivateError, setDeactivateError] = useState('')

  const fetchCities = async () => {
    try {
      const res = await api.get('/api/superadmin/municipalities?limit=100')
      setCities(res.data.data || [])
    } catch (err) {
      console.error('Failed to load cities for filter:', err)
    }
  }

  const fetchAdmins = useCallback(async (page = 1) => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams({ page, limit: 20 })
      if (cityFilter) params.set('city', cityFilter)
      if (statusFilter) params.set('status', statusFilter)

      const res = await api.get(`/api/superadmin/admins?${params}`)
      setAdmins(res.data.items || [])
      setPagination({
        page: res.data.page,
        limit: res.data.limit,
        total: res.data.total,
        totalPages: res.data.totalPages,
      })
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load administrators')
    } finally {
      setLoading(false)
    }
  }, [cityFilter, statusFilter])

  useEffect(() => {
    fetchCities()
  }, [])

  useEffect(() => {
    fetchAdmins(1)
  }, [fetchAdmins])

  const handleEditSubmit = async (e) => {
    e.preventDefault()
    setEditLoading(true)
    setEditError('')
    try {
      await api.patch(`/api/superadmin/admins/${editingAdmin._id}`, editForm)
      setEditingAdmin(null)
      fetchAdmins(pagination.page)
    } catch (err) {
      setEditError(err.response?.data?.message || 'Failed to update admin')
    } finally {
      setEditLoading(false)
    }
  }

  const handleMakePrimary = async (adminId) => {
    if (!window.confirm('Designate this admin as primary administrator for their municipality?')) return
    try {
      await api.post(`/api/superadmin/admins/${adminId}/make-primary`)
      fetchAdmins(pagination.page)
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to set primary admin')
    }
  }

  const handleDeactivate = async (e) => {
    e.preventDefault()
    if (!deactivateReason.trim()) {
      setDeactivateError('Please state statutory administrative reason for suspension')
      return
    }
    setDeactivateLoading(true)
    setDeactivateError('')
    try {
      await api.post(`/api/superadmin/admins/${deactivatingAdmin._id}/deactivate`, {
        reason: deactivateReason.trim(),
      })
      setDeactivatingAdmin(null)
      setDeactivateReason('')
      fetchAdmins(pagination.page)
    } catch (err) {
      setDeactivateError(err.response?.data?.message || 'Suspension failed')
    } finally {
      setDeactivateLoading(false)
    }
  }

  const handleReactivate = async (adminId) => {
    if (!window.confirm('Restore administrative access for this user?')) return
    try {
      await api.post(`/api/superadmin/admins/${adminId}/reactivate`)
      fetchAdmins(pagination.page)
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to reactivate')
    }
  }

  const filteredAdmins = admins.filter((a) => {
    if (!searchTerm.trim()) return true
    const term = searchTerm.toLowerCase()
    return (
      a.name?.toLowerCase().includes(term) ||
      a.email?.toLowerCase().includes(term) ||
      a.municipality?.name?.toLowerCase().includes(term)
    )
  })

  return (
    <SuperAdminLayout title="Municipal Administrators">
      <div className="space-y-6">

        {/* ── TOP HEADER BANNER ── */}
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

          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white text-[10.5px] font-bold tracking-widest uppercase">
                <span>👥 Municipal Authority Registry</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white font-display">
                City Administrators & Officers
              </h1>
              <p className="text-xs sm:text-sm text-white/80 max-w-xl">
                Accredit municipal commissioners, designate primary dispatch nodal officers, monitor executive activity, and manage statutory credentials.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="px-3.5 py-1.5 rounded-2xl bg-white/15 text-white text-xs font-mono font-bold border border-white/20 backdrop-blur-md">
                {pagination.total} Accredited Admins
              </span>
            </div>
          </div>
        </div>
{/* ── SEARCH & FILTER CONTROLS ── */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative flex-1 w-full sm:max-w-sm">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by admin name, email, or city…"
              className="w-full pl-9 pr-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[#1C3557] bg-slate-50 border border-slate-200 focus:outline-none focus:bg-white focus:border-[#1C3557]"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#1C3557] bg-slate-50 focus:outline-none"
            >
              <option value="">All Municipalities</option>
              {cities.map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#1C3557] bg-slate-50 focus:outline-none"
            >
              <option value="">All Statuses</option>
              <option value="active">Active Authority</option>
              <option value="deactivated">Suspended / Inactive</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="p-4 bg-rose-50 text-rose-700 text-xs rounded-2xl font-bold border border-rose-200">
            ⚠️ {error}
          </div>
        )}

        {/* ── ADMINS TABLE ── */}
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
          {loading ? (
            <div className="py-20 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
              <div className="w-6 h-6 border-2 border-[#1C3557] border-t-transparent rounded-full animate-spin" />
              <span>Querying municipal administrators directory…</span>
            </div>
          ) : filteredAdmins.length === 0 ? (
            <div className="py-20 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2">
                <Users2 size={24} />
              </div>
              <p className="text-sm font-bold text-[#1C3557]">No municipal administrators found.</p>
              <p className="text-xs text-slate-400">Invite new administrators from their city profile dossier.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Administrator</th>
                    <th className="px-5 py-3.5">Assigned City</th>
                    <th className="px-5 py-3.5">Authority Tier</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Accredited On</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {filteredAdmins.map((admin) => (
                    <tr key={admin._id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <UserAvatar
                            src={admin.profilePhoto}
                            name={admin.name}
                            size={36}
                            className="flex-shrink-0 shadow-sm"
                          />
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-[#1C3557]">{admin.name}</span>
                              {admin.isPrimary && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-black uppercase bg-[#B8860B]/15 text-[#B8860B] border border-[#B8860B]/30 flex items-center gap-0.5">
                                  <Award size={9} /> Primary
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 font-mono mt-0.5">{admin.email}</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        {admin.municipality ? (
                          <Link
                            to={`/superadmin/municipalities/${admin.municipality._id}`}
                            className="font-bold text-[#1D6FA4] hover:underline"                          >
                            📍 {admin.municipality.name}
                          </Link>
                        ) : (
                          <span className="text-slate-400">Unassigned</span>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <span className="text-xs font-semibold text-slate-700">
                          {admin.designation || 'Municipal Administrator'}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold ${
                          admin.isActive !== false ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${admin.isActive !== false ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
                          {admin.isActive !== false ? 'AUTHORIZED' : 'SUSPENDED'}
                        </span>
                      </td>

                      <td className="px-5 py-4 font-mono text-xs text-slate-500">
                        {new Date(admin.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                      </td>

                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {!admin.isPrimary && admin.isActive !== false && (
                            <button
                              onClick={() => handleMakePrimary(admin._id)}
                              className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-[#B8860B] hover:text-white text-[#B8860B] text-xs font-bold transition border border-amber-200"
                              title="Designate as Primary Officer"
                            >
                              Make Primary
                            </button>
                          )}

                          <button
                            onClick={() => {
                              setEditingAdmin(admin)
                              setEditForm({
                                name: admin.name,
                                phone: admin.phone || '',
                                designation: admin.designation || '',
                              })
                              setEditError('')
                            }}
                            className="p-2 rounded-xl bg-slate-100 hover:bg-[#1C3557] hover:text-white text-slate-600 transition"
                            title="Edit Credentials"
                          >
                            <Edit3 size={14} />
                          </button>

                          {admin.isActive !== false ? (
                            <button
                              onClick={() => {
                                setDeactivatingAdmin(admin)
                                setDeactivateReason('')
                                setDeactivateError('')
                              }}
                              className="p-2 rounded-xl bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-600 transition"
                              title="Revoke / Suspend Authority"
                            >
                              <UserX size={14} />
                            </button>
                          ) : (
                            <button
                              onClick={() => handleReactivate(admin._id)}
                              className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-600 hover:text-white text-emerald-600 transition"
                              title="Restore Authority"
                            >
                              <UserCheck size={14} />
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

          <div className="p-4 border-t border-slate-100">
            <PaginationControls
              pagination={pagination}
              onPageChange={(p) => fetchAdmins(p)}
            />
          </div>
        </div>

        {/* ── MODAL: EDIT ADMIN ── */}
        <AnimatePresence>
          {editingAdmin && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
                onClick={() => setEditingAdmin(null)}
              />

              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden z-10"
              >
                <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h3 className="font-display font-black text-base text-[#1C3557]">
                      Edit Admin Credentials
                    </h3>
                    <p className="text-[11px] text-slate-400">{editingAdmin.email}</p>
                  </div>
                  <button onClick={() => setEditingAdmin(null)} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100">
                    <X size={18} />
                  </button>
                </div>

                {editError && (
                  <div className="mx-6 mt-4 p-3 bg-rose-50 text-rose-700 text-xs rounded-xl font-bold border border-rose-200">
                    ⚠️ {editError}
                  </div>
                )}

                <form onSubmit={handleEditSubmit} className="p-6 space-y-4">
                  <div>
                    <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                      Full Legal Name
                    </label>
                    <input
                      type="text"
                      required
                      value={editForm.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#1C3557] focus:outline-none focus:border-[#1C3557]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                      Official Designation / Title
                    </label>
                    <input
                      type="text"
                      value={editForm.designation}
                      onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })}
                      placeholder="e.g. Joint Municipal Commissioner"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#1C3557] focus:outline-none focus:border-[#1C3557]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                      Contact Phone
                    </label>
                    <input
                      type="tel"
                      value={editForm.phone}
                      onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                      placeholder="+91 98765 43210"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#1C3557] focus:outline-none focus:border-[#1C3557]"
                    />
                  </div>

                  <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setEditingAdmin(null)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={editLoading}
                      className="px-5 py-2 rounded-xl bg-[#1C3557] hover:bg-[#2D5078] text-white text-xs font-bold transition shadow-sm"
                    >
                      {editLoading ? 'Saving…' : 'Update Credentials'}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* ── MODAL: SUSPEND ADMIN ── */}
        <AnimatePresence>
          {deactivatingAdmin && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
                onClick={() => setDeactivatingAdmin(null)}
              />

              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="relative w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-slate-200 z-10 space-y-4"
              >
                <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                  <UserX size={22} />
                </div>

                <div>
                  <h3 className="font-display font-black text-base text-[#1C3557]">
                    Suspend Administrator Access
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Suspending <strong className="text-[#1C3557]">{deactivatingAdmin.name}</strong> will revoke access to the Municipal Admin Console for {deactivatingAdmin.municipality?.name}.
                  </p>
                </div>

                {deactivateError && (
                  <div className="p-3 bg-rose-50 text-rose-700 text-xs rounded-xl font-bold border border-rose-200">
                    ⚠️ {deactivateError}
                  </div>
                )}

                <form onSubmit={handleDeactivate} className="space-y-4">
                  <div>
                    <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                      Statutory Suspension Reason *
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={deactivateReason}
                      onChange={(e) => setDeactivateReason(e.target.value)}
                      placeholder="e.g. Officer transferred to State Vigilance Wing. Access revoked per department order #492."
                      className="w-full p-3 rounded-xl border border-slate-200 text-xs font-semibold text-[#1C3557] focus:outline-none focus:border-[#1C3557]"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setDeactivatingAdmin(null)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={deactivateLoading}
                      className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition shadow-sm"
                    >
                      {deactivateLoading ? 'Suspending…' : 'Confirm Suspension'}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

      </div>
    </SuperAdminLayout>
  )
}
