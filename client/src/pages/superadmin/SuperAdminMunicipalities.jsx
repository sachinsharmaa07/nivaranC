import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Building2, MapPin, Search, Filter, Plus, Edit3, Power,
  Shield, Users, CheckCircle2, AlertOctagon, X, ChevronRight,
  ExternalLink, Compass, Radio, Check, Globe2, Target
} from 'lucide-react'
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import icon from 'leaflet/dist/images/marker-icon.png'
import iconShadow from 'leaflet/dist/images/marker-shadow.png'
import api from '../../utils/api'
import SuperAdminLayout from './SuperAdminLayout'
import PaginationControls from '../../components/PaginationControls'

L.Icon.Default.mergeOptions({ iconUrl: icon, shadowUrl: iconShadow })

// Listens for map clicks and draggable marker — updates parent coordinates
function MapPinPicker({ lat, lng, onChange }) {
  const validLat = parseFloat(lat)
  const validLng = parseFloat(lng)
  const hasPin = !isNaN(validLat) && !isNaN(validLng)

  const map = useMapEvents({
    click(e) {
      onChange(e.latlng.lat, e.latlng.lng)
      map.panTo(e.latlng, { animate: true })
    },
  })

  if (!hasPin) return null

  return (
    <Marker
      position={[validLat, validLng]}
      draggable
      eventHandlers={{
        dragend(e) {
          const { lat: newLat, lng: newLng } = e.target.getLatLng()
          onChange(newLat, newLng)
        },
      }}
    />
  )
}

const TYPES = ['corporation', 'council', 'nagar_panchayat']
const TYPE_LABELS = {
  corporation: 'Municipal Corporation',
  council: 'Municipal Council',
  nagar_panchayat: 'Nagar Panchayat'
}

const EMPTY_FORM = {
  name: '', nameLocal: '', state: 'Punjab', type: 'council',
  lgdCode: '', centroidLat: '', centroidLng: '', defaultZoom: 13,
}

export default function SuperAdminMunicipalities() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [munis, setMunis] = useState([])
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 })
  const [search, setSearch] = useState('')
  const [activeFilter, setActiveFilter] = useState('') // '', 'true', 'false'
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Create / Edit modal state
  const [showForm, setShowForm] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formErr, setFormErr] = useState('')
  const [formLoading, setFormLoading] = useState(false)
  const [formSuccess, setFormSuccess] = useState('')

  // Handle URL pre-fill from City Requests
  useEffect(() => {
    const shouldCreate = searchParams.get('create')
    const prefillName = searchParams.get('name')
    const prefillState = searchParams.get('state')
    if (shouldCreate && prefillName) {
      setEditTarget(null)
      setForm({
        ...EMPTY_FORM,
        name: prefillName,
        state: prefillState || 'Punjab',
      })
      setFormErr('')
      setFormSuccess('')
      setShowForm(true)
    }
  }, [searchParams])

  // Deactivate confirmation
  const [confirmMuni, setConfirmMuni] = useState(null)
  const [confirmLoading, setConfirmLoading] = useState(false)

  const fetchMunis = useCallback(async (page = 1) => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams({ page, limit: 15 })
      if (search) params.set('search', search)
      if (activeFilter) params.set('active', activeFilter)
      const res = await api.get(`/api/superadmin/municipalities?${params}`)
      setMunis(res.data.data)
      setPagination(res.data.pagination)
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load municipalities')
    } finally {
      setLoading(false)
    }
  }, [search, activeFilter])

  useEffect(() => {
    fetchMunis(1)
  }, [fetchMunis])

  const openCreate = () => {
    setEditTarget(null)
    setForm(EMPTY_FORM)
    setFormErr('')
    setFormSuccess('')
    setShowForm(true)
  }

  const openEdit = (muni) => {
    setEditTarget(muni)
    setForm({
      name: muni.name,
      nameLocal: muni.nameLocal || '',
      state: muni.state,
      type: muni.type,
      lgdCode: muni.lgdCode || '',
      centroidLat: muni.centroid?.lat || '',
      centroidLng: muni.centroid?.lng || '',
      defaultZoom: muni.defaultZoom || 13,
    })
    setFormErr('')
    setFormSuccess('')
    setShowForm(true)
  }

  const handleFormSubmit = async (e) => {
    e.preventDefault()
    setFormErr('')
    setFormSuccess('')
    const lat = parseFloat(form.centroidLat)
    const lng = parseFloat(form.centroidLng)
    if (isNaN(lat) || isNaN(lng)) {
      setFormErr('Centroid latitude and longitude must be valid floating numbers.')
      return
    }

    setFormLoading(true)
    try {
      const payload = {
        name: form.name.trim(),
        nameLocal: form.nameLocal.trim(),
        state: form.state.trim(),
        type: form.type,
        lgdCode: form.lgdCode.trim() ? Number(form.lgdCode) : null,
        centroid: { lat, lng },
        defaultZoom: Number(form.defaultZoom) || 13,
      }

      if (editTarget) {
        await api.patch(`/api/superadmin/municipalities/${editTarget._id}`, payload)
        setFormSuccess('Municipal jurisdiction updated successfully.')
      } else {
        await api.post('/api/superadmin/municipalities', payload)
        setFormSuccess('New municipality established on Nivaran network.')
      }

      setTimeout(() => {
        setShowForm(false)
        fetchMunis(pagination.page)
      }, 700)
    } catch (err) {
      setFormErr(err.response?.data?.message || 'Transaction failed. Check municipal registry constraints.')
    } finally {
      setFormLoading(false)
    }
  }

  const handleToggleActive = async (muni) => {
    setConfirmLoading(true)
    try {
      if (muni.isActive) {
        await api.post(`/api/superadmin/municipalities/${muni._id}/deactivate`)
      } else {
        await api.post(`/api/superadmin/municipalities/${muni._id}/activate`)
      }
      setConfirmMuni(null)
      fetchMunis(pagination.page)
    } catch (err) {
      alert(err.response?.data?.message || 'Operation failed')
    } finally {
      setConfirmLoading(false)
    }
  }

  return (
    <SuperAdminLayout title="Municipal Jurisdictions">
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
                <span>🏛️ State Urban Local Bodies Matrix</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white font-display">
                City Jurisdictions & Municipal Units
              </h1>
              <p className="text-xs sm:text-sm text-white/80 max-w-xl">
                Define urban boundaries, configure GIS centroids, provision municipal corporations, and manage regional operating status.
              </p>
            </div>

            <button
              onClick={openCreate}
              className="px-4 py-2.5 rounded-2xl bg-white text-[#1C3557] text-xs sm:text-sm font-bold shadow-lg hover:shadow-xl hover:bg-white/95 active:scale-95 transition flex items-center gap-2 flex-shrink-0"
            >
              <Plus size={16} />
              <span>Provision New City</span>
            </button>
          </div>
        </div>

        {/* ── SEARCH & FILTER CONTROLS ── */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative flex-1 w-full sm:max-w-md">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by city name, local title, or state…"
              className="w-full pl-9 pr-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[#1C3557] bg-slate-50 border border-slate-200 focus:outline-none focus:bg-white focus:border-[#1C3557] transition"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold w-full sm:w-auto">
              <button
                onClick={() => setActiveFilter('')}
                className={`px-3 py-1.5 rounded-lg transition ${activeFilter === '' ? 'bg-white text-[#1C3557] shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
              >
                All Status
              </button>
              <button
                onClick={() => setActiveFilter('true')}
                className={`px-3 py-1.5 rounded-lg transition ${activeFilter === 'true' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
              >
                Active
              </button>
              <button
                onClick={() => setActiveFilter('false')}
                className={`px-3 py-1.5 rounded-lg transition ${activeFilter === 'false' ? 'bg-slate-700 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
              >
                Dormant
              </button>
            </div>
          </div>
        </div>

        {/* ── MUNICIPALITIES TABLE ── */}
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
          {loading ? (
            <div className="py-20 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
              <div className="w-6 h-6 border-2 border-[#1C3557] border-t-transparent rounded-full animate-spin" />
              <span>Querying state urban local bodies registry…</span>
            </div>
          ) : munis.length === 0 ? (
            <div className="py-20 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-2">
                <Building2 size={24} />
              </div>
              <p className="text-sm font-bold text-[#1C3557]">No municipal records match your query.</p>
              <p className="text-xs text-slate-400">Try modifying your filter or onboard a new municipality above.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Municipality & Type</th>
                    <th className="px-5 py-3.5">LGD Code</th>
                    <th className="px-5 py-3.5">GIS Centroid</th>
                    <th className="px-5 py-3.5">State Status</th>
                    <th className="px-5 py-3.5 text-right">Administrative Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {munis.map((muni) => (
                    <tr key={muni._id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-2xl bg-[#1C3557]/08 text-[#1C3557] flex items-center justify-center font-black text-sm border border-[#1C3557]/15 shadow-sm">
                            {muni.name?.[0]?.toUpperCase()}
                          </div>
                          <div>
                            <Link
                              to={`/superadmin/municipalities/${muni._id}`}
                              className="font-bold text-[#1C3557] hover:text-[#B8860B] transition flex items-center gap-1.5"
                            >
                              <span>{muni.name}</span>
                              {muni.nameLocal && <span className="text-slate-400 font-normal">({muni.nameLocal})</span>}
                            </Link>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              {TYPE_LABELS[muni.type] || muni.type} • {muni.state}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 font-mono font-bold text-slate-600">
                        {muni.lgdCode || '—'}
                      </td>

                      <td className="px-5 py-4 font-mono text-xs text-slate-500">
                        {muni.centroid ? (
                          <span className="flex items-center gap-1">
                            <Compass size={12} className="text-[#1D6FA4]" />
                            {muni.centroid.lat.toFixed(4)}, {muni.centroid.lng.toFixed(4)}
                          </span>
                        ) : '—'}
                      </td>

                      <td className="px-5 py-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold ${
                          muni.isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-600'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${muni.isActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                          {muni.isActive ? 'OPERATIONAL' : 'DEACTIVATED'}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/superadmin/municipalities/${muni._id}`}
                            className="p-2 rounded-xl bg-slate-100 hover:bg-[#1C3557] hover:text-white text-slate-600 transition"
                            title="Inspect City Dossier"
                          >
                            <ExternalLink size={14} />
                          </Link>

                          <button
                            onClick={() => openEdit(muni)}
                            className="p-2 rounded-xl bg-slate-100 hover:bg-[#B8860B] hover:text-white text-slate-600 transition"
                            title="Edit Coordinates & Metadata"
                          >
                            <Edit3 size={14} />
                          </button>

                          <button
                            onClick={() => setConfirmMuni(muni)}
                            className={`p-2 rounded-xl text-xs font-bold transition ${
                              muni.isActive
                                ? 'bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white'
                                : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white'
                            }`}
                            title={muni.isActive ? 'Deactivate Municipal Body' : 'Activate Municipal Body'}
                          >
                            <Power size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Controls */}
          <div className="p-4 border-t border-slate-100">
            <PaginationControls
              pagination={pagination}
              onPageChange={(p) => fetchMunis(p)}
            />
          </div>
        </div>

        {/* ── MODAL: PROVISION / EDIT CITY ── */}
        <AnimatePresence>
          {showForm && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
                onClick={() => setShowForm(false)}
              />

              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden z-10 max-h-[92vh] overflow-y-auto"
              >
                <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-[#1C3557]/05 to-transparent">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#1C3557] text-[#FFDF78] flex items-center justify-center font-bold">
                      <Building2 size={16} />
                    </div>
                    <div>
                      <h3 className="font-display font-black text-base text-[#1C3557]">
                        {editTarget ? 'Edit Municipal Unit' : 'Provision New Municipality'}
                      </h3>
                      <p className="text-[11px] text-slate-400">Establish Urban Local Body boundary & coordinates</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowForm(false)}
                    className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
                  >
                    <X size={18} />
                  </button>
                </div>

                {formErr && (
                  <div className="mx-6 mt-4 p-3 bg-rose-50 text-rose-700 text-xs rounded-xl font-bold border border-rose-200">
                    ⚠️ {formErr}
                  </div>
                )}
                {formSuccess && (
                  <div className="mx-6 mt-4 p-3 bg-emerald-50 text-emerald-700 text-xs rounded-xl font-bold border border-emerald-200">
                    ✅ {formSuccess}
                  </div>
                )}

                <form onSubmit={handleFormSubmit} className="p-6 space-y-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        City Name (English) *
                      </label>
                      <input
                        type="text"
                        required
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        placeholder="e.g. Amritsar"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#1C3557] focus:outline-none focus:border-[#1C3557]"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        Name (Local Script)
                      </label>
                      <input
                        type="text"
                        value={form.nameLocal}
                        onChange={(e) => setForm({ ...form, nameLocal: e.target.value })}
                        placeholder="e.g. ਅੰਮ੍ਰਿਤਸਰ"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#1C3557] focus:outline-none focus:border-[#1C3557]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        Jurisdiction Type *
                      </label>
                      <select
                        value={form.type}
                        onChange={(e) => setForm({ ...form, type: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#1C3557] focus:outline-none focus:border-[#1C3557]"
                      >
                        {TYPES.map((t) => (
                          <option key={t} value={t}>{TYPE_LABELS[t]}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        State / Province *
                      </label>
                      <input
                        type="text"
                        required
                        value={form.state}
                        onChange={(e) => setForm({ ...form, state: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#1C3557] focus:outline-none focus:border-[#1C3557]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        LGD Code
                      </label>
                      <input
                        type="number"
                        value={form.lgdCode}
                        onChange={(e) => setForm({ ...form, lgdCode: e.target.value })}
                        placeholder="248761"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#1C3557] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        Centroid Lat *
                      </label>
                      <input
                        type="text"
                        required
                        value={form.centroidLat}
                        onChange={(e) => setForm({ ...form, centroidLat: e.target.value })}
                        placeholder="31.6340"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#1C3557] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                        Centroid Lng *
                      </label>
                      <input
                        type="text"
                        required
                        value={form.centroidLng}
                        onChange={(e) => setForm({ ...form, centroidLng: e.target.value })}
                        placeholder="74.8723"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#1C3557] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* ── Interactive Centroid Map Picker ── */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[11px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
                        <Target size={12} />
                        Pin City Centroid on Map
                      </label>
                      <span className="text-[10px] text-slate-400 font-medium">
                        Click to place · drag pin to adjust
                      </span>
                    </div>

                    <div
                      className="rounded-2xl overflow-hidden border-2 border-dashed border-[#1C3557]/25 hover:border-[#1C3557]/50 transition-colors"
                      style={{ height: '240px' }}
                    >
                      {(() => {
                        const lat = parseFloat(form.centroidLat)
                        const lng = parseFloat(form.centroidLng)
                        const hasPin = !isNaN(lat) && !isNaN(lng)
                        const center = hasPin ? [lat, lng] : [20.5937, 78.9629] // India default
                        const zoom = hasPin ? 13 : 5

                        return (
                          <MapContainer
                            center={center}
                            zoom={zoom}
                            style={{ height: '100%', width: '100%' }}
                            zoomControl={true}
                          >
                            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                            <MapPinPicker
                              lat={form.centroidLat}
                              lng={form.centroidLng}
                              onChange={(newLat, newLng) =>
                                setForm((prev) => ({
                                  ...prev,
                                  centroidLat: newLat.toFixed(6),
                                  centroidLng: newLng.toFixed(6),
                                }))
                              }
                            />
                          </MapContainer>
                        )
                      })()}
                    </div>

                    {form.centroidLat && form.centroidLng && (
                      <div className="mt-1.5 flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#1C3557]/08 text-[#1C3557] border border-[#1C3557]/20">
                          <Compass size={10} />
                          {parseFloat(form.centroidLat).toFixed(5)}, {parseFloat(form.centroidLng).toFixed(5)}
                        </span>
                        <span className="text-[10px] text-slate-400">centroid confirmed</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setShowForm(false)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100 transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={formLoading}
                      className="px-5 py-2 rounded-xl bg-[#1C3557] hover:bg-[#2D5078] text-white text-xs font-bold transition shadow-sm disabled:opacity-50"
                    >
                      {formLoading ? 'Provisioning…' : (editTarget ? 'Update Municipality' : 'Register Municipality')}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* ── MODAL: CONFIRM DEACTIVATE ── */}
        <AnimatePresence>
          {confirmMuni && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
                onClick={() => setConfirmMuni(null)}
              />

              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="relative w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-slate-200 z-10 space-y-4"
              >
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${confirmMuni.isActive ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'}`}>
                  <Power size={22} />
                </div>

                <div>
                  <h3 className="font-display font-black text-base text-[#1C3557]">
                    {confirmMuni.isActive ? 'Deactivate Municipal Operations?' : 'Reactivate Municipal Unit?'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {confirmMuni.isActive
                      ? `Deactivating "${confirmMuni.name}" will pause automated routing and ticket ingestion for this jurisdiction.`
                      : `Activating "${confirmMuni.name}" will restore citizen reporting and staff assignments for this area.`}
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    onClick={() => setConfirmMuni(null)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleToggleActive(confirmMuni)}
                    disabled={confirmLoading}
                    className={`px-4 py-2 rounded-xl text-xs font-bold text-white transition ${
                      confirmMuni.isActive ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
                    }`}
                  >
                    {confirmLoading ? 'Processing…' : (confirmMuni.isActive ? 'Confirm Deactivation' : 'Confirm Activation')}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

      </div>
    </SuperAdminLayout>
  )
}
